// How each service document maps onto a sheet. Documents are addressed by the same paths the game service always used
// (classrooms/main/players/<email> ...), so the service logic is unchanged; only this file knows they live in a spreadsheet.
import type { Doc } from '../core/store';
import { CELL_LIMIT, SHEET, safeCell, type Cell } from './backend';

/** The first class of every spreadsheet. Older spreadsheets (one class, no Classes sheet) keep working as this class. */
export const CLASSROOM_ID = 'main';
export const CLASS_ID = /^[a-z0-9]{3,12}$/;

export type TableId = 'classroom' | 'member' | 'player' | 'campaign' | 'secrets' | 'teacher' | 'bonusBank';

export interface Route {
  table: TableId;
  /** The student email (member, player), or the teacher email, or the class id for classroom/secrets/campaign. */
  key: string;
  /** The class the record belongs to ('' for tables shared by every class, such as Teachers). */
  cls: string;
}

/** Maps a service document path to its table, or null for a path this edition does not store (fail closed). */
export function route(path: string): Route | null {
  const m = /^classrooms\/([^/]+)(?:\/(.*))?$/.exec(path);
  if (m) {
    const cls = m[1];
    if (!CLASS_ID.test(cls)) return null;
    const rest = m[2] ?? '';
    if (rest === '') return { table: 'classroom', key: cls, cls };
    if (rest === 'battle/campaign') return { table: 'campaign', key: 'campaign', cls };
    if (rest === 'serverOnly/secrets') return { table: 'secrets', key: 'secrets', cls };
    const k = /^(members|players)\/([^/]+)$/.exec(rest);
    if (k) return { table: k[1] === 'members' ? 'member' : 'player', key: k[2].toLowerCase(), cls };
    return null;
  }
  const t = /^teachers\/([^/]+)$/.exec(path);
  if (t) return { table: 'teacher', key: t[1].toLowerCase(), cls: '' };
  return null;
}

export interface KeyedTable {
  sheet: string;
  cols: number;
  /** Column holding the class id, or -1 for a table every class shares. A blank class cell means the first class ("main"). */
  classCol: number;
  /** Row -> document, or undefined for an unusable row. */
  decode(row: Cell[]): Doc | undefined;
  encode(key: string, doc: Doc, cls: string): Cell[];
}

/** The class a keyed row belongs to. */
export const rowClass = (spec: { classCol: number }, row: Cell[]): string => (spec.classCol < 0 ? '' : String(row[spec.classCol] ?? '').trim().toLowerCase() || CLASSROOM_ID);

const str = (v: Cell | undefined): string => (v === null || v === undefined ? '' : String(v)).trim();
const iso = (ms: unknown): string => (typeof ms === 'number' && Number.isFinite(ms) ? new Date(ms).toISOString() : '');
const parseMs = (v: Cell | undefined): number | null => {
  // Sheets turns text that looks like a date into a real date unless the column is plain text; accept both.
  if (v && typeof v === 'object' && typeof (v as unknown as Date).getTime === 'function') return (v as unknown as Date).getTime();
  const s = str(v);
  if (!s) return null;
  const t = Date.parse(s);
  return Number.isNaN(t) ? null : t;
};
const json = (doc: Doc): string => {
  const s = JSON.stringify(doc);
  if (s.length > CELL_LIMIT) throw new Error('A game record is too large to store in one cell.');
  return s;
};

export const KEYED: Record<'member' | 'player' | 'campaign' | 'teacher', KeyedTable> = {
  member: {
    sheet: SHEET.roster,
    cols: 7,
    classCol: 6,
    decode: (r) => {
      const email = str(r[0]).toLowerCase();
      if (!email) return undefined;
      // A blank status means "active" (a teacher typed an email); any other unknown word fails closed as removed.
      const s = str(r[2]).toLowerCase();
      const status = s === '' || s === 'active' ? 'active' : 'removed';
      const doc: Doc = { uid: email, displayName: str(r[1]) || email.split('@')[0], status };
      const added = parseMs(r[3]);
      if (added !== null) doc.approvedAt = added;
      const removed = parseMs(r[4]);
      if (removed !== null) doc.removedAt = removed;
      if (str(r[5])) doc.removedBy = str(r[5]);
      return doc;
    },
    encode: (key, d, cls) => [key, safeCell(String(d.displayName ?? '')), String(d.status ?? 'active'), iso(d.approvedAt), iso(d.removedAt), safeCell(String(d.removedBy ?? '')), cls],
  },
  player: {
    sheet: SHEET.players,
    cols: 7,
    classCol: 6,
    decode: (r) => {
      const raw = str(r[1]);
      if (!raw) return undefined;
      try {
        const d = JSON.parse(raw);
        return d && typeof d === 'object' ? (d as Doc) : undefined;
      } catch {
        return undefined;
      }
    },
    encode: (key, d, cls) => [key, json(d), safeCell(String(d.nickname ?? '')), Number(d.coins ?? 0), Number(d.lifetimeCoins ?? 0), new Date().toISOString(), cls],
  },
  campaign: {
    sheet: SHEET.campaign,
    cols: 4,
    classCol: 3,
    decode: (r) => {
      const raw = str(r[1]);
      if (!raw) return undefined;
      try {
        return JSON.parse(raw) as Doc;
      } catch {
        return undefined;
      }
    },
    encode: (key, d, cls) => [key, json(d), new Date().toISOString(), cls],
  },
  teacher: {
    sheet: SHEET.teachers,
    cols: 3,
    classCol: -1,
    decode: (r) => {
      const email = str(r[0]).toLowerCase();
      if (!email) return undefined;
      return { email, name: str(r[1]), status: str(r[2]).toLowerCase() === 'active' ? 'active' : 'inactive' };
    },
    encode: (key, d) => [key, safeCell(String(d.name ?? '')), String(d.status ?? 'active')],
  },
};

/** Settings sheet keys. The class's own name, code, settings and time zone live on the Classes sheet; these are the spreadsheet-wide ones. */
export const SETTING_KEYS = ['className', 'gradeLevel', 'timeZone', 'ownerEmail', 'allowedDomains', 'classStatus', 'gameSettings', 'spreadsheetId', 'schemaVersion', 'setupAt', 'openTesting', 'teacherCode', 'classCode'] as const;

const cleanCode = (v: unknown): string => String(v ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '');

function settingsMap(rows: Cell[][]): Map<string, string> {
  const kv = new Map<string, string>();
  for (const r of rows) if (str(r[0])) kv.set(str(r[0]), typeof r[1] === 'string' ? r[1].trim() : r[1] === null || r[1] === undefined ? '' : String(r[1]));
  return kv;
}

function parseJson(raw: string | undefined): unknown {
  try {
    return JSON.parse(raw || '{}');
  } catch {
    return {};
  }
}

/** The spreadsheet-wide part of a classroom document (owner, school domains, testing mode). Undefined until setup has run. */
export function settingsToGlobals(rows: Cell[][]): Doc | undefined {
  const kv = settingsMap(rows);
  if (!kv.get('ownerEmail')) return undefined;
  return {
    ownerUid: kv.get('ownerEmail')!.toLowerCase(),
    allowedDomains: (kv.get('allowedDomains') || '').split(',').map((d) => d.trim().toLowerCase()).filter(Boolean),
    // TEST MODE ONLY: lets any Google visitor in without an email list. Off unless the owner types TRUE in the Settings sheet.
    openTesting: kv.get('openTesting')?.toUpperCase() === 'TRUE',
    teacherCode: kv.get('teacherCode') || '', // never sent to the browser (see classroomInfo)
    createdAt: Date.parse(kv.get('setupAt') || '') || undefined,
    // Defaults used by the first class of a spreadsheet that has no Classes row yet (older single-class spreadsheets).
    legacy: {
      name: kv.get('className') || 'Math Boss class',
      gradeLevel: kv.get('gradeLevel') || 'Mixed',
      timezone: kv.get('timeZone') || 'UTC',
      status: kv.get('classStatus') === 'archived' ? 'archived' : 'active',
      classCode: cleanCode(kv.get('classCode')),
      settings: parseJson(kv.get('gameSettings')),
    },
  };
}

/** Classes sheet row -> the class part of a classroom document. */
export function classRowToDoc(r: Cell[]): Doc | undefined {
  const id = str(r[0]).toLowerCase();
  if (!id || !CLASS_ID.test(id)) return undefined;
  return {
    id,
    name: str(r[1]) || 'Math Boss class',
    gradeLevel: str(r[2]) || 'Mixed',
    classCode: cleanCode(r[3]),
    status: str(r[4]).toLowerCase() === 'archived' ? 'archived' : 'active',
    timezone: str(r[5]) || 'UTC',
    settings: parseJson(typeof r[6] === 'string' ? r[6] : ''),
    createdAt: parseMs(r[7]) ?? undefined,
  };
}

export function classDocToRow(id: string, d: Doc): Cell[] {
  return [id, safeCell(String(d.name ?? '')), String(d.gradeLevel ?? 'Mixed'), safeCell(String(d.classCode ?? '')), d.status === 'archived' ? 'archived' : 'active', String(d.timezone ?? 'UTC'), json((d.settings ?? {}) as Doc), iso(d.createdAt) || new Date().toISOString()];
}

/** The full classroom document: spreadsheet-wide values plus the class's own row. */
export function mergeClassroom(globals: Doc, row: Doc | undefined): Doc {
  const { legacy, ...rest } = globals as Doc & { legacy: Doc };
  const own = row ?? legacy;
  return { ...rest, name: own.name, gradeLevel: own.gradeLevel, timezone: own.timezone, status: own.status, classCode: own.classCode, settings: own.settings };
}
