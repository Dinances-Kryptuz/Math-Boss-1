// Test support: a mock of the Apps Script globals that Code.gs uses, detailed enough to run the GENERATED Code.gs end to end.
// Mocked verification only: it models the documented behaviour (text-vs-date cells, the 100 KB cache limit, locks that throw on
// timeout, Utilities.formatDate answering GMT for an unknown zone) but it is not Google. See docs/LIMITATIONS.md.
/* eslint-disable @typescript-eslint/no-explicit-any */
import vm from 'node:vm';

const ISO = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?Z$/;

class MockSheet {
  values: any[][] = [];
  hidden = false;
  frozen = 0;
  textFormat = false;
  protections: { description: string }[] = [];
  grid = 1000;
  constructor(public name: string) {}
  getLastRow() {
    let n = this.values.length;
    while (n > 0 && this.values[n - 1].every((v) => v === '' || v === null || v === undefined)) n -= 1;
    return n;
  }
  getMaxRows() {
    return this.grid;
  }
  getMaxColumns() {
    return 26;
  }
  insertRowsAfter(_after: number, n: number) {
    this.grid += n;
  }
  getRange(r: number, c: number, nr = 1, nc = 1) {
    const sh = this;
    if (r < 1 || c < 1 || r + nr - 1 > sh.grid) throw new Error('The coordinates of the range are outside the dimensions of the sheet.');
    const range = {
      getValues: () =>
        Array.from({ length: nr }, (_, i) =>
          Array.from({ length: nc }, (_, j) => {
            const v = sh.values[r - 1 + i]?.[c - 1 + j] ?? '';
            // Like Sheets: text that looks like a date becomes a Date unless the cells are formatted as plain text.
            return typeof v === 'string' && !sh.textFormat && ISO.test(v) ? new Date(v) : v;
          }),
        ),
      setValues: (rows: any[][]) => {
        if (rows.length !== nr || rows.some((row) => row.length !== nc)) throw new Error('The number of rows or columns in the data does not match the range.');
        rows.forEach((row, i) => {
          while (sh.values.length < r - 1 + i) sh.values.push([]);
          const target = (sh.values[r - 1 + i] ??= []);
          row.forEach((v, j) => {
            if (typeof v === 'string' && v.length > 50_000) throw new Error('Your input contains more than the maximum of 50000 characters in a single cell.');
            // Like Sheets: a string starting with = is a formula unless the cells are plain text (we only record that it would be).
            if (typeof v === 'string' && v.startsWith('=') && !sh.textFormat) (target as any).formulaInjected = true;
            target[c - 1 + j] = v;
          });
        });
        return range;
      },
      setFontWeight: () => range,
      setNumberFormat: (f: string) => {
        if (f === '@') sh.textFormat = true;
        return range;
      },
    };
    return range;
  }
  setFrozenRows(n: number) {
    this.frozen = n;
  }
  hideSheet() {
    this.hidden = true;
  }
  isSheetHidden() {
    return this.hidden;
  }
  protect() {
    const p = { description: '' };
    this.protections.push(p);
    const api = { setDescription: (d: string) => ((p.description = d), api), removeEditors: () => api, getEditors: () => [], canDomainEdit: () => false, setDomainEdit: () => api };
    return api;
  }
  getProtections() {
    return this.protections.map((p) => ({ getDescription: () => p.description }));
  }
}

export interface MockGas {
  globals: Record<string, any>;
  sheets: Map<string, MockSheet>;
  session: { active: string; effective: string; scriptTz: string };
  lock: { heldByOther: boolean; acquisitions: number };
  cache: Map<string, string>;
  triggers: { id: string; handler: string; kind: string }[];
  properties: Map<string, string>;
  ui: { alerts: string[]; menus: string[] };
  html: { loaded: string[]; title: string };
  clock: { now: number };
  logs: string[];
  sheetTz: { value: string };
  spreadsheetId: string;
  /** Spreadsheets created by SpreadsheetApp.create (standalone scripts). */
  created: { count: number };
}

export function makeMockGas(opts: { owner: string; spreadsheetId?: string; now?: number; standalone?: boolean }): MockGas {
  const sheets = new Map<string, MockSheet>();
  const session = { active: opts.owner, effective: opts.owner, scriptTz: 'America/New_York' };
  const lock = { heldByOther: false, acquisitions: 0 };
  const cache = new Map<string, string>();
  const triggers: MockGas['triggers'] = [];
  const properties = new Map<string, string>();
  const ui = { alerts: [] as string[], menus: [] as string[] };
  const html = { loaded: [] as string[], title: '' };
  const clock = { now: opts.now ?? Date.now() };
  const logs: string[] = [];
  const created = { count: 0 };
  const sheetTz = { value: 'America/New_York' };
  const spreadsheetId = opts.spreadsheetId ?? 'mock-sheet-id';
  let n = 0;

  const ss = {
    getId: () => spreadsheetId,
    getUrl: () => `https://docs.google.com/spreadsheets/d/${spreadsheetId}`,
    getSheetByName: (name: string) => sheets.get(name) ?? null,
    insertSheet: (name: string) => {
      const s = new MockSheet(name);
      sheets.set(name, s);
      return s;
    },
    deleteSheet: (s: MockSheet) => {
      if (sheets.size <= 1) throw new Error("You can't delete the only sheet.");
      sheets.delete(s.name);
    },
    getSpreadsheetTimeZone: () => sheetTz.value,
    setSpreadsheetTimeZone: (tz: string) => void (sheetTz.value = tz),
  };
  sheets.set('Sheet1', new MockSheet('Sheet1'));

  const builder = (handler: string) => {
    let kind = 'CLOCK';
    const b: any = {
      timeBased: () => ((kind = 'CLOCK'), b),
      everyHours: () => b,
      forSpreadsheet: () => b,
      onEdit: () => ((kind = 'ON_EDIT'), b),
      create: () => {
        const t = { id: `trig-${++n}`, handler, kind };
        triggers.push(t);
        return { getUniqueId: () => t.id };
      },
    };
    return b;
  };

  const formatParts = (d: Date, tz: string) => {
    const f = new Intl.DateTimeFormat('en-US', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric' });
    const o: Record<string, string> = {};
    for (const p of f.formatToParts(d)) o[p.type] = p.value;
    return o;
  };

  const globals: Record<string, any> = {
    console: { error: (m: string) => logs.push(String(m)), log: (m: string) => logs.push(String(m)) },
    Logger: { log: (m: string) => logs.push(String(m)) },
    SpreadsheetApp: {
      ProtectionType: { SHEET: 'SHEET' },
      // A standalone script (made at script.google.com) has no active spreadsheet: Apps Script returns null.
      getActiveSpreadsheet: () => (opts.standalone ? null : ss),
      create: () => {
        created.count += 1;
        return ss;
      },
      openById: (id: string) => {
        if (id !== spreadsheetId) throw new Error('No spreadsheet with that id');
        return ss;
      },
      getUi: () => ({
        alert: (title: string, text: string) => void ui.alerts.push(`${title}\n${text}`),
        ButtonSet: { OK: 'OK' },
        createMenu: (name: string) => {
          const m: any = { addItem: (label: string) => (ui.menus.push(`${name}/${label}`), m), addToUi: () => {} };
          return m;
        },
      }),
    },
    LockService: {
      getScriptLock: () => ({
        waitLock: () => {
          if (lock.heldByOther) throw new Error('Lock timeout: another process was holding the lock for too long.');
          lock.acquisitions += 1;
        },
        releaseLock: () => {},
      }),
    },
    CacheService: {
      getScriptCache: () => ({
        get: (k: string) => cache.get(k) ?? null,
        getAll: (keys: string[]) => Object.fromEntries(keys.filter((k) => cache.has(k)).map((k) => [k, cache.get(k)])),
        put: (k: string, v: string) => {
          if (v.length > 100_000) throw new Error('Argument too large: value');
          cache.set(k, v);
        },
        putAll: (o: Record<string, string>) => Object.entries(o).forEach(([k, v]) => cache.set(k, v)),
        remove: (k: string) => void cache.delete(k),
        removeAll: (keys: string[]) => keys.forEach((k) => cache.delete(k)),
      }),
    },
    Utilities: {
      getUuid: () => `00000000-0000-4000-8000-${String(++n).padStart(12, '0')}`,
      sleep: () => {},
      formatDate: (d: Date, tz: string, fmt: string) => {
        let known = true;
        try {
          new Intl.DateTimeFormat('en-US', { timeZone: tz });
        } catch {
          known = false; // Java's TimeZone silently falls back to GMT
        }
        if (fmt === 'z') return known ? (new Intl.DateTimeFormat('en-US', { timeZone: tz, timeZoneName: 'short' }).formatToParts(d).find((p) => p.type === 'timeZoneName')?.value ?? 'GMT') : 'GMT';
        const p = formatParts(d, known ? tz : 'UTC');
        return [p.year, p.month, p.day, String(Number(p.hour) % 24), p.minute, p.second].join(',');
      },
    },
    Session: {
      getActiveUser: () => ({ getEmail: () => session.active }),
      getEffectiveUser: () => ({ getEmail: () => session.effective }),
      getScriptTimeZone: () => session.scriptTz,
    },
    ScriptApp: {
      getProjectTriggers: () => triggers.map((t) => ({ getUniqueId: () => t.id, getHandlerFunction: () => t.handler, getEventType: () => t.kind })),
      deleteTrigger: (t: { getUniqueId: () => string }) => void triggers.splice(triggers.findIndex((x) => x.id === t.getUniqueId()), 1),
      newTrigger: (h: string) => builder(h),
    },
    PropertiesService: {
      getScriptProperties: () => ({ getProperty: (k: string) => properties.get(k) ?? null, setProperty: (k: string, v: string) => void properties.set(k, v) }),
    },
    HtmlService: {
      createHtmlOutputFromFile: (name: string) => {
        html.loaded.push(name);
        const o: any = { setTitle: (t: string) => ((html.title = t), o), addMetaTag: () => o };
        return o;
      },
    },
    Date: class extends Date {
      constructor(...a: any[]) {
        super(...((a.length ? a : [clock.now]) as [any]));
      }
      static now() {
        return clock.now;
      }
    },
  };
  return { globals, sheets, session, lock, cache, triggers, properties, ui, html, clock, logs, sheetTz, spreadsheetId, created };
}

/** Runs Code.gs in a fresh V8 context holding only the mocked globals (no require, no process, no Node APIs). */
export function loadCodeGs(code: string, mock: MockGas): Record<string, any> {
  const ctx = vm.createContext({ ...mock.globals });
  vm.runInContext(code, ctx, { filename: 'Code.gs' });
  return ctx as Record<string, any>;
}
