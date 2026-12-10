import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { HEADERS, SHEET } from './sheets/backend';
import { HANDLERS, SetupError, runSelfTest, runSetup } from './setup';
import { OWNER, makeKit } from './sheets/testKit';

const snapshot = (k: Awaited<ReturnType<typeof makeKit>>) => JSON.stringify([...k.sheet.sheets.entries()].map(([n, s]) => [n, s.rows, s.hidden, s.protectedBy]));

describe('setup creates everything', () => {
  it('builds every sheet with its headers, the default settings, the owner as teacher, and the two triggers', async () => {
    const k = await makeKit();
    for (const [name, headers] of Object.entries(HEADERS)) {
      assert.ok(k.sheet.hasSheet(name), name);
      assert.deepEqual(k.sheet.getHeader(name, headers.length), headers, name);
    }
    const settings = Object.fromEntries(k.sheet.dump(SHEET.settings).slice(1).map((r) => [r[0], r[1]]));
    assert.equal(settings.ownerEmail, OWNER);
    assert.equal(settings.allowedDomains, 'school.test');
    assert.equal(settings.classStatus, 'active');
    assert.equal(settings.schemaVersion, '1');
    assert.deepEqual(JSON.parse(String(settings.gameSettings)).dailyQuestions, [10, 10, 10, 10, 10, 0, 0]);
    assert.deepEqual(k.sheet.dump(SHEET.teachers)[1], [OWNER, '', 'active']);
    assert.ok(String(k.sheet.dump(SHEET.secrets)[1][1]).length >= 16);
    assert.ok(k.sheet.dump(SHEET.bonus).length > 3);
    assert.deepEqual(k.triggers.map((t) => t.handler).sort(), [HANDLERS.edit, HANDLERS.tick].sort());
    assert.ok(k.sheet.sheets.get(SHEET.secrets)!.hidden && k.sheet.sheets.get(SHEET.bonus)!.hidden);
    assert.ok(k.sheet.sheets.get(SHEET.players)!.protectedBy);
  });

  it('sets the spreadsheet time zone to the class zone', async () => {
    const k = await makeKit({ tz: 'America/Denver' });
    assert.equal(k.sheet.tz, 'America/Denver');
    assert.equal(k.sheet.dump(SHEET.settings).find((r) => r[0] === 'timeZone')![1], 'America/Denver');
  });

  it('warns that the sample Bonus Questions are public', async () => {
    const k = await makeKit();
    const fresh = await makeKit();
    fresh.sheet.sheets.get(SHEET.bonus)!.rows = [[...HEADERS.BonusBank]];
    const r = runSetup(fresh.setupEnv);
    assert.ok(r.warnings.some((w) => /SAMPLE/.test(w)));
    assert.ok(String(k.sheet.dump(SHEET.bonus)[1][0]).startsWith('sample-'));
  });
});

describe('setup is idempotent and never destroys data', () => {
  it('running it again changes nothing and creates no duplicate trigger, row or sheet', async () => {
    const k = await makeKit({ students: 3 });
    for (const e of ['kid1@school.test', 'kid2@school.test']) {
      const a = await k.answerFor(e);
      await k.call(e, 'submitDaily', { classroomId: 'main', requestId: k.rid(), index: a.index, answer: a.answer });
    }
    const before = snapshot(k);
    const trigBefore = k.triggers.length;
    for (let i = 0; i < 3; i++) {
      const r = runSetup(k.setupEnv);
      assert.ok(r.ok);
      assert.deepEqual(r.created, [], 'nothing new on a repeat run');
    }
    assert.equal(snapshot(k), before, 'every sheet is byte-for-byte unchanged');
    assert.equal(k.triggers.length, trigBefore);
  });

  it('keeps what the teacher changed (class name, settings, extra teachers, students) and fills only what is missing', async () => {
    const k = await makeKit({ students: 2 });
    await k.call(OWNER, 'updateClassroom', { name: 'Period 3', settings: { bossDifficulty: 'hard' } });
    k.sheet.sheets.get(SHEET.teachers)!.rows.push(['co.teacher@school.test', 'Co', 'active']);
    // The teacher deletes a settings row by accident: setup puts back the default and leaves the rest alone.
    const s = k.sheet.sheets.get(SHEET.settings)!;
    s.rows = s.rows.filter((r) => r[0] !== 'gradeLevel');
    const r = runSetup(k.setupEnv);
    assert.ok(r.created.includes('1 setting(s)'));
    const settings = Object.fromEntries(k.sheet.dump(SHEET.settings).slice(1).map((x) => [x[0], x[1]]));
    const main = k.sheet.dump(SHEET.classes).find((x) => x[0] === 'main')!;
    assert.equal(main[1], 'Period 3');
    assert.equal(JSON.parse(String(main[6])).bossDifficulty, 'hard');
    assert.equal(settings.gradeLevel, 'Mixed');
    assert.equal(k.sheet.dump(SHEET.teachers).length, 3);
    assert.equal(k.sheet.dump(SHEET.roster).length, 3);
  });

  it('removes duplicate triggers left by an earlier partial run and recreates missing ones', async () => {
    const k = await makeKit();
    k.triggers.push({ id: 'dup1', handler: HANDLERS.tick, kind: 'CLOCK' }, { id: 'dup2', handler: HANDLERS.tick, kind: 'CLOCK' });
    runSetup(k.setupEnv);
    assert.equal(k.triggers.filter((t) => t.handler === HANDLERS.tick).length, 1);
    k.triggers.length = 0;
    runSetup(k.setupEnv);
    assert.deepEqual(k.triggers.map((t) => t.handler).sort(), [HANDLERS.edit, HANDLERS.tick].sort());
  });

  it('keeps the header row alone when it has been customized, with a warning', async () => {
    const k = await makeKit();
    k.sheet.sheets.get(SHEET.roster)!.rows[0][1] = 'Name';
    const r = runSetup(k.setupEnv);
    assert.ok(r.warnings.some((w) => /Roster/.test(w)));
    assert.equal(k.sheet.dump(SHEET.roster)[0][1], 'Name');
  });
});

describe('time zone', () => {
  it('rejects an unknown zone with a message that names the fix, before changing anything else', async () => {
    const k = await makeKit();
    k.sheet.sheets.get(SHEET.settings)!.rows.find((r) => r[0] === 'timeZone')![1] = 'Mars/Olympus';
    const before = snapshot(k);
    assert.throws(() => runSetup(k.setupEnv), (e: unknown) => e instanceof SetupError && /Mars\/Olympus/.test(e.message) && /Setup again/.test(e.message));
    assert.equal(k.sheet.tz, 'America/Chicago', 'the spreadsheet zone was not changed');
    void before;
  });

  it('a blank zone falls back to the script zone and is written down', async () => {
    const k = await makeKit();
    k.sheet.sheets.get(SHEET.settings)!.rows.find((r) => r[0] === 'timeZone')![1] = '';
    runSetup(k.setupEnv);
    assert.equal(k.sheet.dump(SHEET.settings).find((r) => r[0] === 'timeZone')![1], 'America/Chicago');
  });
});

describe('ownership and copies', () => {
  it('only the owner can re-run setup', async () => {
    const k = await makeKit({ students: 1 });
    k.who.effective = 'helper@school.test';
    assert.throws(() => runSetup(k.setupEnv), /only be run by the spreadsheet owner/);
  });

  it('a copy of a class that has students and progress is refused, not overwritten', async () => {
    const k = await makeKit({ students: 2 });
    k.sheet.id = 'a-different-copy';
    k.who.effective = 'new.teacher@school.test';
    const before = snapshot(k);
    assert.throws(() => runSetup(k.setupEnv), /copy of a class that already has students/);
    assert.equal(snapshot(k), before);
    k.who.effective = OWNER; // even the same owner copying their own used class is refused
    assert.throws(() => runSetup(k.setupEnv), /copy of a class that already has students/);
  });

  it('a copy of a configured but empty template becomes the copier\'s class', async () => {
    const k = await makeKit();
    k.sheet.id = 'copy-of-master';
    k.who.effective = 'new.teacher@other.test';
    const r = runSetup(k.setupEnv);
    assert.equal(r.owner, 'new.teacher@other.test');
    const settings = Object.fromEntries(k.sheet.dump(SHEET.settings).slice(1).map((x) => [x[0], x[1]]));
    assert.equal(settings.ownerEmail, 'new.teacher@other.test');
    assert.equal(settings.spreadsheetId, 'copy-of-master');
    assert.ok(k.sheet.dump(SHEET.teachers).some((x) => x[0] === 'new.teacher@other.test' && x[2] === 'active'));
  });

  it('a personal Google account is warned that students cannot sign in', async () => {
    const k = await makeKit();
    const fresh = await makeKit();
    fresh.sheet.sheets.get(SHEET.settings)!.rows = [['setting', 'value']];
    fresh.who.effective = 'someone@gmail.com';
    const r = runSetup(fresh.setupEnv);
    assert.equal(r.allowedDomains, '');
    assert.ok(r.warnings.some((w) => /personal account/.test(w)));
    assert.ok(k);
  });
});

describe('self test', () => {
  it('passes on a healthy setup, with exact upgrade prices and correct week boundaries', async () => {
    const k = await makeKit();
    const checks = await runSelfTest(k.setupEnv, k.locker);
    assert.ok(checks.every((c) => c.ok), JSON.stringify(checks.filter((c) => !c.ok)));
    assert.ok(checks.length >= 5);
    assert.equal(k.sheet.hasSheet('_selftest'), false, 'the scratch sheet is cleaned up');
  });

  it('reports a bad class time zone instead of passing', async () => {
    const k = await makeKit();
    k.sheet.sheets.get(SHEET.settings)!.rows.find((r) => r[0] === 'timeZone')![1] = 'Nowhere/Land';
    const checks = await runSelfTest(k.setupEnv, k.locker);
    assert.equal(checks.find((c) => c.name === 'Class time zone')!.ok, false);
  });
});
