// Thin wrappers over the Apps Script services. Nothing here contains rules: it only translates calls. Typed loosely on purpose
// (the Apps Script globals have no type package in this repository); the logic is covered by the fakes and by tests that run the
// generated Code.gs against mock globals.
/* eslint-disable @typescript-eslint/no-explicit-any */
import type { ZoneBackend, ZonedParts } from '../../../src/game/zoned';
import { LockTimeoutError, type CacheLike, type Cell, type Locker, type SetupBackend } from '../sheets/backend';
import type { TriggerApi, TriggerInfo } from '../setup';

declare const SpreadsheetApp: any;
declare const LockService: any;
declare const CacheService: any;
declare const Utilities: any;
declare const ScriptApp: any;

export class GasBackend implements SetupBackend {
  constructor(private ss: any) {}
  private sh(name: string): any {
    const s = this.ss.getSheetByName(name);
    if (!s) throw new Error(`The sheet "${name}" is missing. Run Math Boss > Set up.`);
    return s;
  }
  private room(sh: any, lastNeeded: number): void {
    const max = sh.getMaxRows();
    if (lastNeeded > max) sh.insertRowsAfter(max, lastNeeded - max + 100);
  }
  spreadsheetId = (): string => this.ss.getId();
  hasSheet = (name: string): boolean => !!this.ss.getSheetByName(name);
  createSheet(name: string): void {
    if (!this.ss.getSheetByName(name)) this.ss.insertSheet(name);
  }
  deleteSheet(name: string): void {
    const s = this.ss.getSheetByName(name);
    if (s) this.ss.deleteSheet(s);
  }
  lastRow = (name: string): number => this.sh(name).getLastRow();
  readRows(name: string, first: number, count: number, cols: number): Cell[][] {
    const sh = this.sh(name);
    this.room(sh, first + count - 1);
    return sh.getRange(first, 1, count, cols).getValues();
  }
  writeRows(name: string, first: number, rows: Cell[][]): void {
    if (!rows.length) return;
    const sh = this.sh(name);
    this.room(sh, first + rows.length - 1);
    sh.getRange(first, 1, rows.length, rows[0].length).setValues(rows);
  }
  appendRows(name: string, rows: Cell[][]): number {
    const first = this.sh(name).getLastRow() + 1;
    this.writeRows(name, first, rows);
    return first;
  }
  setHeader(name: string, headers: string[]): void {
    this.sh(name).getRange(1, 1, 1, headers.length).setValues([headers]).setFontWeight('bold');
  }
  getHeader(name: string, width: number): string[] {
    return this.sh(name).getRange(1, 1, 1, width).getValues()[0].map((v: unknown) => String(v ?? ''));
  }
  hideSheet(name: string): void {
    const s = this.sh(name);
    if (!s.isSheetHidden()) s.hideSheet();
  }
  protectSheet(name: string, description: string): void {
    const s = this.sh(name);
    const existing = s.getProtections(SpreadsheetApp.ProtectionType.SHEET);
    if (existing.some((p: any) => p.getDescription() === description)) return;
    const p = s.protect().setDescription(description);
    try {
      p.removeEditors(p.getEditors());
      if (p.canDomainEdit()) p.setDomainEdit(false);
    } catch {
      /* the owner always keeps access; other editors may not exist */
    }
  }
  freezeHeader(name: string): void {
    this.sh(name).setFrozenRows(1);
  }
  plainText(name: string): void {
    const s = this.sh(name);
    s.getRange(1, 1, s.getMaxRows(), Math.max(1, s.getMaxColumns())).setNumberFormat('@');
  }
  getTimeZone = (): string => this.ss.getSpreadsheetTimeZone();
  setTimeZone(tz: string): void {
    this.ss.setSpreadsheetTimeZone(tz);
  }
}

export class GasLocker implements Locker {
  acquire(waitMs: number): () => void {
    const lock = LockService.getScriptLock();
    try {
      lock.waitLock(waitMs);
    } catch {
      throw new LockTimeoutError();
    }
    return () => lock.releaseLock();
  }
}

export class GasCache implements CacheLike {
  private c = CacheService.getScriptCache();
  get = (k: string): string | null => this.c.get(k);
  getAll = (keys: string[]): Record<string, string> => this.c.getAll(keys);
  put = (k: string, v: string, ttl: number): void => this.c.put(k, v, ttl);
  putAll = (o: Record<string, string>, ttl: number): void => this.c.putAll(o, ttl);
  remove = (k: string): void => this.c.remove(k);
  removeAll = (keys: string[]): void => this.c.removeAll(keys);
}

const GMT_LIKE = /^(UTC|GMT|Etc\/(UTC|GMT.*)|UCT|Zulu|Universal)$/i;
export const gasZone: ZoneBackend = {
  parts(t: number, tz: string): ZonedParts {
    const [year, month, day, hour, minute, second] = Utilities.formatDate(new Date(t), tz, 'yyyy,M,d,H,m,s').split(',').map(Number);
    return { year, month, day, hour, minute, second };
  },
  valid(tz: string): boolean {
    if (typeof tz !== 'string' || tz.length < 1 || tz.length > 64 || !/^[A-Za-z0-9_+\-/]+$/.test(tz)) return false;
    try {
      const abbr = String(Utilities.formatDate(new Date(0), tz, 'z'));
      // An unknown zone name silently becomes GMT in the Java time library, so a GMT answer is only believable for GMT-like names.
      return abbr !== 'GMT' || GMT_LIKE.test(tz);
    } catch {
      return false;
    }
  },
};

export const gasTriggers: TriggerApi = {
  list: (): TriggerInfo[] => ScriptApp.getProjectTriggers().map((t: any) => ({ id: t.getUniqueId(), handler: t.getHandlerFunction(), kind: String(t.getEventType()) })),
  remove(id: string): void {
    for (const t of ScriptApp.getProjectTriggers()) if (t.getUniqueId() === id) ScriptApp.deleteTrigger(t);
  },
  createHourly(handler: string): void {
    ScriptApp.newTrigger(handler).timeBased().everyHours(1).create();
  },
  createOnEdit(handler: string, spreadsheetId: string): void {
    ScriptApp.newTrigger(handler).forSpreadsheet(spreadsheetId).onEdit().create();
  },
};
