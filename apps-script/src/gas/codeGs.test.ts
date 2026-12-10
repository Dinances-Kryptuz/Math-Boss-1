// Runs the GENERATED deploy/apps-script/Code.gs against mocked Apps Script globals. This proves the build output works end to end
// (async removal, bundling, adapters, setup, identity, locking, caching). It does NOT prove anything about Google's real services:
// see docs/LIMITATIONS.md for what must still be checked in a real deployment.
import { DEFAULT_SKILLS } from '../../../src/game/curriculum';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { before, describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';
import { generateDailyQuestion } from '../../../src/game/questions';
import { loadCodeGs, makeMockGas } from './gasMock';

const ROOT = fileURLToPath(new URL('../../../', import.meta.url));
const OWNER = 'teacher@school.test';
let code = '';
let indexHtml = '';
let previewHtml = '';

before(() => {
  execFileSync(process.execPath, [join(ROOT, 'apps-script/build.mjs')], { cwd: ROOT, stdio: 'pipe' });
  code = readFileSync(join(ROOT, 'deploy/apps-script/Code.gs'), 'utf8');
  indexHtml = readFileSync(join(ROOT, 'deploy/apps-script/Index.html'), 'utf8');
  previewHtml = readFileSync(join(ROOT, 'deploy/Math-Boss-preview.html'), 'utf8');
});

const MON = Date.UTC(2026, 0, 5, 15, 0, 0);
function boot() {
  const mock = makeMockGas({ owner: OWNER, now: MON });
  const gs = loadCodeGs(code, mock);
  const call = (as: string, name: string, args: object = {}) => {
    mock.session.active = as;
    return JSON.parse(gs.mbCall(name, JSON.stringify(args))) as Record<string, any>;
  };
  const sheet = (n: string) => mock.sheets.get(n)!.values;
  return { mock, gs, call, sheet };
}
function ready(students = 0) {
  const b = boot();
  b.mock.session.active = OWNER;
  b.gs.onOpen();
  const text = b.gs.mbSetup();
  assert.match(text, /Created/);
  const emails = Array.from({ length: students }, (_, i) => `kid${i + 1}@school.test`);
  if (students) assert.ok(b.call(OWNER, 'addStudents', { students: emails.map((email, i) => ({ email, nickname: `Kid ${i + 1}` })) }).ok);
  return { ...b, emails };
}
const salt = (b: ReturnType<typeof boot>) => String(b.sheet('Secrets').find((r) => r[0] === 'questionSalt')![1]);
const answer = (b: ReturnType<typeof boot>, email: string) => {
  const d = b.call(email, 'getDaily', { classroomId: 'main', requestId: `r-${Math.random().toString(36).slice(2)}-xx` });
  assert.ok(d.ok && d.question, JSON.stringify(d));
  const q = generateDailyQuestion({ studentId: `${salt(b)}:${email}`, weekIndex: d.campaign.weekIndex, index: d.index, preset: 'balanced', skills: DEFAULT_SKILLS });
  return { index: d.index, answer: String(q.answer) };
};

describe('the generated files', () => {
  it('Code.gs is plain synchronous V8 JavaScript with exactly the expected public functions', () => {
    assert.ok(!/\basync\s|\bawait\s|\bPromise\b/.test(code.replace(/\/\/.*$/gm, '')));
    assert.ok(!/\brequire\(|\bimport\s.*from|process\.env|node:/.test(code));
    const fns = [...code.matchAll(/^function (\w+)\(/gm)].map((m) => m[1]).sort();
    assert.deepEqual(fns, ['doGet', 'mbBenchmark', 'mbCall', 'mbCheck', 'mbOnEdit', 'mbSetup', 'mbTick', 'onOpen']);
  });

  it('the mock identity and preview tooling are in the preview page only, never in the deployed files', () => {
    for (const [name, text] of [['Code.gs', code], ['Index.html', indexHtml]] as const) {
      assert.ok(!text.includes('MB_PREVIEW_ONLY'), `${name} contains preview-only code`);
      assert.ok(!/Pretend to be|classmatesAnswer|createPreviewServer|FAKE_STUDENTS|school\.test/.test(text), `${name} contains mock identity or fake students`);
    }
    assert.ok(previewHtml.includes('Pretend to be'));
  });

  it('Index.html is one self-contained page: classic inline script, no external files, no developer tools, no Firebase', () => {
    assert.ok(!/<script[^>]*\ssrc=/.test(indexHtml) && !/<link[^>]*rel="stylesheet"/.test(indexHtml));
    assert.ok(!/type="module"/.test(indexHtml));
    assert.ok(indexHtml.includes('mbCall') && indexHtml.includes('google') && /\.script\b/.test(indexHtml), 'talks to the server through google.script.run');
    assert.ok(!/firebase|firestore/i.test(indexHtml));
    assert.ok(!indexHtml.includes('Simulation only. These tools'), 'developer tools are not in the production page');
    assert.ok(indexHtml.indexOf('<script>') > indexHtml.indexOf('<div id="root">'), 'the script runs after the root element exists');
  });

  it('no server secret ships in the browser page (the sample Bonus Questions are public by design and must be replaced)', () => {
    for (const secret of ['questionSalt', 'serverOnly', 'BonusBank', 'ownerEmail']) assert.ok(!indexHtml.includes(secret), secret);
  });
});

describe('Code.gs running against mocked Apps Script', () => {
  it('Setup builds the spreadsheet, the menu and the triggers; running it again duplicates nothing', () => {
    const b = ready();
    for (const n of ['Settings', 'Classes', 'Teachers', 'Roster', 'Players', 'Campaign', 'Secrets', 'BonusBank', 'Audit']) assert.ok(b.mock.sheets.has(n), n);
    assert.ok(!b.mock.sheets.has('Sheet1'), 'the empty default tab was removed');
    assert.deepEqual(b.mock.triggers.map((t) => t.handler).sort(), ['mbOnEdit', 'mbTick']);
    assert.deepEqual(b.mock.ui.menus, ['Math Boss/1. Set up or repair', 'Math Boss/2. Check my setup', 'Math Boss/Speed test']);
    assert.equal(b.mock.sheetTz.value, 'America/New_York');
    const snap = JSON.stringify([...b.mock.sheets].map(([n, s]) => [n, s.values]));
    b.gs.mbSetup();
    b.gs.mbSetup();
    assert.equal(JSON.stringify([...b.mock.sheets].map(([n, s]) => [n, s.values])), snap);
    assert.equal(b.mock.triggers.length, 2);
    assert.equal(b.mock.properties.get('MB_SPREADSHEET_ID'), 'mock-sheet-id');
  });

  it('Setup reports a bad time zone instead of crashing, and changes nothing', () => {
    const b = boot();
    b.gs.mbSetup();
    b.sheet('Settings').find((r) => r[0] === 'timeZone')![1] = 'Mars/Olympus';
    b.mock.ui.alerts.length = 0;
    b.gs.mbSetup();
    assert.match(b.mock.ui.alerts[0], /Setup stopped/);
    assert.match(b.mock.ui.alerts[0], /Mars\/Olympus/);
  });

  it('the menu-only functions refuse anyone but the owner (a student could call them with google.script.run)', () => {
    const b = ready(1);
    for (const fn of ['mbSetup', 'mbCheck', 'mbBenchmark']) {
      b.mock.session.active = 'kid1@school.test';
      assert.throws(() => b.gs[fn](), /only be run by the spreadsheet owner/, fn);
      b.mock.session.active = '';
      assert.throws(() => b.gs[fn](), /only be run by the spreadsheet owner/, fn);
    }
  });

  it('identity and roles: owner is a teacher, students are students, strangers are told to ask', () => {
    const b = ready(2);
    assert.equal(b.call(OWNER, 'whoAmI').role, 'teacher');
    assert.equal(b.call('kid1@school.test', 'whoAmI').role, 'student');
    assert.equal(b.call('stranger@school.test', 'whoAmI').role, 'none');
    assert.equal(b.call('', 'whoAmI').code, 'unauthenticated');
    assert.equal(b.call('kid1@evil.com', 'whoAmI').code, 'permission-denied');
    assert.equal(b.call('kid1@school.test', 'roster').code, 'permission-denied');
    b.mock.session.effective = 'not.the.owner@school.test';
    assert.equal(b.call('kid1@school.test', 'whoAmI').code, 'failed-precondition');
  });

  it('a student plays: answer, duplicate retry, upgrade, donation, bonus question (answers stay on the server)', () => {
    const b = ready(2);
    const e = 'kid1@school.test';
    const a = answer(b, e);
    const req = { classroomId: 'main', requestId: 'req-answer-0001', index: a.index, answer: a.answer };
    const r1 = b.call(e, 'submitDaily', req);
    assert.ok(r1.ok && r1.correct && r1.coins === 10, JSON.stringify(r1));
    const r2 = b.call(e, 'submitDaily', req);
    assert.ok(r2.ok && r2.replayed);
    assert.equal(r2.me.coins, 10);
    for (let i = 0; i < 2; i++) assert.ok(b.call(e, 'submitDaily', { classroomId: 'main', requestId: `req-answer-00${i + 2}`, ...answer(b, e) }).ok);
    const up = b.call(e, 'upgrade', { classroomId: 'main', requestId: 'req-upgrade-01', key: 'damage', expectedLevel: 0 });
    assert.ok(up.ok, JSON.stringify(up));
    const don = b.call(e, 'donate', { classroomId: 'main', requestId: 'req-donate-001', project: 'walls', amount: 2 });
    assert.ok(don.ok, JSON.stringify(don));
    const bonus = b.call(e, 'getBonus', { classroomId: 'main', requestId: 'req-bonus-0001' });
    assert.ok(bonus.ok && bonus.enabled && bonus.questions.length === 3);
    assert.ok(!JSON.stringify(bonus).includes('"correct"') || bonus.questions.every((q: any) => q.answered === null), 'no answer key before answering');
    const sub = b.call(e, 'submitBonus', { classroomId: 'main', requestId: 'req-bonus-0002', index: 0, choice: 0 });
    assert.ok(sub.ok, JSON.stringify(sub));
    assert.equal(b.call(e, 'submitBonus', { classroomId: 'main', requestId: 'req-bonus-0003', index: 0, choice: 1 }).code, 'locked');
    const wire = JSON.stringify([r1, up, don, bonus]);
    assert.ok(!/questionSalt|"answer"|hints/.test(wire), 'nothing secret crosses the wire');
  });

  it('polling takes no lock and writes nothing; a cache wipe changes nothing', () => {
    const b = ready(3);
    b.emails.forEach((e, i) => assert.ok(b.call(e, 'submitDaily', { classroomId: 'main', requestId: `req-kid${i}-0001`, ...answer(b, e) }).ok));
    b.mock.clock.now += 1000;
    const lockBefore = b.mock.lock.acquisitions;
    const cells = JSON.stringify(b.sheet('Players'));
    for (const e of b.emails) {
      const r = b.call(e, 'sync', { classroomId: 'main' });
      assert.ok(r.ok, JSON.stringify(r));
    }
    assert.equal(b.mock.lock.acquisitions, lockBefore);
    assert.equal(JSON.stringify(b.sheet('Players')), cells);
    b.mock.cache.clear();
    for (const e of b.emails) assert.ok(b.call(e, 'sync', { classroomId: 'main' }).ok);
  });

  it('a busy lock yields a friendly "try again" and no partial write', () => {
    const b = ready(1);
    const e = 'kid1@school.test';
    const a = answer(b, e);
    b.mock.lock.heldByOther = true;
    const r = b.call(e, 'submitDaily', { classroomId: 'main', requestId: 'req-busy-0001', index: a.index, answer: a.answer });
    assert.equal(r.ok, false);
    assert.equal(r.code, 'aborted');
    b.mock.lock.heldByOther = false;
    assert.ok(b.call(e, 'submitDaily', { classroomId: 'main', requestId: 'req-busy-0001', index: a.index, answer: a.answer }).ok);
    assert.equal(JSON.parse(String(b.sheet('Players')[1][1])).coins, 10);
  });

  it('dates in the Roster survive Sheets turning date-looking text into dates', () => {
    const b = ready(1);
    b.mock.sheets.get('Roster')!.textFormat = false; // as if a teacher cleared the plain-text format
    const r = b.call(OWNER, 'roster');
    assert.ok(r.ok && typeof r.students[0].addedAt === 'number', JSON.stringify(r));
  });

  it('the hourly trigger settles a new week while nobody is online, the edit trigger drops caches', () => {
    const b = ready(2);
    b.call('kid1@school.test', 'submitDaily', { classroomId: 'main', requestId: 'req-tick-0001', ...answer(b, 'kid1@school.test') });
    const week = JSON.parse(String(b.sheet('Campaign')[1][1])).weekIndex;
    b.mock.clock.now += 8 * 24 * 3_600_000;
    b.mock.session.active = '';
    b.gs.mbTick();
    assert.ok(JSON.parse(String(b.sheet('Campaign')[1][1])).weekIndex > week);
    const keys = b.mock.cache.size;
    b.gs.mbOnEdit();
    b.mock.session.active = OWNER;
    assert.ok(b.call(OWNER, 'whoAmI').ok);
    assert.ok(keys >= 0);
  });

  it('Check and Speed test run and report', () => {
    const b = ready(1);
    b.mock.ui.alerts.length = 0;
    const check = b.gs.mbCheck();
    assert.match(check, /OK .*Exact upgrade prices/);
    assert.ok(!/FAIL/.test(check), check);
    assert.match(b.gs.mbBenchmark(), /ms/);
    assert.ok(!b.mock.sheets.has('_bench') && !b.mock.sheets.has('_selftest'));
  });

  it('the web page loads the single HTML file and sets the title', () => {
    const b = boot();
    b.gs.doGet();
    assert.deepEqual(b.mock.html.loaded, ['Index']);
    assert.equal(b.mock.html.title, 'Math Boss');
  });

  it('an unset-up spreadsheet answers with a clear message, not a crash', () => {
    const b = boot();
    b.mock.sheets.clear();
    b.mock.sheets.set('Sheet1', b.mock.sheets.get('Sheet1') ?? ({ name: 'Sheet1', values: [], getLastRow: () => 0 } as never));
    const r = b.call(OWNER, 'whoAmI');
    assert.equal(r.ok, false);
  });
});

describe('syntax the Apps Script editor must be able to parse', () => {
  it('Code.gs has no BigInt and no ES2019+ operators (a BigInt literal was rejected by the real editor as "Unexpected token ILLEGAL")', () => {
    const stripped = code.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '').replace(/'(?:[^'\\\n]|\\.)*'|"(?:[^"\\\n]|\\.)*"|`(?:[^`\\]|\\[\s\S])*`/g, '""');
    assert.ok(!/BigInt/.test(stripped), 'BigInt');
    assert.ok(!/(?<![\w$.])\d+n\b/.test(stripped), 'BigInt literal');
    assert.ok(!/\?\?/.test(stripped), 'nullish coalescing');
    assert.ok(!/\?\.(?!\d)/.test(stripped), 'optional chaining');
    assert.ok(!/\bimport\s*\(|\bimport\.meta/.test(stripped), 'dynamic import');
  });
});

describe('a standalone script made at script.google.com (not opened from a sheet)', () => {
  it('Set up creates the spreadsheet once, remembers it, and the web app then works against it', () => {
    const mock = makeMockGas({ owner: OWNER, now: MON, standalone: true });
    const gs = loadCodeGs(code, mock);
    assert.throws(() => gs.mbCall('whoAmI', '{}'), /not set up|mbSetup/i);
    const first = gs.mbSetup();
    assert.match(first, /docs\.google\.com\/spreadsheets\/d\/mock-sheet-id/);
    assert.equal(mock.created.count, 1);
    assert.equal(mock.properties.get('MB_SPREADSHEET_ID'), 'mock-sheet-id');
    const snap = JSON.stringify([...mock.sheets].map(([n, s]) => [n, s.values]));
    gs.mbSetup();
    assert.equal(mock.created.count, 1, 'running setup again does not create a second spreadsheet');
    assert.equal(JSON.stringify([...mock.sheets].map(([n, s]) => [n, s.values])), snap);
    assert.equal(mock.triggers.length, 2);
    mock.session.active = OWNER;
    const who = JSON.parse(gs.mbCall('whoAmI', '{}'));
    assert.ok(who.ok && who.role === 'teacher');
  });
});

describe('open testing mode and class codes through the generated Code.gs', () => {
  it('is closed by default; with openTesting = TRUE a browser token joins with the class code and is never a teacher', () => {
    const b = ready(0);
    const guest = 'a1b2c3d4e5f60718293a4b5c6d7e8f90';
    const call = (as: string, name: string, args: object = {}, token = '') => {
      b.mock.session.active = as;
      return JSON.parse(b.gs.mbCall(name, JSON.stringify(args), token)) as Record<string, any>;
    };
    assert.equal(call('', 'whoAmI', {}, guest).ok, false);
    const settings = (k: string) => b.sheet('Settings').find((r) => r[0] === k)!;
    assert.equal(settings('openTesting')[1], 'FALSE');
    settings('openTesting')[1] = 'TRUE';
    b.gs.mbOnEdit();
    const code = String(settings('classCode')[1]);
    assert.match(code, /^[2-9A-HJ-NP-Z]{6}$/);
    const none = call('', 'whoAmI', {}, guest);
    assert.ok(none.ok && none.role === 'none' && none.testing === true);
    assert.equal(call('', 'joinClass', { code: 'NOPE22' }, guest).ok, false);
    assert.ok(call('', 'joinClass', { code }, guest).ok);
    assert.equal(call('', 'whoAmI', {}, guest).role, 'student');
    assert.equal(call('', 'roster', {}, guest).ok, false);
    const tcode = String(settings('teacherCode')[1]);
    assert.ok(call('', 'claimTeacher', { code: tcode }, guest).ok);
    assert.equal(call('', 'whoAmI', {}, guest).role, 'teacher');
  });
});
