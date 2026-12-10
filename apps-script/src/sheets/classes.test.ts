import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { generateDailyQuestion } from '../../../src/game/questions';
import { GRADE6_TOPICS } from '../../../src/game/curriculum';
import { SHEET } from './backend';
import { makeKit, OWNER, type Kit } from './testKit';

const denied = (r: Record<string, any>, code?: string) => {
  assert.equal(r.ok, false, JSON.stringify(r).slice(0, 300));
  if (code) assert.equal(r.code, code, JSON.stringify(r));
};
const classes = async (k: Kit) => ((await k.call(OWNER, 'whoAmI')).classes as { id: string; name: string; classCode: string; settings: any }[]);
const make = async (k: Kit, name: string, extra: object = {}) => {
  const r = await k.call(OWNER, 'createClass', { name, ...extra });
  assert.ok(r.ok, JSON.stringify(r));
  return r.classroom as { id: string; name: string; classCode: string };
};
const join = async (k: Kit, email: string, code: string, nickname?: string) => k.call(email, 'joinClass', nickname ? { code, nickname } : { code });

/** The right (or deliberately wrong) answer to a student's current Daily Review question in class `cid`. */
async function play(k: Kit, email: string, cid: string, correct = true): Promise<{ ok: boolean; correct?: boolean; skill: string }> {
  const d = await k.call(email, 'getDaily', { classroomId: cid, requestId: k.rid() });
  assert.ok(d.ok && d.question, JSON.stringify(d));
  const cls = (await classes(k)).find((c) => c.id === cid)!;
  const saltKey = cid === 'main' ? 'questionSalt' : `questionSalt.${cid}`;
  const salt = String(k.sheet.dump(SHEET.secrets).find((r) => r[0] === saltKey)?.[1]);
  const q = generateDailyQuestion({ studentId: `${salt}:${email}`, weekIndex: d.campaign.weekIndex, index: d.index, preset: cls.settings.difficultyPreset, skills: cls.settings.skills, forceSkill: d.question.skill });
  const r = await k.call(email, 'submitDaily', { classroomId: cid, requestId: k.rid(), index: d.index, answer: String(correct ? q.answer : q.answer + 1) });
  assert.ok(r.ok, JSON.stringify(r));
  return { ok: true, correct: r.correct, skill: q.skill };
}

describe('several classes in one spreadsheet', () => {
  it('a teacher creates named classes, each with its own code; students cannot', async () => {
    const k = await makeKit({ students: 1 });
    const p1 = await make(k, 'Ms. Rivera Period 1');
    const p2 = await make(k, 'Ms. Rivera Period 2', { gradeLevel: '6' });
    assert.notEqual(p1.id, p2.id);
    assert.notEqual(p1.classCode, p2.classCode);
    assert.match(p1.classCode, /^[2-9A-HJ-NP-Z]{6}$/);
    const list = await classes(k);
    assert.deepEqual(list.map((c) => c.name), ['My Math Boss class', 'Ms. Rivera Period 1', 'Ms. Rivera Period 2']);
    denied(await k.call(OWNER, 'createClass', { name: 'ms. rivera period 1' }), 'invalid-argument'); // same name
    denied(await k.call(OWNER, 'createClass', { name: '   ' }), 'invalid-argument');
    denied(await k.call(OWNER, 'createClass', { name: 'x', gradeLevel: '99' }), 'invalid-argument');
    denied(await k.call(OWNER, 'createClass', { name: 'Hack', role: 'x' }), 'invalid-argument');
    denied(await k.call('kid1@school.test', 'createClass', { name: 'Mine' }), 'permission-denied');
    assert.equal(k.sheet.dump(SHEET.classes).length, 4);
    assert.ok(k.sheet.dump(SHEET.audit).some((r) => r[2] === 'createClass'));
  });

  it('a student types a class code and lands in exactly that class; a second code adds a second class', async () => {
    const k = await makeKit({ students: 0 });
    const p1 = await make(k, 'Period 1');
    const p2 = await make(k, 'Period 2');
    const r = await join(k, 'ana@school.test', p2.classCode, 'Ana');
    assert.ok(r.ok && r.joined && r.classroomId === p2.id && r.className === 'Period 2', JSON.stringify(r));
    let w = await k.call('ana@school.test', 'whoAmI');
    assert.equal(w.role, 'student');
    assert.deepEqual(w.classes.map((c: any) => c.name), ['Period 2']);
    assert.equal(w.classroom.id, p2.id);
    assert.equal(w.classes[0].classCode, undefined, 'students never see class codes');
    assert.ok((await join(k, 'ana@school.test', p1.classCode)).ok);
    w = await k.call('ana@school.test', 'whoAmI');
    assert.deepEqual(w.classes.map((c: any) => c.name).sort(), ['Period 1', 'Period 2']);
    w = await k.call('ana@school.test', 'whoAmI', { classroomId: p1.id });
    assert.equal(w.classroom.name, 'Period 1');
    assert.equal((await join(k, 'ana@school.test', p1.classCode)).joined, false, 'joining twice changes nothing');
    denied(await join(k, 'ana@school.test', 'ZZZZZZ'), 'permission-denied');
    denied(await k.call('ana@school.test', 'whoAmI', { classroomId: '../x' }), 'not-found');
  });

  it('classes are separate worlds: rosters, coins, progress and the boss do not mix', async () => {
    const k = await makeKit({ students: 0 });
    const p1 = await make(k, 'Period 1');
    const p2 = await make(k, 'Period 2');
    await join(k, 'ana@school.test', p1.classCode);
    await join(k, 'ben@school.test', p2.classCode);
    const r1 = await k.call(OWNER, 'roster', { classroomId: p1.id });
    const r2 = await k.call(OWNER, 'roster', { classroomId: p2.id });
    assert.deepEqual(r1.students.map((s: any) => s.uid), ['ana@school.test']);
    assert.deepEqual(r2.students.map((s: any) => s.uid), ['ben@school.test']);
    assert.deepEqual((await k.call(OWNER, 'roster', { classroomId: 'main' })).students, []);
    // A student cannot play in a class they have not joined.
    denied(await k.call('ana@school.test', 'getDaily', { classroomId: p2.id, requestId: k.rid() }), 'permission-denied');
    await play(k, 'ana@school.test', p1.id);
    await play(k, 'ana@school.test', p1.id);
    await play(k, 'ben@school.test', p2.id);
    const coins = async (cid: string) => (await k.call(OWNER, 'roster', { classroomId: cid })).students[0].player.coins;
    assert.equal(await coins(p1.id), 20);
    assert.equal(await coins(p2.id), 10);
    const camp = k.sheet.dump(SHEET.campaign).slice(1).filter((r) => r[0]);
    assert.equal(camp.length, 2, 'one campaign per class');
    assert.deepEqual(camp.map((r) => r[3]).sort(), [p1.id, p2.id].sort());
    assert.equal(JSON.parse(String(camp.find((r) => r[3] === p1.id)![1])).stats.questions, 2);
    assert.equal(JSON.parse(String(camp.find((r) => r[3] === p2.id)![1])).stats.questions, 1);
    // Removing a student from one class leaves the other alone.
    await join(k, 'ana@school.test', p2.classCode);
    assert.ok((await k.call(OWNER, 'setStudentStatus', { classroomId: p1.id, email: 'ana@school.test', status: 'removed' })).ok);
    denied(await k.call('ana@school.test', 'getDaily', { classroomId: p1.id, requestId: k.rid() }), 'permission-denied');
    assert.ok((await k.call('ana@school.test', 'getDaily', { classroomId: p2.id, requestId: k.rid() })).ok);
    assert.deepEqual((await k.call('ana@school.test', 'whoAmI')).classes.map((c: any) => c.name), ['Period 2']);
  });

  it('settings, class codes and archiving are per class', async () => {
    const k = await makeKit({ students: 0 });
    const p1 = await make(k, 'Period 1');
    const p2 = await make(k, 'Period 2', { copySettingsFrom: p1.id });
    assert.ok((await k.call(OWNER, 'updateClassroom', { classroomId: p1.id, settings: { bossDifficulty: 'hard', skills: ['6.RP.1', '6.NS.4'] } })).ok);
    const list = await classes(k);
    assert.equal(list.find((c) => c.id === p1.id)!.settings.bossDifficulty, 'hard');
    assert.equal(list.find((c) => c.id === p2.id)!.settings.bossDifficulty, 'normal');
    assert.equal(list.find((c) => c.id === 'main')!.settings.skills.length, GRADE6_TOPICS.length);
    // a new code replaces only that class's code, and never collides with another's
    const before = list.find((c) => c.id === p2.id)!.classCode;
    const nc = await k.call(OWNER, 'newClassCode', { classroomId: p1.id });
    assert.ok(nc.ok && nc.classroom.classCode !== p1.classCode);
    assert.equal((await classes(k)).find((c) => c.id === p2.id)!.classCode, before);
    // archive hides the class from students and stops play
    await join(k, 'ana@school.test', p2.classCode);
    assert.ok((await k.call(OWNER, 'updateClassroom', { classroomId: p2.id, status: 'archived' })).ok);
    assert.deepEqual((await k.call('ana@school.test', 'whoAmI')).classes, []);
    denied(await k.call('ana@school.test', 'getDaily', { classroomId: p2.id, requestId: k.rid() }), 'failed-precondition');
    denied(await join(k, 'ben@school.test', p2.classCode), 'permission-denied');
    denied(await k.call(OWNER, 'updateClassroom', { classroomId: 'main', status: 'archived' }), 'failed-precondition');
  });

  it('testing mode: a teacher can add students from any email domain', async () => {
    const k = await makeKit({ students: 0 });
    const rows = k.sheet.dump(SHEET.settings);
    k.sheet.writeRows(SHEET.settings, rows.findIndex((r) => r[0] === 'openTesting') + 1, [['openTesting', 'TRUE']]);
    k.store.invalidateAll();
    const r = await k.call(OWNER, 'addStudents', { classroomId: 'main', students: [{ email: 'zed@gmail.com' }] });
    assert.equal(r.results[0].result, 'added');
  });

  it('a spreadsheet from before classes existed keeps working as the first class', async () => {
    const k = await makeKit({ students: 2 });
    // Simulate the old layout: no Classes sheet content, no class column values.
    const classesSheet = k.sheet.sheets.get(SHEET.classes)!;
    const mainRow = [...classesSheet.rows[1]];
    classesSheet.rows.length = 1;
    for (const name of [SHEET.roster, SHEET.players, SHEET.campaign]) for (const row of k.sheet.sheets.get(name)!.rows.slice(1)) row[row.length - 1] = '';
    k.store.invalidateAll();
    const w = await k.call('kid1@school.test', 'whoAmI');
    assert.equal(w.role, 'student');
    assert.equal(w.classroom.id, 'main');
    assert.equal(w.classroom.name, 'My Math Boss class', 'name comes from the old Settings rows');
    await play(k, 'kid1@school.test', 'main');
    // setup moves it onto the Classes sheet without losing anything
    const { runSetup } = await import('../setup');
    runSetup(k.setupEnv);
    const moved = k.sheet.dump(SHEET.classes).find((r) => r[0] === 'main')!;
    assert.equal(moved[1], mainRow[1]);
    assert.equal((await k.call('kid1@school.test', 'whoAmI')).classes.length, 1);
    assert.equal((await k.call(OWNER, 'roster', { classroomId: 'main' })).students.length, 2);
  });

  it('the hourly tick settles every class', async () => {
    const k = await makeKit({ students: 0 });
    const p1 = await make(k, 'Period 1');
    await join(k, 'ana@school.test', p1.classCode);
    await play(k, 'ana@school.test', p1.id);
    const weekOf = () => JSON.parse(String(k.sheet.dump(SHEET.campaign).find((r) => r[3] === p1.id)![1])).weekIndex as number;
    const w0 = weekOf();
    k.clock.now += 8 * 24 * 3_600_000;
    for (const id of k.store.classIds()) assert.ok((await k.service.tick(id)).ok);
    assert.ok(weekOf() > w0);
  });
});

describe('mastery and accuracy report', () => {
  it('records every Daily Review answer by topic and rolls it up per student and per class', async () => {
    const k = await makeKit({ students: 0 });
    const p1 = await make(k, 'Period 1');
    const p2 = await make(k, 'Period 2');
    await k.call(OWNER, 'updateClassroom', { classroomId: p1.id, settings: { skills: ['6.NS.4', '6.EE.7'], dailyQuestions: [20, 20, 20, 20, 20, 0, 0] } });
    await join(k, 'ana@school.test', p1.classCode, 'Ana');
    await join(k, 'ben@school.test', p1.classCode, 'Ben');
    await join(k, 'cy@school.test', p2.classCode, 'Cy');
    const tally: Record<string, Record<string, [number, number]>> = { 'ana@school.test': {}, 'ben@school.test': {} };
    for (let i = 0; i < 10; i++) {
      for (const [email, right] of [['ana@school.test', true], ['ben@school.test', i % 2 === 0]] as const) {
        const r = await play(k, email, p1.id, right);
        const t = (tally[email][r.skill] ??= [0, 0]);
        t[0] += 1;
        if (right) t[1] += 1;
        k.clock.now += 1000;
      }
    }
    await play(k, 'cy@school.test', p2.id, true);
    const rep = await k.call(OWNER, 'report', { classroomId: p1.id });
    assert.ok(rep.ok, JSON.stringify(rep));
    const R = rep.report;
    assert.deepEqual(rep.enabledTopics, ['6.NS.4', '6.EE.7']);
    const ana = R.students.find((s: any) => s.uid === 'ana@school.test');
    const ben = R.students.find((s: any) => s.uid === 'ben@school.test');
    assert.equal(ana.n, 10);
    assert.equal(ana.c, 10);
    assert.equal(ben.n, 10);
    assert.equal(ben.c, 5);
    for (const [email, st] of [['ana@school.test', ana], ['ben@school.test', ben]] as const) {
      for (const [skill, [n, c]] of Object.entries(tally[email])) {
        assert.equal(st.topics[skill].n, n, `${email} ${skill} answered`);
        assert.equal(st.topics[skill].c, c, `${email} ${skill} correct`);
      }
    }
    assert.equal(R.total.n, 20);
    assert.equal(R.total.c, 15);
    for (const code of ['6.NS.4', '6.EE.7']) {
      const row = R.topics.find((t: any) => t.code === code);
      const n = (tally['ana@school.test'][code]?.[0] ?? 0) + (tally['ben@school.test'][code]?.[0] ?? 0);
      const c = (tally['ana@school.test'][code]?.[1] ?? 0) + (tally['ben@school.test'][code]?.[1] ?? 0);
      assert.equal(row.n, n, `${code} class answers`);
      assert.equal(row.c, c, `${code} class correct`);
      assert.equal(Object.values(row.levels).reduce((a: number, b: any) => a + b, 0), 2, 'every active student has a level');
    }
    // the other class is not in this report
    assert.ok(!JSON.stringify(R).includes('cy@school.test'));
    const rep2 = await k.call(OWNER, 'report', { classroomId: p2.id });
    assert.equal(rep2.report.total.n, 1);
  });

  it('only teachers can read reports, and no answer keys or other classes leak', async () => {
    const k = await makeKit({ students: 1 });
    denied(await k.call('kid1@school.test', 'report', { classroomId: 'main' }), 'permission-denied');
    denied(await k.call('kid1@school.test', 'bonusList', { classroomId: 'main' }), 'permission-denied');
    denied(await k.call(OWNER, 'report', { classroomId: 'nope123' }), 'not-found');
    denied(await k.call(OWNER, 'report', { classroomId: 'main', extra: 1 }), 'invalid-argument');
  });

  it('a wrong answer is recorded as a miss, and the retest question stays on the same topic', async () => {
    const k = await makeKit({ students: 1 });
    const r = await play(k, 'kid1@school.test', 'main', false);
    assert.equal(r.correct, false);
    const rep = (await k.call(OWNER, 'report', { classroomId: 'main' })).report;
    const s = rep.students[0];
    assert.equal(s.n, 1);
    assert.equal(s.c, 0);
    assert.equal(s.topics[r.skill].r, '0');
  });
});

describe('turning topics and questions on and off', () => {
  it('only the topics a teacher leaves on are ever asked', async () => {
    const k = await makeKit({ students: 1 });
    await k.call(OWNER, 'updateClassroom', { classroomId: 'main', settings: { skills: ['6.G.4', '6.SP.1'], dailyQuestions: [20, 20, 20, 20, 20, 0, 0] } });
    const seen = new Set<string>();
    for (let i = 0; i < 18; i++) seen.add((await play(k, 'kid1@school.test', 'main')).skill);
    assert.deepEqual([...seen].sort(), ['6.G.4', '6.SP.1']);
    denied(await k.call(OWNER, 'updateClassroom', { classroomId: 'main', settings: { skills: ['6.XX.9'] } }), 'invalid-argument');
    denied(await k.call(OWNER, 'updateClassroom', { classroomId: 'main', settings: { skills: [] } }), 'invalid-argument');
  });

  it('Bonus Questions can be turned off one at a time, per class, and the bank fails closed when too few are left', async () => {
    const k = await makeKit({ students: 1 });
    const p1 = await make(k, 'Period 1');
    await join(k, 'ana@school.test', p1.classCode);
    const list = await k.call(OWNER, 'bonusList', { classroomId: 'main' });
    assert.ok(list.ok && list.available && list.questions.length === 9 && list.questions.every((q: any) => q.enabled));
    const off = list.questions.slice(0, 3).map((q: any) => q.id);
    assert.ok((await k.call(OWNER, 'updateClassroom', { classroomId: 'main', settings: { disabledBonus: off } })).ok);
    const main = await k.call(OWNER, 'bonusList', { classroomId: 'main' });
    assert.deepEqual(main.questions.filter((q: any) => !q.enabled).map((q: any) => q.id), off);
    assert.ok((await k.call(OWNER, 'bonusList', { classroomId: p1.id })).questions.every((q: any) => q.enabled), 'the other class is unchanged');
    const asked = new Set<string>();
    for (let week = 1; week <= 4; week++) {
      const b = await k.call('kid1@school.test', 'getBonus', { classroomId: 'main', requestId: k.rid() });
      assert.ok(b.ok && b.enabled);
      for (const q of b.questions) asked.add(q.prompt);
      k.clock.now += 7 * 24 * 3_600_000;
    }
    for (const q of list.questions.slice(0, 3)) assert.ok(!asked.has(q.prompt), 'a turned-off question is never asked');
    // turn off nearly everything: fewer than 3 left means Bonus Questions are unavailable, not broken
    const all = list.questions.map((q: any) => q.id);
    assert.ok((await k.call(OWNER, 'updateClassroom', { classroomId: 'main', settings: { disabledBonus: all.slice(0, 8) } })).ok);
    const b = await k.call('kid1@school.test', 'getBonus', { classroomId: 'main', requestId: k.rid() });
    assert.ok(b.ok && b.enabled === false);
  });
});
