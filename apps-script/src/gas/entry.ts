// Bundled into Code.gs. The build appends one top-level function per public name (Apps Script finds handlers by name) that forwards
// to the object exported here. Only `mbCall` is meant for the browser; every other name is guarded or harmless (see ownerOnly).
/* eslint-disable @typescript-eslint/no-explicit-any */
import { setZoneBackend } from '../../../src/game/zoned';
import { GameService } from '../core/service';
import { makeClassCode } from '../core/classCode';
import { handleCall, type AppDeps } from '../app';
import { SHEET } from '../sheets/backend';
import { BonusImporter, SheetsBonusBank } from '../sheets/bonusSheet';
import { SheetsDocStore } from '../sheets/sheetsStore';
import { runSelfTest, runSetup, type SetupEnv, type SetupReport } from '../setup';
import { GasBackend, GasCache, GasLocker, gasTriggers, gasZone } from './gasAdapters';

declare const SpreadsheetApp: any;
declare const PropertiesService: any;
declare const Session: any;
declare const Utilities: any;
declare const HtmlService: any;
declare const ScriptApp: any;
declare const Logger: any;

const SHEET_ID_PROP = 'MB_SPREADSHEET_ID';

function openSpreadsheet(createIfMissing = false): any {
  // A script created from a sheet (Extensions > Apps Script) is bound to it and finds it directly. A standalone script (made at
  // script.google.com) has no active spreadsheet: it uses the id saved by setup, and setup creates the spreadsheet on first run.
  let ss: any = null;
  try {
    ss = SpreadsheetApp.getActiveSpreadsheet();
  } catch {
    ss = null;
  }
  if (ss) return ss;
  const id = PropertiesService.getScriptProperties().getProperty(SHEET_ID_PROP);
  if (id) return SpreadsheetApp.openById(id);
  if (!createIfMissing) throw new Error('Math Boss is not set up yet: in the script editor choose mbSetup in the function list and click Run (or use Math Boss > 1. Set up or repair in the spreadsheet).');
  const made = SpreadsheetApp.create('Math Boss class');
  PropertiesService.getScriptProperties().setProperty(SHEET_ID_PROP, made.getId());
  return made;
}

const activeEmail = (): string => {
  try {
    return String(Session.getActiveUser().getEmail() || '');
  } catch {
    return '';
  }
};
const effectiveEmail = (): string => {
  try {
    return String(Session.getEffectiveUser().getEmail() || '');
  } catch {
    return '';
  }
};

function build() {
  setZoneBackend(gasZone);
  const backend = new GasBackend(openSpreadsheet());
  const locker = new GasLocker();
  const store = new SheetsDocStore(backend, locker, new GasCache());
  const log = (m: string) => console.error(m);
  const service = new GameService({
    store,
    clock: async () => Date.now(),
    newSalt: () => Utilities.getUuid().replace(/-/g, ''),
    bonusBank: new SheetsBonusBank(backend, store, log),
  });
  const deps: AppDeps = {
    store,
    service,
    identity: { activeEmail, effectiveEmail },
    directory: store,
    bonusImport: new BonusImporter(backend, locker, () => store.invalidateAll()),
    newCode: () => makeClassCode(Utilities.getUuid()),
    now: () => Date.now(),
    log,
    audit: (who, action, detail) => {
      try {
        backend.appendRows(SHEET.audit, [[new Date().toISOString(), who, action, String(detail).slice(0, 500)]]);
      } catch {
        /* the audit trail must never break a teacher action */
      }
    },
  };
  return { backend, store, service, deps };
}

function setupEnv(createIfMissing = false): SetupEnv & { store: SheetsDocStore } {
  setZoneBackend(gasZone);
  const backend = new GasBackend(openSpreadsheet(createIfMissing));
  const store = new SheetsDocStore(backend, new GasLocker(), new GasCache());
  return {
    store,
    backend,
    runnerEmail: effectiveEmail,
    scriptTimeZone: () => String(Session.getScriptTimeZone()),
    validateTimeZone: gasZone.valid,
    triggers: gasTriggers,
    now: () => Date.now(),
    uuid: () => Utilities.getUuid(),
    invalidateCache: () => store.invalidateAll(),
  };
}

/** Menu-only functions are public by name, so a student could call them with google.script.run. They run only for the owner at the keyboard. */
function ownerOnly(): void {
  const a = activeEmail().toLowerCase();
  const e = effectiveEmail().toLowerCase();
  if (!a || a !== e) throw new Error('This can only be run by the spreadsheet owner from the Math Boss menu.');
}

function say(title: string, lines: string[]): string {
  const text = lines.join('\n');
  try {
    SpreadsheetApp.getUi().alert(title, text, SpreadsheetApp.getUi().ButtonSet.OK);
  } catch {
    /* running from the editor without a spreadsheet window: the log below is the report */
  }
  Logger.log(`${title}\n${text}`);
  return text;
}

const reportLines = (r: SetupReport): string[] => [
  `Class owner: ${r.owner}`,
  `School domain(s): ${r.allowedDomains || '(none set!)'}`,
  `Time zone: ${r.timeZone}`,
  `Created: ${r.created.length ? r.created.join(', ') : 'nothing new'}`,
  `Already in place: ${r.kept.length}`,
  ...r.warnings.map((w) => `WARNING: ${w}`),
  '',
  'Next: Deploy > New deployment > Web app (Execute as: Me; Who has access: Anyone within your school domain).',
];

export const MB = {
  /** The web page. It contains no data; everything is fetched through mbCall after the visitor is identified. */
  doGet(): unknown {
    return HtmlService.createHtmlOutputFromFile('Index')
      .setTitle('Math Boss')
      .addMetaTag('viewport', 'width=device-width, initial-scale=1');
  },

  /** The only function the browser uses. Always returns a JSON string. */
  mbCall(name: string, argsJson: string, guestId?: string): string {
    const { deps } = build();
    return JSON.stringify(handleCall(deps, String(name), typeof argsJson === 'string' ? argsJson : '', typeof guestId === 'string' ? guestId : ''));
  },

  /** Hourly trigger: settles the shared battle so weekly events are saved even when nobody is online. */
  mbTick(): void {
    const { service, store } = build();
    for (const id of store.classIds()) service.tick(id);
  },

  /** Installable edit trigger: a hand edit of a Math Boss sheet drops cached copies so the next request reads the sheet. */
  mbOnEdit(): void {
    const { store } = build();
    store.invalidateAll();
  },

  onOpen(): void {
    try {
      SpreadsheetApp.getUi()
        .createMenu('Math Boss')
        .addItem('1. Set up or repair', 'mbSetup')
        .addItem('2. Check my setup', 'mbCheck')
        .addItem('Speed test', 'mbBenchmark')
        .addToUi();
    } catch {
      /* not opened from a spreadsheet window */
    }
  },

  mbSetup(): string {
    ownerOnly();
    const env = setupEnv(true);
    try {
      const report = runSetup(env);
      try {
        PropertiesService.getScriptProperties().setProperty(SHEET_ID_PROP, env.backend.spreadsheetId());
      } catch {
        /* optional fallback */
      }
      return say('Math Boss is set up', [`Class spreadsheet (open this to see your data): https://docs.google.com/spreadsheets/d/${env.backend.spreadsheetId()}`, ...reportLines(report)]);
    } catch (e) {
      return say('Setup stopped', [e instanceof Error ? e.message : String(e)]);
    }
  },

  mbCheck(): string {
    ownerOnly();
    const env = setupEnv();
    const checks = runSelfTest(env, new GasLocker());
    const list = (checks as any).then ? [] : (checks as any);
    const triggers = ScriptApp.getProjectTriggers().map((t: any) => t.getHandlerFunction());
    const lines = list.map((c: any) => `${c.ok ? 'OK ' : 'FAIL'} ${c.name}: ${c.detail}`);
    lines.push(`${triggers.includes('mbTick') ? 'OK ' : 'FAIL'} hourly trigger`, `${triggers.includes('mbOnEdit') ? 'OK ' : 'FAIL'} edit trigger`);
    return say('Math Boss check', lines);
  },

  mbBenchmark(): string {
    ownerOnly();
    const { store } = build();
    const backend = new GasBackend(openSpreadsheet());
    const name = '_bench';
    backend.createSheet(name);
    const runs = 10;
    const t0 = Date.now();
    try {
      for (let i = 0; i < runs; i++) {
        store.runTransaction(
          async (tx: any) => {
            tx.get('classrooms/main');
            return null;
          },
          { write: true },
        );
        backend.writeRows(name, 1, [['bench', i, new Date().toISOString()]]);
        backend.readRows(name, 1, 1, 3);
      }
    } finally {
      backend.deleteSheet(name);
    }
    const per = Math.round((Date.now() - t0) / runs);
    return say('Speed test', [`A locked read-and-write cycle took about ${per} ms.`, `That is roughly ${Math.max(1, Math.floor(1000 / Math.max(per, 1)))} saved answers per second for the whole class.`]);
  },
};
