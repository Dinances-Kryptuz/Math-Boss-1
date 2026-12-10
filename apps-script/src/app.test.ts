// Authentication and authorization. The router must decide identity and role itself and fail closed on anything unexpected.
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { SHEET } from './sheets/backend';
import { OWNER, makeKit, type Kit } from './sheets/testKit';

const S1 = 'kid1@school.test';
const denied = (r: Record<string, any>, code: string) => {
  assert.equal(r.ok, false, JSON.stringify(r));
  assert.equal(r.code, code, JSON.stringify(r));
};
const setRole = (k: Kit, email: string, status: string) => {
  const t = k.sheet.sheets.get(SHEET.teachers)!;
  const row = t.rows.find((r) => r[0] === email);
  if (row) row[2] = status;
  else t.rows.push([email, '', status]);
  k.store.invalidateAll(); // what the edit trigger does
};

describe('identity: fail closed', () => {
  it('no identity from Google (blank email) is refused, for every call', async () => {
    const k = await makeKit({ students: 1 });
    for (const name of ['whoAmI', 'sync', 'getDaily', 'roster', 'addStudents', 'updateClassroom']) denied(await k.call('', name, { classroomId: 'main' }), 'unauthenticated');
  });

  it('an email outside the school domain is refused, including look-alike domains and subdomains', async () => {
    const k = await makeKit({ students: 1 });
    for (const e of ['kid1@gmail.com', 'kid1@school.test.evil.com', 'kid1@evil-school.test', 'kid1@sub.school.test']) denied(await k.call(e, 'whoAmI'), 'permission-denied');
  });

  it('malformed or hostile "emails" never reach a document path', async () => {
    const k = await makeKit({ students: 1 });
    for (const e of ['../teachers/teacher@school.test@school.test', 'a/b@school.test', ' ', 'kid1', '@school.test', 'kid1@school.test,other@school.test']) {
      const r = await k.call(e, 'whoAmI');
      assert.equal(r.ok, false, e);
    }
  });

  it('the email is case-insensitive: Kid1@SCHOOL.test is the same student, not a second one', async () => {
    const k = await makeKit({ students: 1 });
    const r = await k.call('Kid1@SCHOOL.test', 'whoAmI');
    assert.ok(r.ok && r.role === 'student');
    assert.equal(r.email, S1);
  });

  it('a deployment that does not run as the owner is refused (it could not read the private sheets safely)', async () => {
    const k = await makeKit({ students: 1 });
    k.who.effective = 'someone.else@school.test';
    const r = await k.call(S1, 'whoAmI');
    denied(r, 'failed-precondition');
    assert.match(r.reason, /deployed correctly/);
    k.who.effective = '';
    denied(await k.call(S1, 'sync', { classroomId: 'main' }), 'failed-precondition');
  });

  it('before Setup has run there is nothing to serve', async () => {
    const k = await makeKit();
    k.sheet.sheets.get(SHEET.settings)!.rows = [['setting', 'value']];
    k.store.invalidateAll();
    denied(await k.call(OWNER, 'whoAmI'), 'failed-precondition');
  });

  it('no school domain configured means nobody gets in', async () => {
    const k = await makeKit({ students: 1 });
    const s = k.sheet.sheets.get(SHEET.settings)!;
    s.rows.find((r) => r[0] === 'allowedDomains')![1] = '';
    k.store.invalidateAll();
    denied(await k.call(OWNER, 'whoAmI'), 'permission-denied');
  });
});

describe('roles come from the protected sheets, never from the request', () => {
  it('a client cannot claim an identity or a role in the request body', async () => {
    const k = await makeKit({ students: 1 });
    for (const extra of [{ email: OWNER }, { role: 'teacher' }, { uid: OWNER }, { isTeacher: true }, { caller: { uid: OWNER } }, { activeUser: OWNER }]) {
      denied(await k.call(S1, 'sync', { classroomId: 'main', ...extra }), 'invalid-argument');
      denied(await k.call(S1, 'roster', extra), 'permission-denied'); // a student is refused before anything else
    }
    denied(await k.call(S1, 'whoAmI', { email: OWNER }), 'invalid-argument');
  });

  it('a student is a student: no teacher calls, whatever they send', async () => {
    const k = await makeKit({ students: 2 });
    const who = await k.call(S1, 'whoAmI');
    assert.equal(who.role, 'student');
    denied(await k.call(S1, 'roster'), 'permission-denied');
    denied(await k.call(S1, 'addStudents', { students: [{ email: 'x@school.test' }] }), 'permission-denied');
    denied(await k.call(S1, 'setStudentStatus', { email: 'kid2@school.test', status: 'removed' }), 'permission-denied');
    denied(await k.call(S1, 'updateClassroom', { name: 'Hacked' }), 'permission-denied');
    assert.equal((await k.call(OWNER, 'whoAmI')).classroom.name, 'My Math Boss class');
  });

  it('a teacher is not a player: they cannot answer, buy or donate', async () => {
    const k = await makeKit({ students: 1 });
    denied(await k.call(OWNER, 'getDaily', { classroomId: 'main', requestId: k.rid() }), 'permission-denied');
    denied(await k.call(OWNER, 'donate', { classroomId: 'main', requestId: k.rid(), project: 'walls', amount: 1 }), 'permission-denied');
    assert.equal(k.sheet.dump(SHEET.players).some((r) => r[0] === OWNER), false, 'no player row for a teacher');
  });

  it('someone not on the roster is told to ask the teacher, and gets no class data', async () => {
    const k = await makeKit({ students: 1 });
    const w = await k.call('new.kid@school.test', 'whoAmI');
    assert.ok(w.ok);
    assert.equal(w.role, 'none');
    assert.equal(w.classroom, null);
    denied(await k.call('new.kid@school.test', 'sync', { classroomId: 'main' }), 'permission-denied');
  });

  it('teachers listed as inactive, or with any other status word, are not teachers', async () => {
    const k = await makeKit({ students: 1 });
    setRole(k, 'other.teacher@school.test', 'active');
    assert.equal((await k.call('other.teacher@school.test', 'whoAmI')).role, 'teacher');
    for (const status of ['inactive', '', 'Pending', 'yes']) {
      setRole(k, 'other.teacher@school.test', status);
      denied(await k.call('other.teacher@school.test', 'roster'), 'permission-denied');
    }
  });

  it('an unknown status word on the Roster fails closed (the student is out), a blank one means active', async () => {
    const k = await makeKit({ students: 2 });
    const r = k.sheet.sheets.get(SHEET.roster)!;
    r.rows[1][2] = 'Suspended';
    k.store.invalidateAll();
    denied(await k.call(S1, 'sync', { classroomId: 'main' }), 'permission-denied');
    r.rows[1][2] = '';
    assert.ok((await k.call(S1, 'sync', { classroomId: 'main' })).ok);
  });

  it('the classroom id cannot be used to reach another record', async () => {
    const k = await makeKit({ students: 1 });
    for (const id of ['other', '../main', 'main/players', 'main\n']) {
      const r = await k.call(S1, 'sync', { classroomId: id });
      assert.equal(r.ok, false, id);
    }
  });

  it('unknown calls are refused', async () => {
    const k = await makeKit({ students: 1 });
    denied(await k.call(OWNER, 'deleteEverything'), 'invalid-argument');
    denied(await k.call(OWNER, '__proto__'), 'invalid-argument');
  });

  it('oversized or malformed JSON is refused without touching the sheets', async () => {
    const k = await makeKit({ students: 1 });
    const writes = k.sheet.writes;
    const { handleCall } = await import('./app');
    assert.equal(((await handleCall(k.deps, 'sync', '{not json')) as any).ok, false);
    assert.equal(((await handleCall(k.deps, 'sync', 'x'.repeat(70_000))) as any).ok, false);
    assert.equal(k.sheet.writes, writes);
  });
});

describe('teacher tools', () => {
  it('adds students, rejects bad rows, and never adds twice', async () => {
    const k = await makeKit();
    const r = await k.call(OWNER, 'addStudents', { students: [{ email: 'Maya.K7@school.test' }, { email: 'maya.k7@school.test' }, { email: 'bad' }, { email: 'x@elsewhere.org' }, { email: 'sam@school.test', nickname: 'Sam' }] });
    assert.deepEqual(r.results.map((x: any) => x.result), ['added', 'exists', 'invalid', 'wrong-domain', 'added']);
    assert.equal(k.sheet.dump(SHEET.roster)[1][1], 'Maya K7');
    assert.equal(k.sheet.dump(SHEET.roster).length, 3);
    denied(await k.call(OWNER, 'addStudents', { students: [] }), 'invalid-argument');
    denied(await k.call(OWNER, 'addStudents', { students: [{ email: 'a@school.test', role: 'teacher' }] }), 'invalid-argument');
  });

  it('enforces the class size limit', async () => {
    const k = await makeKit();
    const many = Array.from({ length: 200 }, (_, i) => ({ email: `s${i}@school.test` }));
    assert.ok((await k.call(OWNER, 'addStudents', { students: many })).results.every((x: any) => x.result === 'added'));
    const more = await k.call(OWNER, 'addStudents', { students: [{ email: 'one.more@school.test' }] });
    assert.equal(more.results[0].result, 'class-full');
  });

  it('removing and restoring a student works and is idempotent', async () => {
    const k = await makeKit({ students: 2 });
    const a = await k.answerFor(S1);
    await k.call(S1, 'submitDaily', { classroomId: 'main', requestId: k.rid(), index: a.index, answer: a.answer });
    const rm = await k.call(OWNER, 'setStudentStatus', { email: S1, status: 'removed' });
    assert.ok(rm.ok && rm.removed && rm.wasContributing, JSON.stringify(rm));
    assert.equal((await k.call(OWNER, 'setStudentStatus', { email: S1, status: 'removed' })).removed, false);
    const back = await k.call(OWNER, 'setStudentStatus', { email: S1, status: 'active' });
    assert.ok(back.ok && back.restored);
    assert.ok((await k.call(S1, 'sync', { classroomId: 'main' })).ok);
    denied(await k.call(OWNER, 'setStudentStatus', { email: 'ghost@school.test', status: 'active' }), 'not-found');
  });

  it('class settings are validated on the server', async () => {
    const k = await makeKit({ students: 1 });
    denied(await k.call(OWNER, 'updateClassroom', { timezone: 'Mars/Olympus' }), 'invalid-argument');
    denied(await k.call(OWNER, 'updateClassroom', { gradeLevel: '13' }), 'invalid-argument');
    denied(await k.call(OWNER, 'updateClassroom', { name: '   ' }), 'invalid-argument');
    denied(await k.call(OWNER, 'updateClassroom', { settings: { dailyQuestions: [99, 0, 0, 0, 0, 0, 0] } }), 'invalid-argument');
    denied(await k.call(OWNER, 'updateClassroom', { settings: { skills: [] } }), 'invalid-argument');
    const ok = await k.call(OWNER, 'updateClassroom', { name: 'Period 3', gradeLevel: '6', timezone: 'America/Denver', settings: { bossDifficulty: 'hard', dailyQuestions: [5, 5, 5, 5, 5, 0, 0] } });
    assert.ok(ok.ok, JSON.stringify(ok));
    const w = await k.call(S1, 'whoAmI');
    assert.equal(w.classroom.name, 'Period 3');
    assert.equal(w.classroom.settings.bossDifficulty, 'hard');
    assert.equal(w.classroom.timezone, 'America/Denver');
    assert.equal(k.sheet.dump(SHEET.classes).find((r) => r[0] === 'main')![5], 'America/Denver');
    const settingsRows = k.sheet.dump(SHEET.settings);
    assert.equal(settingsRows.find((r) => r[0] === 'ownerEmail')![1], OWNER, 'ownership cannot be changed through the API');
  });

  it('every teacher action leaves a line in the Audit sheet when an audit hook is installed', async () => {
    const k = await makeKit({ students: 1 });
    const lines: string[] = [];
    k.deps.audit = (who, action) => void lines.push(`${who}:${action}`);
    await k.call(OWNER, 'addStudents', { students: [{ email: 'n@school.test' }] });
    await k.call(OWNER, 'setStudentStatus', { email: 'n@school.test', status: 'removed' });
    assert.deepEqual(lines, [`${OWNER}:addStudents`, `${OWNER}:removeStudent`]);
  });
});
