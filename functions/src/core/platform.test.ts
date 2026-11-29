import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { PlatformService } from './platform';
import { MemoryStore } from './store';
import { setup, TEACHER } from './harness';
import type { Caller } from './service';

const google = (uid: string, email: string): Caller => ({ uid, email, emailVerified: true, provider: 'google.com' });
const ADMIN = google('admin1', 'owner@example.org');
const reg = { schoolName: 'Test Middle School', organizationType: 'public-school' as const };

function make() {
  const store = new MemoryStore();
  const clock = { now: Date.UTC(2026, 0, 5, 15) };
  let n = 0;
  const svc = new PlatformService({ store, clock: async () => clock.now, newId: () => `id${++n}` });
  store.seed('platformAdmins/owner@example.org', { createdBy: 'console' });
  return { store, clock, svc };
}

describe('teacher registration', () => {
  it('a Google email alone does not grant teacher privileges: new requests are pending', async () => {
    const { svc, store } = make();
    const r = await svc.registerTeacher(google('t1', 'new@school.org'), reg);
    assert.equal(r.status, 'pending');
    assert.equal(r.active, false);
    assert.equal(store.peek<{ status: string }>('teacherAccounts/t1')!.status, 'pending');
    assert.equal((await svc.myTeacherStatus(google('t1', 'new@school.org'))).active, false);
  });

  it('refuses anonymous, unverified and non-Google callers', async () => {
    const { svc } = make();
    await assert.rejects(svc.registerTeacher({ uid: 'a', provider: 'anonymous' }, reg), { code: 'permission-denied' });
    await assert.rejects(svc.registerTeacher({ uid: 'a', email: 'a@b.org', emailVerified: false, provider: 'google.com' }, reg), { code: 'permission-denied' });
    await assert.rejects(svc.registerTeacher({ uid: '' } as Caller, reg), { code: 'unauthenticated' });
  });

  it('rejects unknown fields (no smuggled status, plan or role) and bad input', async () => {
    const { svc } = make();
    const c = google('t1', 'a@school.org');
    for (const extra of [{ status: 'approved' }, { plan: 'school' }, { role: 'admin' }]) {
      await assert.rejects(svc.registerTeacher(c, { ...reg, ...extra } as never), { code: 'invalid-argument' });
    }
    await assert.rejects(svc.registerTeacher(c, { ...reg, schoolName: '' }), { code: 'invalid-argument' });
    await assert.rejects(svc.registerTeacher(c, { ...reg, organizationType: 'x' as never }), { code: 'invalid-argument' });
    await assert.rejects(svc.registerTeacher(c, { ...reg, schoolName: 'x'.repeat(500) }), { code: 'invalid-argument' });
  });

  it('registering twice is idempotent and never reopens a rejected account', async () => {
    const { svc, store } = make();
    const c = google('t1', 'a@school.org');
    await svc.registerTeacher(c, reg);
    await svc.registerTeacher(c, reg);
    assert.equal(store.paths('teacherAccounts/').length, 1);
    await svc.adminSetTeacherStatus(ADMIN, { targetUid: 't1', status: 'rejected', reason: 'unknown school' });
    const again = await svc.registerTeacher(c, reg);
    assert.equal(again.status, 'rejected');
    assert.equal(again.active, false);
  });

  it('closed registration and the daily cap refuse new requests', async () => {
    const { svc, clock } = make();
    await svc.adminSetSettings(ADMIN, { maxRegistrationsPerDay: 2 });
    await svc.registerTeacher(google('t1', 'a@s.org'), reg);
    await svc.registerTeacher(google('t2', 'b@s.org'), reg);
    await assert.rejects(svc.registerTeacher(google('t3', 'c@s.org'), reg), { code: 'resource-exhausted' });
    clock.now += 25 * 3600 * 1000; // the next day the counter resets
    await svc.registerTeacher(google('t3', 'c@s.org'), reg);
    await svc.adminSetSettings(ADMIN, { registrationOpen: false });
    await assert.rejects(svc.registerTeacher(google('t4', 'd@s.org'), reg), { code: 'failed-precondition' });
  });

  it('legacy allowlisted teachers are preserved as approved, with all features', async () => {
    const { svc, store } = make();
    store.seed('teacherAllowlist/old@school.org', { addedBy: 'console' });
    const s = await svc.myTeacherStatus(google('old1', 'Old@School.org'));
    assert.equal(s.active, true);
    assert.equal(s.status, 'approved');
    assert.equal(s.account?.plan, 'school');
    assert.equal(store.peek<{ source: string }>('teacherAccounts/old1')!.source, 'allowlist');
  });
});

describe('administrator operations', () => {
  async function pendingTeacher() {
    const m = make();
    await m.svc.registerTeacher(google('t1', 't1@school.org'), reg);
    return m;
  }

  it('only a platform administrator can approve; teachers and strangers cannot (role escalation)', async () => {
    const { svc } = await pendingTeacher();
    const req = { targetUid: 't1', status: 'approved' as const };
    await assert.rejects(svc.adminSetTeacherStatus(google('t1', 't1@school.org'), req), { code: 'permission-denied' }); // self-approval
    await assert.rejects(svc.adminSetTeacherStatus(google('x', 'x@school.org'), req), { code: 'permission-denied' });
    await assert.rejects(svc.adminSetTeacherStatus({ uid: 'admin1', provider: 'anonymous' }, req), { code: 'permission-denied' });
    await assert.rejects(svc.adminSetTeacherStatus({ ...ADMIN, emailVerified: false }, req), { code: 'permission-denied' });
    await assert.rejects(svc.adminListTeachers(google('x', 'x@school.org')), { code: 'permission-denied' });
    await assert.rejects(svc.adminSetSettings(google('t1', 't1@school.org'), { maintenanceMode: true }), { code: 'permission-denied' });
    await assert.rejects(svc.adminSetLimits(google('t1', 't1@school.org'), { targetUid: 't1', plan: 'school' }), { code: 'permission-denied' });
  });

  it('approve, suspend, restore and reject follow valid transitions and are idempotent', async () => {
    const { svc } = await pendingTeacher();
    const set = (status: 'approved' | 'rejected' | 'suspended') => svc.adminSetTeacherStatus(ADMIN, { targetUid: 't1', status });
    await assert.rejects(set('suspended'), { code: 'failed-precondition' }); // pending cannot be suspended
    assert.equal((await set('approved')).status, 'approved');
    assert.equal((await svc.myTeacherStatus(google('t1', 't1@school.org'))).active, true);
    await set('approved'); // idempotent
    await set('suspended');
    const s = await svc.myTeacherStatus(google('t1', 't1@school.org'));
    assert.equal(s.active, false);
    assert.equal(s.status, 'suspended');
    await set('approved'); // restore
    assert.equal((await svc.myTeacherStatus(google('t1', 't1@school.org'))).active, true);
    await assert.rejects(svc.adminSetTeacherStatus(ADMIN, { targetUid: 'nobody', status: 'approved' }), { code: 'not-found' });
  });

  it('administrators cannot change their own teacher status', async () => {
    const { svc } = make();
    await svc.registerTeacher(ADMIN, reg);
    await assert.rejects(svc.adminSetTeacherStatus(ADMIN, { targetUid: 'admin1', status: 'approved' }), { code: 'failed-precondition' });
  });

  it('a suspended legacy teacher loses access even though they are still on the allowlist', async () => {
    const { svc, store } = make();
    store.seed('teacherAllowlist/old@school.org', {});
    const c = google('old1', 'old@school.org');
    await svc.myTeacherStatus(c);
    await svc.adminSetTeacherStatus(ADMIN, { targetUid: 'old1', status: 'suspended', reason: 'left district' });
    assert.equal((await svc.myTeacherStatus(c)).active, false);
  });

  it('every decision writes an audit entry with the actor and no student data; settings changes are logged too', async () => {
    const { svc, store } = await pendingTeacher();
    await svc.adminSetTeacherStatus(ADMIN, { targetUid: 't1', status: 'approved', reason: 'verified by email' });
    await svc.adminSetSettings(ADMIN, { maintenanceMode: true, maintenanceMessage: 'Back soon' });
    await svc.adminSetLimits(ADMIN, { targetUid: 't1', maxClasses: 3 });
    const log = await svc.adminListAudit(ADMIN);
    assert.deepEqual(log.map((e) => e.action).sort(), ['platform.settings', 'teacher.approved', 'teacher.limits']);
    assert.ok(log.every((e) => e.actorUid === 'admin1' && e.actorEmail === 'owner@example.org'));
    assert.equal(store.paths('adminAudit/').length, 3);
    await assert.rejects(svc.adminListAudit(google('t1', 't1@school.org')), { code: 'permission-denied' });
  });

  it('the teacher list is searchable by status, bounded, and exposes no student fields', async () => {
    const { svc } = make();
    for (let i = 0; i < 5; i++) await svc.registerTeacher(google(`t${i}`, `t${i}@s.org`), reg);
    await svc.adminSetTeacherStatus(ADMIN, { targetUid: 't0', status: 'approved' });
    const pending = await svc.adminListTeachers(ADMIN, { status: 'pending' });
    assert.equal(pending.teachers.length, 4);
    const some = await svc.adminListTeachers(ADMIN, { limit: 2 });
    assert.equal(some.teachers.length, 2);
    assert.equal(some.truncated, true);
    await assert.rejects(svc.adminListTeachers(ADMIN, { limit: 10_000 }), { code: 'invalid-argument' });
    await assert.rejects(svc.adminListTeachers(ADMIN, { x: 1 } as never), { code: 'invalid-argument' });
    assert.ok(!('students' in some.teachers[0]) && !('note' in some.teachers[0]));
  });

  it('limit and plan overrides are validated and stored by the server only', async () => {
    const { svc, store } = await pendingTeacher();
    await assert.rejects(svc.adminSetLimits(ADMIN, { targetUid: 't1', maxClasses: -1 }), { code: 'invalid-argument' });
    await assert.rejects(svc.adminSetLimits(ADMIN, { targetUid: 't1', plan: 'gold' as never }), { code: 'invalid-argument' });
    await svc.adminSetLimits(ADMIN, { targetUid: 't1', plan: 'free', maxClasses: 1, maxStudentsPerClass: 30 });
    const a = store.peek<{ plan: string; limits: { maxClasses: number } }>('teacherAccounts/t1')!;
    assert.equal(a.plan, 'free');
    assert.equal(a.limits.maxClasses, 1);
  });
});

describe('game service integration', () => {
  const seedTeacher = (r: ReturnType<typeof setup>) => r.store.seed('teacherAllowlist/teacher@school.org', {});

  it('a suspended teacher can no longer read their classroom campaign, and approval alone (no allowlist) works', async () => {
    const r = setup({ students: 1 });
    r.store.seed('classrooms/c1', { ...(r.store.peek('classrooms/c1') as object), ownerUid: TEACHER.uid });
    seedTeacher(r);
    const sync = () => r.svc.sync(TEACHER, { classroomId: 'c1' });
    await sync();
    r.store.seed(`teacherAccounts/${TEACHER.uid}`, { status: 'suspended' });
    await assert.rejects(sync(), { code: 'permission-denied' });
    r.store.seed('teacherAllowlist/teacher@school.org', {}); // still listed...
    r.store.seed(`teacherAccounts/${TEACHER.uid}`, { status: 'approved' });
    await sync();
  });

  it('maintenance mode pauses student state changes with a friendly message, but not reads', async () => {
    const r = setup({ students: 1 });
    r.store.seed('platform/settings', { maintenanceMode: true, maintenanceMessage: 'Back at 4pm' });
    await assert.rejects(r.correct('u1'), /Back at 4pm/);
    await r.svc.getDaily(r.as('u1'), { classroomId: 'c1', requestId: r.rid() }); // reads still work
    r.store.seed('platform/settings', { maintenanceMode: false });
    const res = await r.correct('u1');
    assert.equal(res.ok, true);
  });
});

describe('school authorization and student enrollment', () => {
  it('new registrations start without enrollment; only an administrator with a signed agreement can authorize, revoke is audited', async () => {
    const { svc, store } = make();
    const t = google('t1', 't1@school.org');
    await svc.registerTeacher(t, reg);
    assert.equal(store.peek<{ enrollmentAuthorized: boolean }>('teacherAccounts/t1')!.enrollmentAuthorized, false);
    const base = { targetUid: 't1', authorized: true, dpaStatus: 'signed' as const, dpaVersion: '2026-draft-1' };
    await assert.rejects(svc.adminSetSchoolAuthorization(t, base), { code: 'permission-denied' }); // a teacher ticking a box is not authorization
    await assert.rejects(svc.adminSetSchoolAuthorization(ADMIN, base), { code: 'failed-precondition' }); // not approved yet
    await svc.adminSetTeacherStatus(ADMIN, { targetUid: 't1', status: 'approved' });
    await assert.rejects(svc.adminSetSchoolAuthorization(ADMIN, { ...base, dpaStatus: 'in-review' }), { code: 'failed-precondition' });
    await assert.rejects(svc.adminSetSchoolAuthorization(ADMIN, { ...base, dpaVersion: '' }), { code: 'invalid-argument' });
    await svc.adminSetSchoolAuthorization(ADMIN, base);
    const a = store.peek<{ enrollmentAuthorized: boolean; schoolAuth: { status: string; dpaVersion: string } }>('teacherAccounts/t1')!;
    assert.equal(a.enrollmentAuthorized, true);
    assert.equal(a.schoolAuth.status, 'authorized');
    await svc.adminSetSchoolAuthorization(ADMIN, { targetUid: 't1', authorized: false, dpaStatus: 'none', reason: 'agreement lapsed' });
    const b = store.peek<{ enrollmentAuthorized: boolean; schoolAuth: { status: string } }>('teacherAccounts/t1')!;
    assert.equal(b.enrollmentAuthorized, false);
    assert.equal(b.schoolAuth.status, 'revoked');
    const actions = (await svc.adminListAudit(ADMIN)).map((e) => e.action);
    assert.ok(actions.includes('school.authorized') && actions.includes('school.revoked'));
  });

  it('pilot (allowlist) teachers keep enrollment', async () => {
    const { svc, store } = make();
    store.seed('teacherAllowlist/old@school.org', {});
    await svc.myTeacherStatus(google('old1', 'old@school.org'));
    assert.equal(store.peek<{ enrollmentAuthorized: boolean }>('teacherAccounts/old1')!.enrollmentAuthorized, true);
  });
});
