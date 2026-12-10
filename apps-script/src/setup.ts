// First-time setup and health checks. Everything here is idempotent: running it again never erases data, never duplicates a
// sheet, a row or a trigger, and refuses (instead of overwriting) when it finds something that looks like another class's data.
import { makeClassCode } from './core/classCode';
import { defaultSettings } from '../../src/game/sample';
import { DEMO_BONUS_BANK } from '../../src/game/questions';
import { upgradeCost } from '../../src/game/upgrades';
import { weekdayIndexZ, zonedParts } from '../../src/game/zoned';
import { HEADERS, SHEET, safeCell, type Cell, type Locker, type SetupBackend } from './sheets/backend';
import { CLASSROOM_ID, SETTING_KEYS, classDocToRow } from './sheets/tables';

export const HANDLERS = { tick: 'mbTick', edit: 'mbOnEdit' } as const;
export const SCHEMA_VERSION = '1';

export interface TriggerInfo {
  id: string;
  handler: string;
  kind: string;
}
export interface TriggerApi {
  list(): TriggerInfo[];
  remove(id: string): void;
  createHourly(handler: string): void;
  createOnEdit(handler: string, spreadsheetId: string): void;
}

export interface SetupEnv {
  backend: SetupBackend;
  /** The account running Setup (the spreadsheet owner on the teacher's own copy). */
  runnerEmail(): string;
  scriptTimeZone(): string;
  validateTimeZone(tz: string): boolean;
  triggers: TriggerApi;
  now(): number;
  uuid(): string;
  /** Called after setup so cached copies of the settings are dropped. */
  invalidateCache(): void;
}

export interface SetupReport {
  ok: boolean;
  created: string[];
  kept: string[];
  warnings: string[];
  timeZone: string;
  owner: string;
  allowedDomains: string;
  triggers: string[];
}

export class SetupError extends Error {}

const CONSUMER = new Set(['gmail.com', 'googlemail.com', 'yahoo.com', 'outlook.com', 'hotmail.com', 'icloud.com']);
const norm = (v: Cell | undefined) => String(v ?? '').trim();

function ensureSheet(env: SetupEnv, name: string, report: SetupReport, opts: { hidden?: boolean; protect?: string } = {}): void {
  const b = env.backend;
  const isNew = !b.hasSheet(name);
  if (isNew) {
    b.createSheet(name);
    report.created.push(`sheet ${name}`);
  } else report.kept.push(`sheet ${name}`);
  const headers = HEADERS[name as keyof typeof HEADERS];
  if (headers) {
    const have = b.getHeader(name, headers.length);
    if (have.every((h) => !h)) b.setHeader(name, headers);
    else if (have.some((h, i) => !h && headers[i]) && have.every((h, i) => !h || h === headers[i])) {
      b.setHeader(name, headers.map((h, i) => have[i] || h)); // an older spreadsheet gains the newer trailing columns (such as "class id")
      report.created.push(`new column(s) on ${name}`);
    } else if (have.some((h, i) => h && h !== headers[i])) report.warnings.push(`The header row of "${name}" was changed. Math Boss reads columns by position, so keep the column order.`);
    b.freezeHeader(name);
    b.plainText(name);
  }
  if (opts.hidden) b.hideSheet(name);
  if (opts.protect) b.protectSheet(name, opts.protect);
}

/** Creates or verifies everything Math Boss needs. Safe to run any number of times. */
export function runSetup(env: SetupEnv): SetupReport {
  const b = env.backend;
  const report: SetupReport = { ok: false, created: [], kept: [], warnings: [], timeZone: '', owner: '', allowedDomains: '', triggers: [] };
  const runner = env.runnerEmail().trim().toLowerCase();
  if (!runner || !runner.includes('@')) throw new SetupError('Setup could not tell which Google account is running it. Sign in and run it again.');

  // --- sheets (the Settings sheet first: it decides whether this is a first run, a re-run, or a copy of a used class)
  ensureSheet(env, SHEET.settings, report);
  const settings = readSettings(b);
  const sheetId = b.spreadsheetId();
  const hasData = ['Roster', 'Players', 'Campaign'].some((n) => b.hasSheet(n) && b.lastRow(n) >= 2);
  const priorOwner = norm(settings.get('ownerEmail')).toLowerCase();
  const priorSheet = norm(settings.get('spreadsheetId'));
  let freshOwner = priorOwner === '';
  if (priorOwner && priorOwner !== runner) {
    if (priorSheet && priorSheet !== sheetId && !hasData) freshOwner = true; // a copy of a configured but empty template
    else if (priorSheet && priorSheet !== sheetId) {
      throw new SetupError('This spreadsheet looks like a copy of a class that already has students and progress. Math Boss will not touch it. Start from a clean copy of the master template.');
    } else throw new SetupError(`Setup can only be run by the spreadsheet owner (${priorOwner}). You are signed in as ${runner}.`);
  } else if (priorOwner === runner && priorSheet && priorSheet !== sheetId && hasData) {
    throw new SetupError('This spreadsheet looks like a copy of a class that already has students and progress. Math Boss will not touch it. Start from a clean copy of the master template.');
  }

  ensureSheet(env, SHEET.classes, report, { protect: 'Math Boss classes. Edit through the Math Boss page when possible.' });
  for (const n of [SHEET.teachers, SHEET.roster]) ensureSheet(env, n, report, { protect: `Math Boss ${n}: edit through the Math Boss page when possible` });
  ensureSheet(env, SHEET.players, report, { protect: 'Math Boss game data. Do not edit.' });
  ensureSheet(env, SHEET.campaign, report, { protect: 'Math Boss game data. Do not edit.' });
  ensureSheet(env, SHEET.secrets, report, { hidden: true, protect: 'Math Boss private data.' });
  ensureSheet(env, SHEET.bonus, report, { hidden: true, protect: 'Math Boss Bonus Questions. Students must never see this sheet.' });
  ensureSheet(env, SHEET.audit, report, {});
  if (b.hasSheet('Sheet1') && b.lastRow('Sheet1') === 0) b.deleteSheet('Sheet1'); // the empty default tab of a brand-new spreadsheet

  // --- time zone: the classroom zone decides week and day boundaries, so it must be a real zone
  let tz = norm(settings.get('timeZone'));
  if (!tz) tz = env.scriptTimeZone();
  if (!env.validateTimeZone(tz)) {
    throw new SetupError(`The time zone "${tz}" in the Settings sheet is not recognized. Use a name like America/Chicago or America/New_York, then run Setup again.`);
  }
  report.timeZone = tz;
  if (b.getTimeZone() !== tz) {
    b.setTimeZone(tz);
    report.created.push(`spreadsheet time zone set to ${tz}`);
  }
  const scriptTz = env.scriptTimeZone();
  if (scriptTz !== tz) report.warnings.push(`The script's own time zone is ${scriptTz}. Math Boss uses ${tz} for the class, but you can also set it under Project Settings so the Apps Script editor matches.`);

  // --- default settings rows (only the missing ones; existing values are never overwritten)
  const domain = runner.slice(runner.indexOf('@') + 1);
  const defaults: Record<(typeof SETTING_KEYS)[number], string> = {
    className: 'My Math Boss class',
    gradeLevel: 'Mixed',
    timeZone: tz,
    ownerEmail: runner,
    allowedDomains: CONSUMER.has(domain) ? '' : domain,
    classStatus: 'active',
    gameSettings: JSON.stringify(defaultSettings()),
    spreadsheetId: sheetId,
    schemaVersion: SCHEMA_VERSION,
    setupAt: new Date(env.now()).toISOString(),
    openTesting: 'FALSE',
    teacherCode: env.uuid().replace(/-/g, '').slice(0, 16),
    classCode: makeClassCode(env.uuid()),
  };
  const forced: Partial<Record<string, string>> = freshOwner ? { ownerEmail: runner, spreadsheetId: sheetId, setupAt: defaults.setupAt } : {};
  upsertSettings(b, settings, defaults, forced, report);
  const after = readSettings(b);
  seedFirstClass(b, after, tz, report);
  report.owner = norm(after.get('ownerEmail'));
  report.allowedDomains = norm(after.get('allowedDomains'));
  if (!report.allowedDomains) {
    report.warnings.push(
      CONSUMER.has(domain)
        ? `You are signed in with a personal account (${domain}). Google only shares a visitor's email with the web app inside a Google Workspace school domain, so students cannot sign in. Use your school Google account to own this spreadsheet.`
        : 'No school domain is set (Settings > allowedDomains), so every student is refused until you set it.',
    );
  }

  if (norm(after.get('openTesting')).toUpperCase() === 'TRUE') {
    report.warnings.push('OPEN TESTING is ON (Settings > openTesting). Anyone with the link can join, and visitors Google does not identify are accepted without proof of who they are. Use it only for testing with fake data, and set it back to FALSE before real students use Math Boss. To open the teacher page from a browser Google does not identify, use the code in Settings > teacherCode.');
  }

  // --- teachers: the owner is always a teacher
  const t = b.lastRow(SHEET.teachers) >= 2 ? b.readRows(SHEET.teachers, 2, b.lastRow(SHEET.teachers) - 1, 3) : [];
  const mine = t.find((r) => norm(r[0]).toLowerCase() === runner);
  if (!mine) {
    b.appendRows(SHEET.teachers, [[runner, '', 'active']]);
    report.created.push(`teacher ${runner}`);
  } else if (norm(mine[2]).toLowerCase() !== 'active') report.warnings.push(`${runner} is on the Teachers sheet but not marked active, so you cannot open the teacher page.`);

  // --- private secrets and the sample Bonus Questions (public samples: replace them before real use)
  if (b.lastRow(SHEET.secrets) < 2) {
    b.appendRows(SHEET.secrets, [['questionSalt', env.uuid().replace(/-/g, '')]]);
    report.created.push('question secret');
  }
  if (b.lastRow(SHEET.bonus) < 2) {
    const letters = ['A', 'B', 'C', 'D'];
    b.appendRows(
      SHEET.bonus,
      DEMO_BONUS_BANK.map((q): Cell[] => [`sample-${q.id}`, safeCell(q.prompt), ...q.choices.map(safeCell), letters[q.correct], safeCell(q.explanation)]),
    );
    report.created.push('sample Bonus Questions');
    report.warnings.push('The BonusBank sheet holds SAMPLE questions that are public on the internet. Replace them with your own before students use Bonus Questions.');
  }

  // --- triggers: one of each, never duplicates
  report.triggers = ensureTriggers(env, sheetId, report);
  env.invalidateCache();
  report.ok = true;
  return report;
}

/** The first class lives on the Classes sheet like every other. A spreadsheet from before classes existed is moved over here, once. */
function seedFirstClass(b: SetupBackend, settings: Map<string, Cell>, tz: string, report: SetupReport): void {
  const last = b.lastRow(SHEET.classes);
  const ids = last >= 2 ? b.readRows(SHEET.classes, 2, last - 1, 1).map((r) => norm(r[0]).toLowerCase()) : [];
  if (ids.includes(CLASSROOM_ID)) return;
  let game: unknown = defaultSettings();
  try {
    game = JSON.parse(norm(settings.get('gameSettings')) || '{}');
  } catch {
    game = defaultSettings();
  }
  b.appendRows(SHEET.classes, [
    classDocToRow(CLASSROOM_ID, {
      name: norm(settings.get('className')) || 'My Math Boss class',
      gradeLevel: norm(settings.get('gradeLevel')) || 'Mixed',
      classCode: norm(settings.get('classCode')),
      status: norm(settings.get('classStatus')) === 'archived' ? 'archived' : 'active',
      timezone: tz,
      settings: game as Record<string, unknown>,
    }),
  ]);
  report.created.push('first class');
}

function readSettings(b: SetupBackend): Map<string, Cell> {
  const last = b.lastRow(SHEET.settings);
  const m = new Map<string, Cell>();
  for (const r of last >= 2 ? b.readRows(SHEET.settings, 2, last - 1, 2) : []) if (norm(r[0])) m.set(norm(r[0]), r[1]);
  return m;
}

function upsertSettings(b: SetupBackend, have: Map<string, Cell>, defaults: Record<string, string>, forced: Partial<Record<string, string>>, report: SetupReport): void {
  const last = b.lastRow(SHEET.settings);
  const rows = last >= 2 ? b.readRows(SHEET.settings, 2, last - 1, 2) : [];
  const add: Cell[][] = [];
  for (const k of SETTING_KEYS) {
    const at = rows.findIndex((r) => norm(r[0]) === k);
    const force = forced[k];
    if (at >= 0) {
      if (force !== undefined) b.writeRows(SHEET.settings, at + 2, [[k, safeCell(force)]]);
      else if (norm(rows[at][1]) === '' && k !== 'allowedDomains') b.writeRows(SHEET.settings, at + 2, [[k, safeCell(defaults[k])]]);
    } else {
      add.push([k, safeCell(force ?? defaults[k])]);
    }
  }
  if (add.length) {
    b.appendRows(SHEET.settings, add);
    report.created.push(`${add.length} setting(s)`);
  }
  void have;
}

function ensureTriggers(env: SetupEnv, sheetId: string, report: SetupReport): string[] {
  const out: string[] = [];
  const all = env.triggers.list();
  for (const [handler, create] of [
    [HANDLERS.tick, () => env.triggers.createHourly(HANDLERS.tick)],
    [HANDLERS.edit, () => env.triggers.createOnEdit(HANDLERS.edit, sheetId)],
  ] as [string, () => void][]) {
    const same = all.filter((t) => t.handler === handler);
    for (const extra of same.slice(1)) env.triggers.remove(extra.id); // duplicates from an earlier partial run
    if (same.length === 0) {
      create();
      report.created.push(`trigger ${handler}`);
    } else report.kept.push(`trigger ${handler}`);
    out.push(handler);
  }
  return out;
}

// ---------------------------------------------------------------------------------------------------- health checks
export interface Check {
  name: string;
  ok: boolean;
  detail: string;
}

/** Verifies the platform assumptions the game relies on, inside the real Apps Script runtime. Cheap and read-mostly. */
export async function runSelfTest(env: SetupEnv, locker: Locker): Promise<Check[]> {
  const checks: Check[] = [];
  const add = (name: string, ok: boolean, detail: string) => checks.push({ name, ok, detail });
  const guard = (name: string, fn: () => string) => {
    try {
      add(name, true, fn());
    } catch (e) {
      add(name, false, e instanceof Error ? e.message : String(e));
    }
  };
  guard('Exact upgrade prices', () => {
    const c = upgradeCost('damage', 10);
    if (c !== 41) throw new Error(`expected 41, got ${c}`);
    return 'upgrade price math is exact';
  });
  guard('Time zone math', () => {
    // 2026-01-05 15:00 UTC is Monday 9:00 AM in Chicago.
    const t = Date.UTC(2026, 0, 5, 15, 0, 0);
    const p = zonedParts(t, 'America/Chicago');
    if (p.hour !== 9 || weekdayIndexZ(t, 'America/Chicago') !== 0) throw new Error(`got hour ${p.hour}`);
    return 'week and day boundaries are computed correctly';
  });
  guard('Class time zone', () => {
    const last = env.backend.lastRow(SHEET.settings);
    const rows = last >= 2 ? env.backend.readRows(SHEET.settings, 2, last - 1, 2) : [];
    const tz = norm(rows.find((r) => norm(r[0]) === 'timeZone')?.[1]);
    if (!tz || !env.validateTimeZone(tz)) throw new Error(`"${tz}" is not a valid time zone`);
    return tz;
  });
  guard('Scratch sheet read/write', () => {
    const name = '_selftest';
    env.backend.createSheet(name);
    try {
      env.backend.appendRows(name, [['a', 1, true]]);
      const back = env.backend.readRows(name, 1, 1, 3)[0];
      if (back[0] !== 'a' || back[1] !== 1) throw new Error('read back a different value');
    } finally {
      env.backend.deleteSheet(name);
    }
    return 'sheets can be written and read';
  });
  await acquireCheck(locker, add);
  return checks;
}

async function acquireCheck(locker: Locker, add: (n: string, ok: boolean, d: string) => void): Promise<void> {
  try {
    const release = await locker.acquire(5000);
    release();
    add('Script lock', true, 'acquired and released');
  } catch (e) {
    add('Script lock', false, e instanceof Error ? e.message : String(e));
  }
}
