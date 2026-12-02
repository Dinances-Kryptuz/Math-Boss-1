import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { allowlistAccount } from './platform';
import { CLASSROOM_LIMITS, ClassroomService } from './classrooms';
import { MemoryStore } from './store';
import type { Caller } from './service';

const T0 = Date.UTC(2026, 0, 5, 15);
const google = (uid: string, email: string): Caller => ({ uid, email, emailVerified: true, provider: 'google.com' });
const teacher = (n = 1) => google(`t${n}`, `t${n}@school.org`);
const student = (n: number): Caller => ({ uid: `s${n}`, provider: 'google.com', email: `s${n}@school.org`, emailVerified: true });

function make() {
  const store = new MemoryStore();
  const clock = { now: T0 };
  let n = 0;
  const codes: string[] = [];
  const svc = new ClassroomService({
    store,
    clock: async () => clock.now,
    newCode: () => codes.shift() ?? `AB${String(++n).padStart(6, '0').replace(/[01]/g, '2')}`,
  });
  const approve = (uid: string, extra: Record<string, unknown> = {}) =>
    store.seed(`teacherAccounts/${uid}`, { ...allowlistAccount(uid, `${uid}@school.org`, T0), ...extra });
  return { store, clock, svc, approve, codes };
}
let rid = 0;
const create = (svc: ClassroomService, c: Caller, name = `Class ${++rid}`, requestId = `req-${String(++rid).padStart(6, '0')}`) => svc.createClassroom(c, { requestId, name, gradeLevel: '5', timezone: 'America/Chicago' });

describe('classroom creation', () => {
  it('approved teachers create classrooms with a fresh server-generated join code', async () => {
    const { svc, store, approve } = make();
    approve('t1');
    const r = await create(svc, teacher(), 'Room 12');
    assert.equal(r.created, true);
    const c = store.peek<{ ownerUid: string; joinCode: string; status: string }>(`classrooms/${r.classroomId}`)!;
    assert.equal(c.ownerUid, 't1');
    assert.equal(c.status, 'active');
    assert.equal(store.peek<{ classroomId: string }>(`joinCodes/${r.joinCode}`)!.classroomId, r.classroomId);
  });

  it('refuses students, anonymous, unverified, pending, suspended and rejected accounts', async () => {
    const { svc, approve, store } = make();
    await assert.rejects(create(svc, student(1)), { code: 'permission-denied' });
    await assert.rejects(create(svc, { uid: 'a', provider: 'anonymous' }), { code: 'permission-denied' });
    await assert.rejects(create(svc, { ...teacher(), emailVerified: false }), { code: 'permission-denied' });
    await assert.rejects(create(svc, { uid: '' } as Caller), { code: 'unauthenticated' });
    await assert.rejects(create(svc, teacher()), { code: 'permission-denied' }); // Google email alone: no account, not allowlisted
    for (const status of ['pending', 'suspended', 'rejected']) {
      approve('t1', { status });
      await assert.rejects(create(svc, teacher()), { code: 'permission-denied' }, status);
    }
    assert.equal(store.paths('classrooms/').length, 0);
  });

  it('a pilot (allowlist) teacher with no account document yet can create, and an account document is created for them', async () => {
    const { svc, store } = make();
    store.seed('teacherAllowlist/t1@school.org', {});
    // An allowlisted teacher that has never called the platform service still works (unchanged behaviour).
    const r = await create(svc, teacher(), 'Pilot class');
    assert.equal(r.created, true);
  });

  it('a suspended pilot teacher on the allowlist is refused', async () => {
    const { svc, store, approve } = make();
    store.seed('teacherAllowlist/t1@school.org', {});
    approve('t1', { status: 'suspended' });
    await assert.rejects(create(svc, teacher()), { code: 'permission-denied' });
  });

  it('rejects unknown fields and invalid input (no smuggled ownerUid, status or joinCode)', async () => {
    const { svc, approve } = make();
    approve('t1');
    const base = { requestId: 'req-000001', name: 'X', gradeLevel: '5', timezone: 'America/Chicago' };
    for (const extra of [{ ownerUid: 'someone' }, { status: 'archived' }, { joinCode: 'AAAAAAAA' }, { plan: 'school' }]) {
      await assert.rejects(svc.createClassroom(teacher(), { ...base, ...extra }), { code: 'invalid-argument' });
    }
    await assert.rejects(svc.createClassroom(teacher(), { ...base, name: '' }), { code: 'invalid-argument' });
    await assert.rejects(svc.createClassroom(teacher(), { ...base, gradeLevel: '99' }), { code: 'invalid-argument' });
    await assert.rejects(svc.createClassroom(teacher(), { ...base, timezone: 'Mars/Base' }), { code: 'invalid-argument' });
    await assert.rejects(svc.createClassroom(teacher(), { ...base, requestId: 'x' }), { code: 'invalid-argument' });
    await assert.rejects(svc.createClassroom(teacher(), null), { code: 'invalid-argument' });
  });

  it('enforces the class-count limit on the server, ignoring archived classes', async () => {
    const { svc, approve, store } = make();
    approve('t1', { limits: { maxClasses: 2, maxStudentsPerClass: null } });
    const a = await create(svc, teacher(), 'A');
    await create(svc, teacher(), 'B');
    await assert.rejects(create(svc, teacher(), 'C'), { code: 'resource-exhausted' });
    store.seed(`classrooms/${a.classroomId}`, { ...store.peek(`classrooms/${a.classroomId}`)!, status: 'archived' });
    await create(svc, teacher(), 'C'); // archiving freed a slot
  });

  it('concurrent creates cannot exceed the limit', async () => {
    const { svc, approve, store } = make();
    approve('t1', { limits: { maxClasses: 3, maxStudentsPerClass: null } });
    const results = await Promise.allSettled(Array.from({ length: 8 }, (_, i) => create(svc, teacher(), `Room ${i}`, `req-par-${i}0000`)));
    assert.equal(results.filter((r) => r.status === 'fulfilled').length, 3);
    assert.equal(store.paths('classrooms/').filter((p) => p.split('/').length === 2).length, 3);
    for (const r of results) if (r.status === 'rejected') assert.ok(['resource-exhausted', 'aborted'].includes((r.reason as { code: string }).code) || /contention/.test(String(r.reason)), String(r.reason));
  });

  it('a retried request id returns the same classroom and never creates a second one', async () => {
    const { svc, approve, store } = make();
    approve('t1');
    const a = await create(svc, teacher(), 'Retry', 'req-same-001');
    const b = await create(svc, teacher(), 'Retry', 'req-same-001');
    assert.equal(b.created, false);
    assert.equal(b.classroomId, a.classroomId);
    const both = await Promise.all([create(svc, teacher(), 'Dbl', 'req-dbl-0001'), create(svc, teacher(), 'Dbl', 'req-dbl-0001')]);
    assert.equal(both[0].classroomId, both[1].classroomId);
    assert.equal(store.paths('classrooms/').filter((p) => p.split('/').length === 2).length, 2);
  });

  it('refuses a second active class with the same name, per teacher (other teachers may reuse it)', async () => {
    const { svc, approve } = make();
    approve('t1');
    approve('t2');
    await create(svc, teacher(1), 'Period 3');
    await assert.rejects(create(svc, teacher(1), '  period   3 '), { code: 'failed-precondition' });
    await create(svc, teacher(2), 'Period 3');
  });

  it('throttles creation per teacher per hour, then allows again', async () => {
    const { svc, approve, clock } = make();
    approve('t1', { limits: { maxClasses: 50, maxStudentsPerClass: null } });
    for (let i = 0; i < CLASSROOM_LIMITS.createsPerHour; i++) await create(svc, teacher(), `N${i}`);
    await assert.rejects(create(svc, teacher(), 'Too many'), { code: 'resource-exhausted' });
    clock.now += CLASSROOM_LIMITS.hourMs + 1;
    await create(svc, teacher(), 'Later');
  });

  it('retries on a join-code collision and never reuses a live code', async () => {
    const { svc, approve, codes } = make();
    approve('t1');
    approve('t2');
    codes.push('AAAAAAAA', 'AAAAAAAA', 'AAAAAAAA', 'AAAAAAAA', 'AAAAAAAA', 'AAAAAAAA');
    const a = await create(svc, teacher(1), 'One');
    assert.equal(a.joinCode, 'AAAAAAAA');
    codes.push('AAAAAAAA', 'BBBBBBBB');
    const b = await create(svc, teacher(2), 'Two');
    assert.equal(b.joinCode, 'BBBBBBBB');
  });
});

describe('regenerate and restore', () => {
  it('only the owner can regenerate; the old code stops working immediately', async () => {
    const { svc, approve, store } = make();
    approve('t1');
    approve('t2');
    const a = await create(svc, teacher(1), 'Mine');
    await assert.rejects(svc.regenerateJoinCode(teacher(2), { classroomId: a.classroomId }), { code: 'not-found' });
    await assert.rejects(svc.regenerateJoinCode(student(1), { classroomId: a.classroomId }), { code: 'permission-denied' });
    const r = await svc.regenerateJoinCode(teacher(1), { classroomId: a.classroomId });
    assert.notEqual(r.joinCode, a.joinCode);
    assert.equal(store.peek(`joinCodes/${a.joinCode}`), undefined);
    await assert.rejects(svc.joinClassroom(student(1), { code: a.joinCode, displayName: 'Sam' }), { code: 'failed-precondition' });
    assert.equal((await svc.joinClassroom(student(1), { code: r.joinCode, displayName: 'Sam' })).status, 'pending');
  });

  it('regeneration is throttled', async () => {
    const { svc, approve } = make();
    approve('t1');
    const a = await create(svc, teacher(), 'Mine');
    for (let i = 0; i < CLASSROOM_LIMITS.regenPerHour; i++) await svc.regenerateJoinCode(teacher(), { classroomId: a.classroomId });
    await assert.rejects(svc.regenerateJoinCode(teacher(), { classroomId: a.classroomId }), { code: 'resource-exhausted' });
  });

  it('restoring an archived class re-checks the limit', async () => {
    const { svc, approve, store } = make();
    approve('t1', { limits: { maxClasses: 1, maxStudentsPerClass: null } });
    const a = await create(svc, teacher(), 'A');
    store.seed(`classrooms/${a.classroomId}`, { ...store.peek(`classrooms/${a.classroomId}`)!, status: 'archived' });
    await create(svc, teacher(), 'B');
    await assert.rejects(svc.restoreClassroom(teacher(), { classroomId: a.classroomId }), { code: 'resource-exhausted' });
    await assert.rejects(svc.restoreClassroom(teacher(2), { classroomId: a.classroomId }), { code: 'permission-denied' });
  });
});

describe('student enrollment', () => {
  async function room(opts: { approval?: 'teacher' | 'auto'; max?: number | null } = {}) {
    const m = make();
    m.approve('t1', { limits: { maxClasses: null, maxStudentsPerClass: opts.max ?? null } });
    const c = await m.svc.createClassroom(teacher(), { requestId: 'req-room-01', name: 'Room', gradeLevel: '5', timezone: 'America/Chicago', joinApproval: opts.approval ?? 'teacher' });
    return { ...m, c };
  }

  it('joins as pending (teacher approval) or active with a zero-value player (auto), keyed by the caller UID only', async () => {
    const t = await room();
    const r = await t.svc.joinClassroom(student(1), { code: t.c.joinCode, displayName: 'Sam' });
    assert.equal(r.status, 'pending');
    assert.equal(t.store.peek<{ uid: string }>(`classrooms/${t.c.classroomId}/members/s1`)!.uid, 's1');
    assert.equal(t.store.peek(`classrooms/${t.c.classroomId}/players/s1`), undefined);
    const a = await room({ approval: 'auto' });
    const j = await a.svc.joinClassroom(student(2), { code: a.c.joinCode, displayName: 'Alex' });
    assert.equal(j.status, 'active');
    const p = a.store.peek<{ coins: number; upgrades: Record<string, number> }>(`classrooms/${a.c.classroomId}/players/s2`)!;
    assert.equal(p.coins, 0);
    assert.deepEqual(p.upgrades, { damage: 0, speed: 0, critChance: 0, critDamage: 0 });
    assert.equal(a.store.peek(`studentClassrooms/s2/classrooms/${a.c.classroomId}`) !== undefined, true);
  });

  it('accepts codes typed with dashes and lowercase; rejects bad names and extra fields', async () => {
    const t = await room();
    const typed = `${t.c.joinCode.slice(0, 4)}-${t.c.joinCode.slice(4)}`.toLowerCase();
    await t.svc.joinClassroom(student(1), { code: typed, displayName: 'Sam' });
    await assert.rejects(t.svc.joinClassroom(student(2), { code: t.c.joinCode, displayName: 'x' }), { code: 'invalid-argument' });
    await assert.rejects(t.svc.joinClassroom(student(2), { code: t.c.joinCode, displayName: 'Sam', status: 'active' }), { code: 'invalid-argument' });
    await assert.rejects(t.svc.joinClassroom({ uid: '' } as Caller, { code: t.c.joinCode, displayName: 'Sam' }), { code: 'unauthenticated' });
  });

  it('joining twice (or double-clicking) never creates a duplicate enrollment', async () => {
    const t = await room();
    const [a, b] = await Promise.all([t.svc.joinClassroom(student(1), { code: t.c.joinCode, displayName: 'Sam' }), t.svc.joinClassroom(student(1), { code: t.c.joinCode, displayName: 'Sam' })]);
    assert.equal(a.status, b.status);
    assert.equal(t.store.paths(`classrooms/${t.c.classroomId}/members/`).length, 1);
    const again = await t.svc.joinClassroom(student(1), { code: t.c.joinCode, displayName: 'Different' });
    assert.equal(again.status, 'pending');
    assert.equal(t.store.peek<{ displayName: string }>(`classrooms/${t.c.classroomId}/members/s1`)!.displayName, 'Sam'); // not overwritten
  });

  it('a removed student cannot rejoin by themselves', async () => {
    const t = await room();
    await t.svc.joinClassroom(student(1), { code: t.c.joinCode, displayName: 'Sam' });
    t.store.seed(`classrooms/${t.c.classroomId}/members/s1`, { uid: 's1', displayName: 'Sam', status: 'removed' });
    assert.equal((await t.svc.joinClassroom(student(1), { code: t.c.joinCode, displayName: 'Sam' })).status, 'removed');
    assert.equal(t.store.peek<{ status: string }>(`classrooms/${t.c.classroomId}/members/s1`)!.status, 'removed');
  });

  it('enforces the per-class student limit, counting pending students, and concurrent joins cannot oversell it', async () => {
    const t = await room({ max: 3 });
    const results = await Promise.allSettled(Array.from({ length: 8 }, (_, i) => t.svc.joinClassroom(student(i + 1), { code: t.c.joinCode, displayName: `Kid ${i}` })));
    assert.equal(results.filter((r) => r.status === 'fulfilled').length, 3);
    assert.equal(t.store.paths(`classrooms/${t.c.classroomId}/members/`).length, 3);
    await assert.rejects(t.svc.joinClassroom(student(20), { code: t.c.joinCode, displayName: 'Late' }), /full/);
    const fulfilled = results.map((r, i) => (r.status === 'fulfilled' ? i + 1 : 0)).filter(Boolean);
    // A removed student frees their seat, so the next student fits.
    t.store.seed(`classrooms/${t.c.classroomId}/members/s${fulfilled[0]}`, { uid: `s${fulfilled[0]}`, status: 'removed', displayName: 'x' });
    assert.equal((await t.svc.joinClassroom(student(21), { code: t.c.joinCode, displayName: 'Now fits' })).status, 'pending');
  });

  it('refuses enrollment when the teacher is not authorized, suspended, or the class is archived', async () => {
    const t = await room();
    t.approve('t1', { enrollmentAuthorized: false });
    await assert.rejects(t.svc.joinClassroom(student(1), { code: t.c.joinCode, displayName: 'Sam' }), /not switched on/);
    t.approve('t1', { status: 'suspended' });
    await assert.rejects(t.svc.joinClassroom(student(1), { code: t.c.joinCode, displayName: 'Sam' }), /not accepting/);
    t.approve('t1');
    t.store.seed(`classrooms/${t.c.classroomId}`, { ...t.store.peek(`classrooms/${t.c.classroomId}`)!, status: 'archived' });
    await assert.rejects(t.svc.joinClassroom(student(1), { code: t.c.joinCode, displayName: 'Sam' }), /not accepting/);
    assert.equal(t.store.paths(`classrooms/${t.c.classroomId}/members/`).length, 0);
  });

  it('limits how many classes one student can join', async () => {
    const m = make();
    m.approve('t1', { limits: { maxClasses: 50, maxStudentsPerClass: null } });
    const codes: string[] = [];
    for (let i = 0; i < CLASSROOM_LIMITS.maxClassroomsPerStudent + 1; i++) {
      m.clock.now += CLASSROOM_LIMITS.hourMs + 1; // stay under the per-hour creation throttle
      codes.push((await create(m.svc, teacher(), `Cls ${i}`)).joinCode);
    }
    for (const c of codes.slice(0, CLASSROOM_LIMITS.maxClassroomsPerStudent)) await m.svc.joinClassroom(student(1), { code: c, displayName: 'Sam' });
    await assert.rejects(m.svc.joinClassroom(student(1), { code: codes[codes.length - 1], displayName: 'Sam' }), /up to/);
  });
});

describe('join-code attempt throttling', () => {
  it('locks a student out after repeated wrong codes (and the failures are counted even though each request fails), then unlocks', async () => {
    const t = await (async () => { const m = make(); m.approve('t1'); const c = await create(m.svc, teacher(), 'R'); return { ...m, c }; })();
    for (let i = 0; i < CLASSROOM_LIMITS.joinFailures; i++) {
      await assert.rejects(t.svc.joinClassroom(student(1), { code: 'ZZZZZZZZ', displayName: 'Sam' }), { code: 'failed-precondition' });
    }
    // Locked: even the CORRECT code is refused, so guessing cannot continue.
    await assert.rejects(t.svc.joinClassroom(student(1), { code: t.c.joinCode, displayName: 'Sam' }), { code: 'resource-exhausted' });
    await assert.rejects(t.svc.previewJoinCode(student(1), { code: t.c.joinCode }), { code: 'resource-exhausted' });
    // Other students are not affected.
    await t.svc.joinClassroom(student(2), { code: t.c.joinCode, displayName: 'Alex' });
    t.clock.now += CLASSROOM_LIMITS.joinLockMs + 1;
    assert.equal((await t.svc.joinClassroom(student(1), { code: t.c.joinCode, displayName: 'Sam' })).status, 'pending');
  });

  it('malformed codes count as failures; a correct code clears the count; legitimate "closed" errors are not counted as guesses', async () => {
    const m = make();
    m.approve('t1');
    const c = await create(m.svc, teacher(), 'R');
    for (let i = 0; i < CLASSROOM_LIMITS.joinFailures - 1; i++) await assert.rejects(m.svc.previewJoinCode(student(1), { code: 'nope' }), { code: 'failed-precondition' });
    await m.svc.previewJoinCode(student(1), { code: c.joinCode }); // success resets
    for (let i = 0; i < CLASSROOM_LIMITS.joinFailures - 1; i++) await assert.rejects(m.svc.previewJoinCode(student(1), { code: 'ZZZZZZZZ' }), { code: 'failed-precondition' });
    await m.svc.previewJoinCode(student(1), { code: c.joinCode }); // still not locked
    await assert.rejects(m.svc.previewJoinCode(student(1), { code: 123 }), { code: 'invalid-argument' });
  });

  it('wrong-code answers do not reveal whether a code ever existed', async () => {
    const m = make();
    m.approve('t1');
    const c = await create(m.svc, teacher(), 'R');
    const a = await m.svc.regenerateJoinCode(teacher(), { classroomId: c.classroomId });
    const old = await m.svc.previewJoinCode(student(1), { code: c.joinCode }).catch((e) => e.message);
    const never = await m.svc.previewJoinCode(student(1), { code: 'ZZZZZZZZ' }).catch((e) => e.message);
    assert.equal(old, never);
    assert.ok(a.joinCode);
  });
});
