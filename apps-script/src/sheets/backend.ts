// The three platform services the Sheets store needs, as small synchronous-friendly interfaces.
// Production binds them to SpreadsheetApp / LockService / CacheService (../gas/gasAdapters.ts). Tests and the home preview bind
// them to in-memory fakes (./fakes.ts), so the real store logic runs in both.
export type Cell = string | number | boolean | null;

export interface Backend {
  hasSheet(name: string): boolean;
  /** Index of the last row with content (0 for an empty sheet). */
  lastRow(name: string): number;
  /** Rows [firstRow, firstRow + rowCount) with exactly colCount columns, as plain values. Rows beyond the data come back empty. */
  readRows(name: string, firstRow: number, rowCount: number, colCount: number): Cell[][];
  writeRows(name: string, firstRow: number, rows: Cell[][]): void;
  /** Appends after the last row and returns the row number of the first appended row. */
  appendRows(name: string, rows: Cell[][]): number;
}

/** Everything setup needs on top of plain reads and writes. */
export interface SetupBackend extends Backend {
  spreadsheetId(): string;
  createSheet(name: string): void;
  deleteSheet(name: string): void;
  setHeader(name: string, headers: string[]): void;
  getHeader(name: string, width: number): string[];
  /** Hidden sheets are only a convenience; the real protection is that students never have access to the spreadsheet. */
  hideSheet(name: string): void;
  /** Restricts edits to the owner (best effort; the owner always keeps access). */
  protectSheet(name: string, description: string): void;
  freezeHeader(name: string): void;
  /** Stores everything on the sheet as literal text (nothing is parsed as a date or evaluated as a formula). */
  plainText(name: string): void;
  getTimeZone(): string;
  setTimeZone(tz: string): void;
}

export class LockTimeoutError extends Error {
  constructor() {
    super('Could not obtain the lock in time.');
    this.name = 'LockTimeoutError';
  }
}

export interface Locker {
  /**
   * Returns a release function, or throws LockTimeoutError. Real Apps Script locks block the execution and answer immediately (a plain
   * function); the in-memory fake answers with a promise so tests can interleave callers.
   */
  acquire(waitMs: number): (() => void) | Promise<() => void>;
}

export interface CacheLike {
  get(key: string): string | null;
  getAll(keys: string[]): Record<string, string>;
  put(key: string, value: string, ttlSeconds: number): void;
  putAll(values: Record<string, string>, ttlSeconds: number): void;
  remove(key: string): void;
  removeAll(keys: string[]): void;
}

/** Sheet names and column layouts. The header row text is what a teacher sees; column order is what the code relies on. */
export const SHEET = {
  readme: 'README',
  settings: 'Settings',
  classes: 'Classes',
  teachers: 'Teachers',
  roster: 'Roster',
  players: 'Players',
  campaign: 'Campaign',
  secrets: 'Secrets',
  bonus: 'BonusBank',
  audit: 'Audit',
} as const;
export type SheetName = (typeof SHEET)[keyof typeof SHEET];

export const HEADERS: Record<Exclude<SheetName, 'README'>, string[]> = {
  Settings: ['setting', 'value'],
  Classes: ['class id', 'class name', 'grade level', 'class code', 'status (active / archived)', 'time zone', 'game settings (do not edit)', 'created'],
  Teachers: ['teacher email', 'name', 'status (active)'],
  Roster: ['student email', 'nickname', 'status (active / removed)', 'added', 'removed', 'removed by', 'class id'],
  Players: ['student email', 'game data (do not edit)', 'nickname', 'coins', 'lifetime coins', 'updated', 'class id'],
  Campaign: ['key', 'game data (do not edit)', 'updated', 'class id'],
  Secrets: ['key', 'value (private)'],
  BonusBank: ['id', 'question', 'choice A', 'choice B', 'choice C', 'choice D', 'correct (A-D)', 'explanation'],
  Audit: ['time', 'who', 'action', 'detail'],
};

/** Google Sheets rejects cells over 50,000 characters. The store refuses to write one rather than truncate game data. */
export const CELL_LIMIT = 49_000;

/** A leading = + - @ would make Sheets evaluate the text as a formula. A leading apostrophe stores it as literal text. */
export const safeCell = (v: string): string => (/^[=+\-@]/.test(v) ? `'${v}` : v);
