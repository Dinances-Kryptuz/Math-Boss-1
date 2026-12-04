// In-memory stand-ins for SpreadsheetApp, LockService and CacheService. They exist so the real store, router and setup code can
// be tested (and previewed in a browser) without a Google account. They model the limits that matter: 50,000-character cells,
// a script-wide lock that serializes writers, and a cache that expires and can be wiped at any time.
import { CELL_LIMIT, LockTimeoutError, type CacheLike, type Cell, type Locker, type SetupBackend } from './backend';

interface FakeSheet {
  rows: Cell[][]; // rows[0] is row 1
  hidden: boolean;
  protectedBy: string | null;
  frozen: boolean;
}

export class FakeSpreadsheet implements SetupBackend {
  sheets = new Map<string, FakeSheet>();
  tz = 'America/New_York';
  id: string;
  reads = 0;
  writes = 0;
  /** Set to make the next writeRows/appendRows throw (simulates a quota error or a killed execution). */
  failNextWrite = 0;
  /** Let this many writes succeed, then fail one (simulates an execution killed between two row writes). */
  failAfter: number | null = null;
  constructor(id = 'fake-sheet-1') {
    this.id = id;
  }
  spreadsheetId = () => this.id;
  hasSheet = (n: string) => this.sheets.has(n);
  createSheet(n: string) {
    if (!this.sheets.has(n)) this.sheets.set(n, { rows: [], hidden: false, protectedBy: null, frozen: false });
  }
  deleteSheet = (n: string) => void this.sheets.delete(n);
  private sheet(n: string): FakeSheet {
    const s = this.sheets.get(n);
    if (!s) throw new Error(`No sheet named ${n}`);
    return s;
  }
  lastRow(n: string): number {
    const s = this.sheet(n);
    let last = s.rows.length;
    while (last > 0 && s.rows[last - 1].every((c) => c === '' || c === null || c === undefined)) last -= 1;
    return last;
  }
  readRows(n: string, first: number, count: number, cols: number): Cell[][] {
    this.reads += 1;
    const s = this.sheet(n);
    return Array.from({ length: count }, (_, i) => Array.from({ length: cols }, (_, c) => s.rows[first - 1 + i]?.[c] ?? ''));
  }
  private check(rows: Cell[][]) {
    if (this.failAfter !== null) {
      if (this.failAfter === 0) {
        this.failAfter = null;
        throw new Error('Simulated Sheets write failure (mid-commit)');
      }
      this.failAfter -= 1;
    }
    if (this.failNextWrite > 0) {
      this.failNextWrite -= 1;
      throw new Error('Simulated Sheets write failure');
    }
    for (const r of rows) for (const c of r) if (typeof c === 'string' && c.length > 50_000) throw new Error('Cell exceeds the 50,000 character limit');
  }
  writeRows(n: string, first: number, rows: Cell[][]) {
    this.check(rows);
    this.writes += 1;
    const s = this.sheet(n);
    rows.forEach((r, i) => {
      while (s.rows.length < first - 1 + i) s.rows.push([]);
      s.rows[first - 1 + i] = [...r];
    });
  }
  appendRows(n: string, rows: Cell[][]): number {
    this.check(rows);
    this.writes += 1;
    const s = this.sheet(n);
    const first = this.lastRow(n) + 1;
    s.rows.length = first - 1;
    for (const r of rows) s.rows.push([...r]);
    return first;
  }
  setHeader(n: string, h: string[]) {
    this.writeRows(n, 1, [h]);
  }
  getHeader(n: string, w: number): string[] {
    return this.readRows(n, 1, 1, w)[0].map(String);
  }
  hideSheet = (n: string) => void (this.sheet(n).hidden = true);
  protectSheet = (n: string, d: string) => void (this.sheet(n).protectedBy = d);
  freezeHeader = (n: string) => void (this.sheet(n).frozen = true);
  plainText = (n: string) => void this.sheet(n);
  getTimeZone = () => this.tz;
  setTimeZone = (tz: string) => void (this.tz = tz);
  /** Test helper: the sheet as a plain table. */
  dump(n: string): Cell[][] {
    return this.sheet(n).rows.slice(0, this.lastRow(n)).map((r) => [...r]);
  }
}

/**
 * An async mutex with a wait limit. `Apps Script` waitLock blocks the calling execution; here callers queue as promises, which
 * interleaves them at exactly the same points a real lock would serialize them.
 */
export class FakeLocker implements Locker {
  private held = false;
  private queue: (() => void)[] = [];
  maxQueue = 0;
  acquisitions = 0;
  acquire(waitMs: number): Promise<() => void> {
    const take = () => {
      this.held = true;
      this.acquisitions += 1;
      let released = false;
      return () => {
        if (released) return;
        released = true;
        const next = this.queue.shift();
        if (next) next();
        else this.held = false;
      };
    };
    if (!this.held) return Promise.resolve(take());
    return new Promise((resolve, reject) => {
      const waiter = () => {
        clearTimeout(timer);
        resolve(take());
      };
      const timer = setTimeout(() => {
        const i = this.queue.indexOf(waiter);
        if (i >= 0) this.queue.splice(i, 1);
        reject(new LockTimeoutError());
      }, waitMs);
      this.queue.push(waiter);
      this.maxQueue = Math.max(this.maxQueue, this.queue.length);
    });
  }
}

/** CacheService look-alike: per-key expiry, a 100 KB value limit, and `clear()` / `failing` to model eviction and outages. */
export class FakeCache implements CacheLike {
  private data = new Map<string, { v: string; until: number }>();
  failing = false;
  constructor(private now: () => number = Date.now) {}
  private guard() {
    if (this.failing) throw new Error('Cache unavailable');
  }
  get(key: string): string | null {
    this.guard();
    const e = this.data.get(key);
    if (!e) return null;
    if (e.until <= this.now()) {
      this.data.delete(key);
      return null;
    }
    return e.v;
  }
  getAll(keys: string[]): Record<string, string> {
    const out: Record<string, string> = {};
    for (const k of keys) {
      const v = this.get(k);
      if (v !== null) out[k] = v;
    }
    return out;
  }
  put(key: string, value: string, ttl: number): void {
    this.guard();
    if (value.length > 100_000) throw new Error('Argument too large');
    this.data.set(key, { v: value, until: this.now() + Math.min(ttl, 21_600) * 1000 });
  }
  putAll(values: Record<string, string>, ttl: number): void {
    for (const [k, v] of Object.entries(values)) this.put(k, v, ttl);
  }
  remove(key: string): void {
    this.guard();
    this.data.delete(key);
  }
  removeAll(keys: string[]): void {
    this.guard();
    for (const k of keys) this.data.delete(k);
  }
  clear(): void {
    this.data.clear();
  }
  get size(): number {
    return this.data.size;
  }
}

export { CELL_LIMIT };
