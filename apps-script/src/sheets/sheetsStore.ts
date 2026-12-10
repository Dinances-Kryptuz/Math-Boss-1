// The Sheets-backed DocStore. Google Sheets is the only authority; the cache is an optimization that can vanish at any time.
//
// Concurrency model (Apps Script has no transactions):
//   * A transaction that turns out to write nothing never takes the lock: it runs once against cache-then-sheet reads (polling is
//     almost entirely this path).
//   * A transaction that writes takes the script-wide lock, then RUNS AGAIN from authoritative sheet reads (the game state rows and
//     the caller's roster row are never read from the cache inside the lock), and commits before releasing. The service's own
//     requestId check therefore sees every earlier commit, which is what makes a retried request harmless.
//   * Commit order is player row, other rows, campaign row last. Sheets cannot write two rows atomically, so if an execution were
//     killed between the writes the failure mode is "the student's coins moved but the shared campaign missed it" (a loss), never a
//     duplicated reward: a retry finds the requestId already recorded on the player row and replays the first result.
import { ServiceError } from '../core/errors';
import type { Doc, DocStore, Tx, TxOptions } from '../core/store';
import { LockTimeoutError, SHEET, type Backend, type CacheLike, type Cell, type Locker } from './backend';
import { CLASSROOM_ID, CLASS_ID, KEYED, classDocToRow, classRowToDoc, mergeClassroom, route, rowClass, settingsToGlobals, type Route } from './tables';

type Keyed = keyof typeof KEYED;
const KEYED_TABLES: Keyed[] = ['member', 'player', 'campaign', 'teacher'];
const isKeyed = (t: string): t is Keyed => (KEYED_TABLES as string[]).includes(t);

export interface SheetsStoreOptions {
  /** How long a writer waits for the lock before the request is told to retry. */
  lockWaitMs?: number;
  /** Seconds a cached config document (classroom, secrets, teacher) may be served. Edits to the sheets also drop the cache. */
  configTtl?: number;
  /** Seconds a cached game document (player, campaign) may be served to read-only requests. Writers refresh it on every commit. */
  stateTtl?: number;
  now?: () => number;
}

const VER_KEY = 'mb1.ver';
const ORDER: Record<string, number> = { player: 0, member: 1, teacher: 1, classroom: 2, secrets: 2, campaign: 9 };

export class SheetsDocStore implements DocStore {
  readonly stats = { sheetReads: 0, sheetWrites: 0, lockedRuns: 0, unlockedRuns: 0, cacheHits: 0, cacheMisses: 0 };
  private lockWaitMs: number;
  private configTtl: number;
  private stateTtl: number;

  constructor(
    private backend: Backend,
    private locker: Locker,
    private cache: CacheLike,
    opts: SheetsStoreOptions = {},
  ) {
    this.lockWaitMs = opts.lockWaitMs ?? 20_000;
    this.configTtl = opts.configTtl ?? 120;
    this.stateTtl = opts.stateTtl ?? 3600;
  }

  async runTransaction<T>(fn: (tx: Tx) => Promise<T>, opts: TxOptions = {}): Promise<T> {
    if (!opts.write) {
      this.stats.unlockedRuns += 1;
      const tx = new SheetsTx(this, false);
      const result = await fn(tx);
      if (tx.writes.size === 0) return result;
    }
    return this.runLocked(fn);
  }

  private async runLocked<T>(fn: (tx: Tx) => Promise<T>): Promise<T> {
    let release: () => void;
    try {
      release = await this.locker.acquire(this.lockWaitMs);
    } catch (e) {
      if (e instanceof LockTimeoutError) throw new ServiceError('aborted', 'The class is busy right now. Please try again in a moment.');
      throw e;
    }
    try {
      this.stats.lockedRuns += 1;
      const tx = new SheetsTx(this, true);
      const result = await fn(tx);
      if (tx.writes.size) this.commit(tx.writes);
      return result;
    } finally {
      release();
    }
  }

  // ------------------------------------------------------------------ cache (every call is best effort)
  private verCache: string | null = null;
  private version(): string {
    if (this.verCache) return this.verCache;
    let v: string | null = null;
    try {
      v = this.cache.get(VER_KEY);
      if (!v) {
        v = `${Date.now().toString(36)}${Math.floor(Math.random() * 1e9).toString(36)}`;
        this.cache.put(VER_KEY, v, 21_600);
      }
    } catch {
      v = 'nocache';
    }
    return (this.verCache = v);
  }
  private k(name: string): string {
    return `mb1.${this.version()}.${name}`;
  }
  cacheGet(name: string): string | null {
    try {
      const v = this.cache.get(this.k(name));
      this.stats[v === null ? 'cacheMisses' : 'cacheHits'] += 1;
      return v;
    } catch {
      return null;
    }
  }
  cachePut(name: string, value: string, ttl: number): void {
    try {
      if (value.length < 90_000) this.cache.put(this.k(name), value, ttl);
    } catch {
      /* the cache is optional */
    }
  }
  cacheDrop(names: string[]): void {
    try {
      this.cache.removeAll(names.map((n) => this.k(n)));
    } catch {
      try {
        this.cache.put(VER_KEY, `x${Date.now().toString(36)}${Math.floor(Math.random() * 1e9).toString(36)}`, 21_600);
        this.verCache = null;
      } catch {
        /* nothing more can be done: the next locked read is authoritative anyway */
      }
    }
  }
  /** Drops every cached entry (used by the sheet-edit trigger and by setup). */
  invalidateAll(): void {
    try {
      this.cache.put(VER_KEY, `i${Date.now().toString(36)}${Math.floor(Math.random() * 1e9).toString(36)}`, 21_600);
    } catch {
      /* ignore */
    }
    this.verCache = null;
  }

  // ------------------------------------------------------------------ sheet access
  private rows(name: string, first: number, count: number, cols: number): Cell[][] {
    this.stats.sheetReads += 1;
    return count > 0 ? this.backend.readRows(name, first, count, cols) : [];
  }

  /** Row number of (class, key) in a keyed table (2-based, row 1 is the header), or 0 if absent. The cached index is verified on use. */
  private findRow(table: Keyed, cls: string, key: string, fresh: boolean): number {
    const spec = KEYED[table];
    const idxName = `idx.${table}`;
    const ik = `${cls}|${key}`;
    const width = Math.max(1, spec.classCol + 1);
    if (!fresh) {
      const raw = this.cacheGet(idxName);
      if (raw) {
        try {
          const row = (JSON.parse(raw) as Record<string, number>)[ik];
          if (row) {
            const cells = this.rows(spec.sheet, row, 1, width)[0];
            if (cells && String(cells[0] ?? '').trim().toLowerCase() === key && rowClass(spec, cells) === cls) return row;
          }
        } catch {
          /* rebuild below */
        }
      }
    }
    this.stats.sheetReads += 1;
    const last = this.backend.lastRow(spec.sheet);
    const keys = last >= 2 ? this.rows(spec.sheet, 2, last - 1, width) : [];
    const index: Record<string, number> = {};
    keys.forEach((r, i) => {
      const k = String(r[0] ?? '').trim().toLowerCase();
      const id = `${rowClass(spec, r)}|${k}`;
      if (k && !index[id]) index[id] = i + 2; // the first row wins if a teacher pastes a duplicate
    });
    this.cachePut(idxName, JSON.stringify(index), 3600);
    return index[ik] ?? 0;
  }

  readKeyed(table: Keyed, cls: string, key: string, fresh: boolean): Doc | undefined {
    const spec = KEYED[table];
    const at = this.findRow(table, cls, key, fresh);
    if (!at) return undefined;
    const row = this.rows(spec.sheet, at, 1, spec.cols)[0];
    return row && String(row[0] ?? '').trim().toLowerCase() === key && rowClass(spec, row) === cls ? spec.decode(row) : undefined;
  }

  /** Every document of a table: of one class, or of every class when `cls` is null. Returns [class, key, doc]. */
  readAllKeyed(table: Keyed, cls: string | null): [string, string, Doc][] {
    const spec = KEYED[table];
    this.stats.sheetReads += 1;
    const last = this.backend.lastRow(spec.sheet);
    const out: [string, string, Doc][] = [];
    const seen = new Set<string>();
    for (const r of last >= 2 ? this.rows(spec.sheet, 2, last - 1, spec.cols) : []) {
      const key = String(r[0] ?? '').trim().toLowerCase();
      const c = rowClass(spec, r);
      if (!key || (cls !== null && c !== cls) || seen.has(`${c}|${key}`)) continue; // the first row wins
      const d = spec.decode(r);
      if (d) {
        seen.add(`${c}|${key}`);
        out.push([c, key, d]);
      }
    }
    return out;
  }

  private readGlobals(): Doc | undefined {
    this.stats.sheetReads += 1;
    const last = this.backend.lastRow(SHEET.settings);
    return settingsToGlobals(last >= 2 ? this.rows(SHEET.settings, 2, last - 1, 2) : []);
  }

  private classRows(): Cell[][] {
    if (!this.backend.hasSheet(SHEET.classes)) return [];
    this.stats.sheetReads += 1;
    const last = this.backend.lastRow(SHEET.classes);
    return last >= 2 ? this.rows(SHEET.classes, 2, last - 1, 8) : [];
  }

  /** Ids of every class in the spreadsheet (a single-class spreadsheet that predates the Classes sheet is "main"). */
  classIds(): string[] {
    const ids: string[] = [];
    for (const r of this.classRows()) {
      const d = classRowToDoc(r);
      if (d && !ids.includes(String(d.id))) ids.push(String(d.id));
    }
    if (!ids.includes(CLASSROOM_ID) && this.readGlobals()) ids.unshift(CLASSROOM_ID);
    return ids;
  }

  /** Classes this person is on the roster of (active or removed). Read fresh: it decides what a student is shown. */
  classesOf(email: string): { cls: string; status: string }[] {
    return this.readAllKeyed('member', null).filter(([, k]) => k === email).map(([cls, , d]) => ({ cls, status: String(d.status ?? 'active') }));
  }

  /** A class's full document, or undefined when there is no such class. */
  readClassroom(cls: string): Doc | undefined {
    const globals = this.readGlobals();
    if (!globals) return undefined;
    const row = this.classRows().map(classRowToDoc).find((d) => d && d.id === cls);
    if (!row && cls !== CLASSROOM_ID) return undefined;
    return { ...mergeClassroom(globals, row), id: cls };
  }

  /** Secrets are one key/value sheet. The first class uses plain keys; other classes use "<key>.<class id>". */
  readSecrets(cls: string): Doc | undefined {
    this.stats.sheetReads += 1;
    const last = this.backend.lastRow(SHEET.secrets);
    const out: Doc = {};
    const suffix = cls === CLASSROOM_ID ? '' : `.${cls}`;
    for (const r of last >= 2 ? this.rows(SHEET.secrets, 2, last - 1, 2) : []) {
      const k = String(r[0] ?? '').trim();
      if (!k) continue;
      if (suffix ? k.endsWith(suffix) : !/\.[a-z0-9]{3,12}$/.test(k)) out[suffix ? k.slice(0, -suffix.length) : k] = typeof r[1] === 'string' ? r[1].trim() : r[1];
    }
    return Object.keys(out).length ? out : undefined;
  }

  /** A document read. `authoritative` readers (inside the lock) skip the cache for game state and membership. */
  readDoc(r: Route, authoritative: boolean): Doc | undefined {
    const cacheName = `${r.table}.${r.cls}.${r.key}`;
    switch (r.table) {
      case 'classroom':
      case 'secrets': {
        const hit = this.cacheGet(cacheName);
        if (hit) return JSON.parse(hit) as Doc;
        const d = r.table === 'classroom' ? this.readClassroom(r.cls) : this.readSecrets(r.cls);
        if (d) this.cachePut(cacheName, JSON.stringify(d), this.configTtl);
        return d;
      }
      case 'teacher': {
        // The Teachers sheet is tiny, so it is cached whole. That also makes "not a teacher" (every student's case) a cache hit.
        let map: Record<string, Doc> | null = null;
        const hit = this.cacheGet('teachers.all');
        if (hit) map = JSON.parse(hit) as Record<string, Doc>;
        else {
          map = Object.fromEntries(this.readAllKeyed('teacher', null).map(([, k, d]) => [k, d]));
          this.cachePut('teachers.all', JSON.stringify(map), this.configTtl);
        }
        return map[r.key];
      }
      case 'member':
        return this.readKeyed('member', r.cls, r.key, authoritative); // membership is never served from the cache
      case 'player':
      case 'campaign': {
        if (!authoritative) {
          const hit = this.cacheGet(cacheName);
          if (hit) return JSON.parse(hit) as Doc;
        }
        const d = this.readKeyed(r.table, r.cls, r.key, authoritative);
        if (d && !authoritative) this.cachePut(cacheName, JSON.stringify(d), 30); // short: a racing writer's value must win quickly
        return d;
      }
      default:
        return undefined;
    }
  }

  // ------------------------------------------------------------------ commit
  private commit(writes: Map<string, Doc | null>): void {
    const todo: { r: Route; doc: Doc }[] = [];
    for (const [path, doc] of writes) {
      const r = route(path);
      if (!r) throw new ServiceError('failed-precondition', 'This edition does not store that kind of record.');
      if (doc === null) throw new ServiceError('failed-precondition', 'Records are never deleted in this edition.');
      todo.push({ r, doc });
    }
    todo.sort((a, b) => (ORDER[a.r.table] ?? 5) - (ORDER[b.r.table] ?? 5));
    const touched = [...todo.map((t) => `${t.r.table}.${t.r.cls}.${t.r.key}`), 'teachers.all'];
    try {
      for (const { r, doc } of todo) this.writeDoc(r, doc);
    } catch (e) {
      this.cacheDrop([...touched, 'idx.player', 'idx.member', 'idx.teacher']);
      throw e instanceof ServiceError ? e : new ServiceError('aborted', 'Could not save to the spreadsheet. Please try again.');
    }
    this.cacheDrop(touched);
    for (const { r, doc } of todo) {
      if (r.table === 'player' || r.table === 'campaign') this.cachePut(`${r.table}.${r.cls}.${r.key}`, JSON.stringify(doc), this.stateTtl);
    }
  }

  private writeDoc(r: Route, doc: Doc): void {
    if (r.table === 'classroom') {
      this.writeClassRow(r.cls, doc);
      return;
    }
    if (r.table === 'secrets') {
      this.writeSecretRows(r.cls, doc);
      return;
    }
    if (!isKeyed(r.table)) throw new ServiceError('failed-precondition', 'Unsupported record.');
    const spec = KEYED[r.table];
    const row = spec.encode(r.key, doc, r.cls);
    this.stats.sheetWrites += 1;
    const at = this.findRow(r.table, r.cls, r.key, true);
    if (at) this.backend.writeRows(spec.sheet, at, [row]);
    else {
      this.backend.appendRows(spec.sheet, [row]);
      this.cacheDrop([`idx.${r.table}`]);
    }
  }

  private writeClassRow(cls: string, doc: Doc): void {
    if (!CLASS_ID.test(cls)) throw new ServiceError('invalid-argument', 'Invalid class.');
    const row = classDocToRow(cls, doc);
    this.stats.sheetWrites += 1;
    const last = this.backend.lastRow(SHEET.classes);
    const keys = last >= 2 ? this.rows(SHEET.classes, 2, last - 1, 1) : [];
    const at = keys.findIndex((k) => String(k[0] ?? '').trim().toLowerCase() === cls);
    if (at >= 0) this.backend.writeRows(SHEET.classes, at + 2, [row]);
    else this.backend.appendRows(SHEET.classes, [row]);
  }

  private writeSecretRows(cls: string, doc: Doc): void {
    const last = this.backend.lastRow(SHEET.secrets);
    const existing = last >= 2 ? this.rows(SHEET.secrets, 2, last - 1, 2) : [];
    const suffix = cls === CLASSROOM_ID ? '' : `.${cls}`;
    for (const [name, v] of Object.entries(doc)) {
      const k = `${name}${suffix}`;
      const i = existing.findIndex((row) => String(row[0] ?? '').trim() === k);
      this.stats.sheetWrites += 1;
      if (i >= 0) this.backend.writeRows(SHEET.secrets, i + 2, [[k, String(v)]]);
      else this.backend.appendRows(SHEET.secrets, [[k, String(v)]]);
    }
  }
}

class SheetsTx implements Tx {
  writes = new Map<string, Doc | null>();
  private memo = new Map<string, Doc | undefined>();
  constructor(
    private store: SheetsDocStore,
    private authoritative: boolean,
  ) {}

  private read(path: string): Doc | undefined {
    if (this.writes.has(path)) {
      const w = this.writes.get(path);
      return w === null ? undefined : (JSON.parse(JSON.stringify(w)) as Doc);
    }
    if (this.memo.has(path)) {
      const m = this.memo.get(path);
      return m === undefined ? undefined : (JSON.parse(JSON.stringify(m)) as Doc);
    }
    const r = route(path);
    const d = r ? this.store.readDoc(r, this.authoritative) : undefined;
    this.memo.set(path, d);
    return d === undefined ? undefined : (JSON.parse(JSON.stringify(d)) as Doc);
  }

  async get<T = Doc>(path: string): Promise<T | undefined> {
    return this.read(path) as T | undefined;
  }

  async getMany<T = Doc>(paths: string[]): Promise<(T | undefined)[]> {
    return paths.map((p) => this.read(p) as T | undefined);
  }

  async list<T = Doc>(collectionPath: string, where?: { field: string; equals: unknown }, limit?: number): Promise<[string, T][]> {
    const m = /^classrooms\/([^/]+)\/(members|players)$/.exec(collectionPath);
    if (!m || !CLASS_ID.test(m[1])) return [];
    const table = m[2] === 'members' ? 'member' : 'player';
    const out: [string, T][] = [];
    for (const [, key, doc] of this.store.readAllKeyed(table, m[1])) {
      const path = `${collectionPath}/${key}`;
      const effective = this.writes.has(path) ? this.writes.get(path) : doc;
      if (effective === null || effective === undefined) continue;
      if (where && effective[where.field] !== where.equals) continue;
      out.push([key, JSON.parse(JSON.stringify(effective)) as T]);
      if (limit !== undefined && out.length >= limit) break;
    }
    return out;
  }

  set(path: string, data: Doc): void {
    this.writes.set(path, JSON.parse(JSON.stringify(data)) as Doc);
    this.memo.delete(path);
  }

  delete(path: string): void {
    this.writes.set(path, null);
  }
}
