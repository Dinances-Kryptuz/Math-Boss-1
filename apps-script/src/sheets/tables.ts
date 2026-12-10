// How each service document maps onto a sheet. Documents are addressed by the same paths the game service always used
// (classrooms/main/players/<email> ...), so the service logic is unchanged; only this file knows they live in a spreadsheet.
import type { Doc } from '../core/store';
import { CELL_LIMIT, SHEET, safeCell, type Cell } from './backend';

export const CLASSROOM_ID = 'main';

export type TableId = 'classroom' | 'member' | 'player' | 'campaign' | 'secrets' | 'teacher' | 'bonusBank';

export interface Route {
  table: TableId;
  key: string;
}

/** Maps a service document path to its table, or null for a path this edition does not store (fail closed). */
export function route(path: string): Route | null {
  const m = /^classrooms\/([^/]+)(?:\/(.*))?$/.exec(path);
  if (m) {
    if (m[1] !== CLASSROOM_ID) return null; // one classroom per spreadsheet
    const rest = m[2] ?? '';
    if (rest === '') return { table: 'classroom', key: CLASSROOM_ID };
    if (rest === 'battle/campaign') return { table: 'campaign', key: 'campaign' };
    if (rest === 'serverOnly/secrets') return { table: 'secrets', key: 'secrets' };
    const k = /^(members|players)\/([^/]+)$/.exec(rest);
    if (k) return { table: k[1] === 'members' ? 'member' : 'player', key: k[2].toLowerCase() };
    return null;
  }
  const t = /^teachers\/([^/]+)$/.exec(path);
  if (t) return { table: 'teacher', key: t[1].toLowerCase() };
  return null;
}

export interface KeyedTable {
  sheet: string;
  cols: number;
  /** Row -> document, or undefined for an unusable row. */
  decode(row: Cell[]): Doc | undefined;
  encode(key: string, doc: Doc): Cell[];
}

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
    cols: 6,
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
    encode: (key, d) => [key, safeCell(String(d.displayName ?? '')), String(d.status ?? 'active'), iso(d.approvedAt), iso(d.removedAt), safeCell(String(d.removedBy ?? ''))],
  },
  player: {
    sheet: SHEET.players,
    cols: 6,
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
    encode: (key, d) => [key, json(d), safeCell(String(d.nickname ?? '')), Number(d.coins ?? 0), Number(d.lifetimeCoins ?? 0), new Date().toISOString()],
  },
  campaign: {
    sheet: SHEET.campaign,
    cols: 3,
    decode: (r) => {
      const raw = str(r[1]);
      if (!raw) return undefined;
      try {
        return JSON.parse(raw) as Doc;
      } catch {
        return undefined;
      }
    },
    encode: (key, d) => [key, json(d), new Date().toISOString()],
  },
  teacher: {
    sheet: SHEET.teachers,
    cols: 3,
    decode: (r) => {
      const email = str(r[0]).toLowerCase();
      if (!email) return undefined;
      return { email, name: str(r[1]), status: str(r[2]).toLowerCase() === 'active' ? 'active' : 'inactive' };
    },
    encode: (key, d) => [key, safeCell(String(d.name ?? '')), String(d.status ?? 'active')],
  },
};

/** Settings sheet <-> the classroom document. Unknown or malformed values fall back to safe defaults in normalizeSettings. */
export const SETTING_KEYS = ['className', 'gradeLevel', 'timeZone', 'ownerEmail', 'allowedDomains', 'classStatus', 'gameSettings', 'spreadsheetId', 'schemaVersion', 'setupAt', 'openTesting', 'teacherCode', 'classCode'] as const;

export function settingsToClassroom(rows: Cell[][]): Doc | undefined {
  const kv = new Map<string, string>();
  for (const r of rows) if (str(r[0])) kv.set(str(r[0]), typeof r[1] === 'string' ? r[1].trim() : r[1] === null || r[1] === undefined ? '' : String(r[1]));
  if (!kv.get('ownerEmail')) return undefined; // setup has not run: there is no classroom
  let settings: unknown = {};
  try {
    settings = JSON.parse(kv.get('gameSettings') || '{}');
  } catch {
    settings = {};
  }
  return {
    ownerUid: kv.get('ownerEmail')!.toLowerCase(),
    name: kv.get('className') || 'Math Boss class',
    gradeLevel: kv.get('gradeLevel') || 'Mixed',
    timezone: kv.get('timeZone') || 'UTC',
    allowedDomains: (kv.get('allowedDomains') || '').split(',').map((d) => d.trim().toLowerCase()).filter(Boolean),
    status: kv.get('classStatus') === 'archived' ? 'archived' : 'active',
    // TEST MODE ONLY: lets any Google visitor in without an email list. Off unless the owner types TRUE in the Settings sheet.
    openTesting: kv.get('openTesting')?.toUpperCase() === 'TRUE',
    classCode: (kv.get('classCode') || '').toUpperCase().replace(/[^A-Z0-9]/g, ''),
    teacherCode: kv.get('teacherCode') || '', // never sent to the browser (see classroomInfo)
    settings,
    createdAt: Date.parse(kv.get('setupAt') || '') || undefined,
  };
}

export function classroomToSettingRows(d: Doc): [string, Cell][] {
  return [
    ['className', safeCell(String(d.name ?? ''))],
    ['gradeLevel', String(d.gradeLevel ?? 'Mixed')],
    ['timeZone', String(d.timezone ?? 'UTC')],
    ['classStatus', d.status === 'archived' ? 'archived' : 'active'],
    ['gameSettings', json((d.settings ?? {}) as Doc)],
    ['classCode', safeCell(String(d.classCode ?? ''))],
  ];
}
