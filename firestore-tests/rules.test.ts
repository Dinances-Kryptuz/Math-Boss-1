// Firestore security-rule tests. They need the Firebase emulators:  npm run test:rules
// (this file is NOT part of `npm test`, which must work without Java or the emulators).
import { assertFails, assertSucceeds, initializeTestEnvironment, type RulesTestEnvironment } from '@firebase/rules-unit-testing';
import { collection, deleteDoc, doc, getDoc, getDocs, query, serverTimestamp, setDoc, updateDoc, where, writeBatch } from 'firebase/firestore';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { after, afterEach, before, describe, it } from 'node:test';
import { defaultSettings } from '../src/game/sample';

let env: RulesTestEnvironment;

const google = (email: string) => ({ email, email_verified: true, firebase: { sign_in_provider: 'google.com' } });
const anon = { firebase: { sign_in_provider: 'anonymous' } };
const TEACHER_A = { uid: 'tA', claims: google('a@school.org') };
const TEACHER_B = { uid: 'tB', claims: google('b@school.org') };

const db = (uid: string, claims: object) => env.authenticatedContext(uid, claims).firestore();
const teacherA = () => db(TEACHER_A.uid, TEACHER_A.claims);
const teacherB = () => db(TEACHER_B.uid, TEACHER_B.claims);
const student = (uid: string) => db(uid, anon);

before(async () => {
  env = await initializeTestEnvironment({ projectId: 'demo-math-boss-rules', firestore: { rules: readFileSync('firestore.rules', 'utf8') } });
});
after(async () => env.cleanup());
afterEach(async () => {
  await env.clearFirestore();
});

async function seedAllowlist(...emails: string[]) {
  await env.withSecurityRulesDisabled(async (ctx) => {
    for (const e of emails) await setDoc(doc(ctx.firestore(), 'teacherAllowlist', e), { addedBy: 'console' });
  });
}

const classroomData = (owner: string, code: string, extra: Record<string, unknown> = {}) => ({
  ownerUid: owner,
  name: 'Room 12',
  gradeLevel: '5',
  timezone: 'America/Chicago',
  joinCode: code,
  joinApproval: 'teacher',
  status: 'active',
  settings: defaultSettings(),
  createdAt: serverTimestamp(),
  updatedAt: serverTimestamp(),
  ...extra,
});

// PR #13: classrooms, join codes, memberships and student indexes are created ONLY by trusted Cloud Functions (Admin SDK). In these
// tests `createClassroom` / `requestJoin` therefore SEED data the way the functions would (rules disabled); the `client*` variants try
// the old direct browser writes, which the rules must now refuse.
async function createClassroom(_fs: unknown, owner: string, cid: string, code: string, extra: Record<string, unknown> = {}) {
  await env.withSecurityRulesDisabled(async (ctx) => {
    const fs = ctx.firestore();
    await setDoc(doc(fs, 'classrooms', cid), classroomData(owner, code, extra));
    await setDoc(doc(fs, 'joinCodes', code), { classroomId: cid, ownerUid: owner, classroomName: 'Room 12', joinApproval: (extra.joinApproval as string) ?? 'teacher' });
  });
}

async function requestJoin(_fs: unknown, uid: string, cid: string, code: string, status = 'pending', name = 'Star Fox') {
  await env.withSecurityRulesDisabled(async (ctx) => {
    const fs = ctx.firestore();
    await setDoc(doc(fs, 'classrooms', cid, 'members', uid), { uid, displayName: name, status, joinCode: code, requestedAt: serverTimestamp() });
    await setDoc(doc(fs, 'studentClassrooms', uid, 'classrooms', cid), { classroomId: cid, classroomName: 'Room 12', joinedAt: serverTimestamp() });
    if (status === 'active') {
      await setDoc(doc(fs, 'classrooms', cid, 'players', uid), { uid, nickname: name, coins: 0, lifetimeCoins: 0, upgrades: { damage: 0, speed: 0, critChance: 0, critDamage: 0 }, createdAt: serverTimestamp() });
    }
  });
}

async function clientCreateClassroom(fs: ReturnType<typeof teacherA>, owner: string, cid: string, code: string, extra: Record<string, unknown> = {}) {
  const b = writeBatch(fs);
  b.set(doc(fs, 'classrooms', cid), classroomData(owner, code, extra));
  b.set(doc(fs, 'joinCodes', code), { classroomId: cid, ownerUid: owner, classroomName: 'Room 12', joinApproval: (extra.joinApproval as string) ?? 'teacher' });
  await b.commit();
}

async function clientRequestJoin(fs: ReturnType<typeof student>, uid: string, cid: string, code: string, status = 'pending', name = 'Star Fox') {
  const b = writeBatch(fs);
  b.set(doc(fs, 'classrooms', cid, 'members', uid), { uid, displayName: name, status, joinCode: code, requestedAt: serverTimestamp() });
  b.set(doc(fs, 'studentClassrooms', uid, 'classrooms', cid), { classroomId: cid, classroomName: 'Room 12', joinedAt: serverTimestamp() });
  await b.commit();
}

async function approve(fs: ReturnType<typeof teacherA>, teacher: string, cid: string, uid: string, name = 'Star Fox') {
  const b = writeBatch(fs);
  b.update(doc(fs, 'classrooms', cid, 'members', uid), { status: 'active', approvedAt: serverTimestamp(), approvedBy: teacher });
  b.set(doc(fs, 'classrooms', cid, 'players', uid), {
    uid,
    nickname: name,
    coins: 0,
    lifetimeCoins: 0,
    upgrades: { damage: 0, speed: 0, critChance: 0, critDamage: 0 },
    createdAt: serverTimestamp(),
  });
  await b.commit();
}

describe('unauthenticated access', () => {
  it('cannot read or write anything protected', async () => {
    await seedAllowlist('a@school.org');
    await createClassroom(teacherA(), 'tA', 'c1', 'ABCD2345');
    const anonDb = env.unauthenticatedContext().firestore();
    await assertFails(getDoc(doc(anonDb, 'classrooms', 'c1')));
    await assertFails(getDoc(doc(anonDb, 'joinCodes', 'ABCD2345')));
    await assertFails(getDocs(collection(anonDb, 'classrooms', 'c1', 'members')));
    await assertFails(setDoc(doc(anonDb, 'classrooms', 'c9'), classroomData('x', 'ZZZZ2222')));
  });
});

describe('teacher roles', () => {
  it('NO client can create a classroom directly: not an allowlisted teacher, not an approved one, not anyone (server function only)', async () => {
    await seedAllowlist('a@school.org');
    await assertFails(clientCreateClassroom(teacherA(), 'tA', 'c1', 'ABCD2345')); // even a legitimate, allowlisted teacher
    await env.withSecurityRulesDisabled(async (ctx) => setDoc(doc(ctx.firestore(), 'teacherAccounts', 'tA'), { uid: 'tA', status: 'approved' }));
    await assertFails(clientCreateClassroom(teacherA(), 'tA', 'c1', 'ABCD2345')); // approved account too
    await assertFails(clientCreateClassroom(db('x', google('x@gmail.com')), 'x', 'c2', 'ABCD2346'));
    await assertFails(clientCreateClassroom(student('s1'), 's1', 'c4', 'ABCD2348'));
    // A bare classroom document with no join code document is refused as well.
    await assertFails(setDoc(doc(teacherA(), 'classrooms', 'c9'), classroomData('tA', 'ABCD2399')));
  });

  it('allowlisted, verified Google teachers keep read access to their own classrooms (existing classes keep working)', async () => {
    await seedAllowlist('a@school.org');
    await createClassroom(null, 'tA', 'c1', 'ABCD2345');
    await assertSucceeds(getDoc(doc(teacherA(), 'classrooms', 'c1')));
    await assertFails(getDoc(doc(db('x', google('x@gmail.com')), 'classrooms', 'c1')));
    await assertFails(getDoc(doc(db('tA2', { ...google('a@school.org'), email_verified: false }), 'classrooms', 'c1')));
    await assertFails(getDoc(doc(db('tA3', { ...anon, email: 'a@school.org', email_verified: true }), 'classrooms', 'c1'))); // right email, wrong provider
  });

  it('the allowlist and teacher flags cannot be written or read by any client', async () => {
    await seedAllowlist('a@school.org');
    await assertFails(setDoc(doc(student('s1'), 'teacherAllowlist', 'kid@x.org'), { ok: true }));
    await assertFails(setDoc(doc(teacherA(), 'teacherAllowlist', 'a2@school.org'), { ok: true }));
    await assertFails(getDoc(doc(teacherA(), 'teacherAllowlist', 'a@school.org')));
    await assertFails(setDoc(doc(student('s1'), 'teacherProfiles', 's1'), { displayName: 'x', email: 'x', updatedAt: serverTimestamp() }));
    await assertSucceeds(setDoc(doc(teacherA(), 'teacherProfiles', 'tA'), { displayName: 'A', email: 'a@school.org', updatedAt: serverTimestamp() }));
    await assertFails(setDoc(doc(teacherA(), 'teacherProfiles', 'tA'), { displayName: 'A', email: 'a@school.org', role: 'admin', updatedAt: serverTimestamp() }));
  });

  it('removing a teacher from the allowlist revokes access to their classrooms', async () => {
    await seedAllowlist('a@school.org');
    await createClassroom(teacherA(), 'tA', 'c1', 'ABCD2345');
    await assertSucceeds(getDoc(doc(teacherA(), 'classrooms', 'c1')));
    await env.withSecurityRulesDisabled(async (ctx) => deleteDoc(doc(ctx.firestore(), 'teacherAllowlist', 'a@school.org')));
    await assertFails(getDoc(doc(teacherA(), 'classrooms', 'c1')));
  });
});

describe('classroom ownership', () => {
  it('teachers create under their own UID only, update only their own, and cannot delete', async () => {
    await seedAllowlist('a@school.org', 'b@school.org');
    await assertFails(clientCreateClassroom(teacherA(), 'tB', 'c9', 'ABCD2399')); // spoofed owner (and creation is server-only anyway)
    await createClassroom(teacherA(), 'tA', 'c1', 'ABCD2345');
    await assertSucceeds(updateDoc(doc(teacherA(), 'classrooms', 'c1'), { name: 'Renamed', updatedAt: serverTimestamp() }));
    await assertFails(updateDoc(doc(teacherB(), 'classrooms', 'c1'), { name: 'Hijack', updatedAt: serverTimestamp() }));
    await assertFails(updateDoc(doc(teacherA(), 'classrooms', 'c1'), { ownerUid: 'tB', updatedAt: serverTimestamp() }));
    await assertFails(updateDoc(doc(teacherA(), 'classrooms', 'c1'), { gradeLevel: '99', updatedAt: serverTimestamp() }));
    await assertFails(deleteDoc(doc(teacherA(), 'classrooms', 'c1')));
  });

  it('teachers list only their own classrooms, and a teacher can own several', async () => {
    await seedAllowlist('a@school.org', 'b@school.org');
    await createClassroom(teacherA(), 'tA', 'c1', 'ABCD2345');
    await createClassroom(teacherA(), 'tA', 'c2', 'ABCD2346');
    await createClassroom(teacherB(), 'tB', 'c3', 'ABCD2347');
    const mine = await assertSucceeds(getDocs(query(collection(teacherA(), 'classrooms'), where('ownerUid', '==', 'tA'))));
    assert.equal(mine.size, 2);
    await assertFails(getDocs(query(collection(teacherA(), 'classrooms'), where('ownerUid', '==', 'tB'))));
    await assertFails(getDocs(collection(teacherA(), 'classrooms'))); // unscoped listing
  });

  it('a join code cannot be claimed twice', async () => {
    await seedAllowlist('a@school.org', 'b@school.org');
    await createClassroom(teacherA(), 'tA', 'c1', 'ABCD2345');
    await assertFails(clientCreateClassroom(teacherB(), 'tB', 'c2', 'ABCD2345'));
    await assertFails(setDoc(doc(teacherB(), 'joinCodes', 'ABCD2345'), { classroomId: 'c2', ownerUid: 'tB', classroomName: 'x', joinApproval: 'teacher' })); // cannot overwrite a live code
  });
});

describe('student joining and membership', () => {
  async function setup(extra: Record<string, unknown> = {}) {
    await seedAllowlist('a@school.org', 'b@school.org');
    await createClassroom(teacherA(), 'tA', 'c1', 'ABCD2345', extra);
  }

  it('no client can read join codes at all (no guessing by lookup); the server preview/join functions are throttled instead', async () => {
    await setup();
    await assertFails(getDoc(doc(student('s1'), 'joinCodes', 'ABCD2345')));
    await assertFails(getDoc(doc(student('s1'), 'joinCodes', 'WRONG222')));
    await assertFails(getDocs(collection(student('s1'), 'joinCodes')));
    await assertFails(getDoc(doc(teacherA(), 'joinCodes', 'ABCD2345'))); // teachers see their code on the classroom document instead
  });

  it('server-only enrollment bookkeeping is invisible and unwritable', async () => {
    await setup();
    await env.withSecurityRulesDisabled(async (ctx) => {
      await setDoc(doc(ctx.firestore(), 'joinAttempts', 's1'), { failures: 3 });
      await setDoc(doc(ctx.firestore(), 'classrooms', 'c1', 'serverOnly', 'enrollment'), { v: 1 });
    });
    for (const d of [['joinAttempts', 's1'], ['classrooms', 'c1', 'serverOnly', 'enrollment']] as const) {
      await assertFails(getDoc(doc(student('s1'), ...(d as [string, string]))));
      await assertFails(setDoc(doc(student('s1'), ...(d as [string, string])), { failures: 0 }));
      await assertFails(setDoc(doc(teacherA(), ...(d as [string, string])), { failures: 0 }));
    }
  });

  it('students cannot create a membership directly, with any code, status or UID (only mbJoinClassroom can)', async () => {
    await setup();
    await assertFails(clientRequestJoin(student('s1'), 's1', 'c1', 'ABCD2345')); // even the real code
    await assertFails(clientRequestJoin(student('s2'), 's2', 'c1', 'WRONG222'));
    await assertFails(clientRequestJoin(student('s3'), 's2', 'c1', 'ABCD2345')); // impersonating another UID
    await assertFails(clientRequestJoin(student('s4'), 's4', 'c1', 'ABCD2345', 'active')); // self-approval
    await assertFails(setDoc(doc(student('s5'), 'studentClassrooms', 's5', 'classrooms', 'c1'), { classroomId: 'c1', classroomName: 'x', joinedAt: serverTimestamp() }));
    await assertFails(setDoc(doc(teacherA(), 'classrooms', 'c1', 'members', 's6'), { uid: 's6', displayName: 'Kid', status: 'active', joinCode: 'ABCD2345', requestedAt: serverTimestamp() })); // not even the teacher
    await requestJoin(student('s1'), 's1', 'c1', 'ABCD2345'); // server-made membership
    await assertFails(clientRequestJoin(student('s1'), 's1', 'c1', 'ABCD2345')); // cannot overwrite an existing membership
  });

  it('a pending student cannot read the classroom or other students; they can read their own membership', async () => {
    await setup();
    await requestJoin(student('s1'), 's1', 'c1', 'ABCD2345');
    await requestJoin(student('s2'), 's2', 'c1', 'ABCD2345', 'pending', 'Moon Cat');
    await assertFails(getDoc(doc(student('s1'), 'classrooms', 'c1')));
    await assertSucceeds(getDoc(doc(student('s1'), 'classrooms', 'c1', 'members', 's1')));
    await assertFails(getDoc(doc(student('s1'), 'classrooms', 'c1', 'members', 's2')));
    await assertFails(getDocs(collection(student('s1'), 'classrooms', 'c1', 'members')));
  });

  it('students cannot approve themselves or change membership', async () => {
    await setup();
    await requestJoin(student('s1'), 's1', 'c1', 'ABCD2345');
    await assertFails(updateDoc(doc(student('s1'), 'classrooms', 'c1', 'members', 's1'), { status: 'active', approvedAt: serverTimestamp(), approvedBy: 's1' }));
    await assertFails(deleteDoc(doc(student('s1'), 'classrooms', 'c1', 'members', 's1')));
  });

  it('only the owning teacher can approve; approval creates a zero-value player and unlocks the classroom', async () => {
    await setup();
    await requestJoin(student('s1'), 's1', 'c1', 'ABCD2345');
    await assertFails(approve(teacherB(), 'tB', 'c1', 's1')); // another teacher
    await assertSucceeds(approve(teacherA(), 'tA', 'c1', 's1'));
    await assertSucceeds(getDoc(doc(student('s1'), 'classrooms', 'c1')));
    await assertSucceeds(getDoc(doc(student('s1'), 'classrooms', 'c1', 'players', 's1')));
    const roster = await assertSucceeds(getDocs(collection(teacherA(), 'classrooms', 'c1', 'members')));
    assert.equal(roster.size, 1);
  });

  it('auto-approve students (admitted by the server) cannot touch their zero-value player, and cannot create one with coins', async () => {
    await setup({ joinApproval: 'auto' });
    await requestJoin(student('s1'), 's1', 'c1', 'ABCD2345', 'active'); // what mbJoinClassroom writes
    const s1 = student('s1');
    await assertSucceeds(getDoc(doc(s1, 'classrooms', 'c1')));
    await assertSucceeds(getDoc(doc(s1, 'classrooms', 'c1', 'players', 's1')));
    await assertFails(updateDoc(doc(s1, 'classrooms', 'c1', 'players', 's1'), { coins: 500 }));
    // Direct creation of a membership + a player with coins is refused (the membership create alone is already denied).
    const s2 = student('s2');
    const bad = writeBatch(s2);
    bad.set(doc(s2, 'classrooms', 'c1', 'members', 's2'), { uid: 's2', displayName: 'Moon Cat', status: 'active', joinCode: 'ABCD2345', requestedAt: serverTimestamp() });
    bad.set(doc(s2, 'classrooms', 'c1', 'players', 's2'), { uid: 's2', nickname: 'Moon Cat', coins: 500, lifetimeCoins: 500, upgrades: { damage: 0, speed: 0, critChance: 0, critDamage: 0 }, createdAt: serverTimestamp() });
    await assertFails(bad.commit());
  });

  it('a teacher may archive a class directly, but cannot un-archive it (class limit) or change the join code (throttle) from the browser', async () => {
    await setup();
    await assertSucceeds(updateDoc(doc(teacherA(), 'classrooms', 'c1'), { status: 'archived', updatedAt: serverTimestamp() }));
    await assertFails(updateDoc(doc(teacherA(), 'classrooms', 'c1'), { status: 'active', updatedAt: serverTimestamp() })); // restore = mbRestoreClassroom
    await assertSucceeds(updateDoc(doc(teacherA(), 'classrooms', 'c1'), { name: 'Renamed while archived', updatedAt: serverTimestamp() }));
  });

  it('a teacher cannot rotate, create or delete join codes directly (mbRegenerateJoinCode is throttled and atomic)', async () => {
    await setup();
    const t = teacherA();
    await assertFails(updateDoc(doc(t, 'classrooms', 'c1'), { joinCode: 'NEWC2345', updatedAt: serverTimestamp() }));
    await assertFails(setDoc(doc(t, 'joinCodes', 'NEWC2345'), { classroomId: 'c1', ownerUid: 'tA', classroomName: 'Room 12', joinApproval: 'teacher' }));
    await assertFails(deleteDoc(doc(t, 'joinCodes', 'ABCD2345')));
    // The label copy used by the join screen can still follow a rename (same code, same owner).
    const b = writeBatch(t);
    b.update(doc(t, 'classrooms', 'c1'), { name: 'Room 13', updatedAt: serverTimestamp() });
    b.update(doc(t, 'joinCodes', 'ABCD2345'), { classroomName: 'Room 13' });
    await assertSucceeds(b.commit());
  });

  it('a student can find their own classroom list but not anyone else\'s', async () => {
    await setup();
    await requestJoin(student('s1'), 's1', 'c1', 'ABCD2345');
    const mine = await assertSucceeds(getDocs(collection(student('s1'), 'studentClassrooms', 's1', 'classrooms')));
    assert.equal(mine.size, 1);
    await assertFails(getDocs(collection(student('s2'), 'studentClassrooms', 's1', 'classrooms')));
    await assertFails(setDoc(doc(student('s2'), 'studentClassrooms', 's2', 'classrooms', 'c1'), { classroomId: 'c1', classroomName: 'x', joinedAt: serverTimestamp() }));
  });
});

describe('authoritative data cannot be changed by clients', () => {
  async function approved() {
    await seedAllowlist('a@school.org');
    await createClassroom(teacherA(), 'tA', 'c1', 'ABCD2345');
    await requestJoin(student('s1'), 's1', 'c1', 'ABCD2345');
    await approve(teacherA(), 'tA', 'c1', 's1');
  }

  it('students cannot award themselves coins, upgrades, or write combat state', async () => {
    await approved();
    const p = doc(student('s1'), 'classrooms', 'c1', 'players', 's1');
    await assertFails(updateDoc(p, { coins: 9999 }));
    await assertFails(updateDoc(p, { 'upgrades.damage': 5 }));
    await assertFails(setDoc(p, { uid: 's1', nickname: 'Star Fox', coins: 9999, lifetimeCoins: 0, upgrades: { damage: 0, speed: 0, critChance: 0, critDamage: 0 }, createdAt: serverTimestamp() }));
    await assertFails(setDoc(doc(student('s1'), 'classrooms', 'c1', 'battle', 'current'), { bossHp: 0, castleHp: 1e9 }));
  });

  it('teachers cannot edit coins either (a trusted backend will, later)', async () => {
    await approved();
    await assertFails(updateDoc(doc(teacherA(), 'classrooms', 'c1', 'players', 's1'), { coins: 100 }));
    await assertFails(setDoc(doc(teacherA(), 'classrooms', 'c1', 'battle', 'current'), { bossHp: 0 }));
  });

  it('a new player document cannot start with coins or upgrades', async () => {
    await seedAllowlist('a@school.org');
    await createClassroom(teacherA(), 'tA', 'c1', 'ABCD2345');
    await requestJoin(student('s1'), 's1', 'c1', 'ABCD2345');
    const t = teacherA();
    const b = writeBatch(t);
    b.update(doc(t, 'classrooms', 'c1', 'members', 's1'), { status: 'active', approvedAt: serverTimestamp(), approvedBy: 'tA' });
    b.set(doc(t, 'classrooms', 'c1', 'players', 's1'), { uid: 's1', nickname: 'Star Fox', coins: 50, lifetimeCoins: 50, upgrades: { damage: 0, speed: 0, critChance: 0, critDamage: 0 }, createdAt: serverTimestamp() });
    await assertFails(b.commit());
  });
});

describe('cross-classroom isolation', () => {
  it('members of one classroom and other teachers see nothing of another classroom', async () => {
    await seedAllowlist('a@school.org', 'b@school.org');
    await createClassroom(teacherA(), 'tA', 'c1', 'ABCD2345');
    await createClassroom(teacherB(), 'tB', 'c2', 'ABCD2346');
    await requestJoin(student('s1'), 's1', 'c1', 'ABCD2345');
    await approve(teacherA(), 'tA', 'c1', 's1');
    await requestJoin(student('s2'), 's2', 'c2', 'ABCD2346', 'pending', 'Moon Cat');
    await approve(teacherB(), 'tB', 'c2', 's2', 'Moon Cat');

    await assertSucceeds(getDoc(doc(student('s1'), 'classrooms', 'c1')));
    await assertFails(getDoc(doc(student('s1'), 'classrooms', 'c2')));
    await assertFails(getDoc(doc(student('s1'), 'classrooms', 'c2', 'players', 's2')));
    await assertFails(getDoc(doc(student('s1'), 'classrooms', 'c1', 'players', 's2')));
    await assertFails(getDocs(collection(teacherA(), 'classrooms', 'c2', 'members')));
    await assertFails(getDocs(collection(teacherA(), 'classrooms', 'c2', 'players')));
    await assertFails(approve(teacherA(), 'tA', 'c2', 's2'));
    // a student cannot enrol in classroom 2 using classroom 1's code
    await assertFails(clientRequestJoin(student('s3'), 's3', 'c2', 'ABCD2345'));
  });
});

describe('student privacy and role separation', () => {
  async function twoStudents() {
    await seedAllowlist('a@school.org');
    await createClassroom(teacherA(), 'tA', 'c1', 'ABCD2345');
    await requestJoin(student('s1'), 's1', 'c1', 'ABCD2345');
    await requestJoin(student('s2'), 's2', 'c1', 'ABCD2345', 'pending', 'Moon Cat');
    await approve(teacherA(), 'tA', 'c1', 's1');
    await approve(teacherA(), 'tA', 'c1', 's2', 'Moon Cat');
    await setDoc(doc(teacherA(), 'teacherProfiles', 'tA'), { displayName: 'A', email: 'a@school.org', updatedAt: serverTimestamp() });
  }

  it('an approved student sees only their own records, never the roster, classmates, or teacher data', async () => {
    await twoStudents();
    const s1 = student('s1');
    await assertSucceeds(getDoc(doc(s1, 'classrooms', 'c1', 'members', 's1')));
    await assertSucceeds(getDoc(doc(s1, 'classrooms', 'c1', 'players', 's1')));
    await assertFails(getDoc(doc(s1, 'classrooms', 'c1', 'members', 's2')));
    await assertFails(getDoc(doc(s1, 'classrooms', 'c1', 'players', 's2')));
    await assertFails(getDocs(collection(s1, 'classrooms', 'c1', 'members')));
    await assertFails(getDocs(collection(s1, 'classrooms', 'c1', 'players')));
    await assertFails(getDoc(doc(s1, 'teacherProfiles', 'tA')));
    await assertFails(getDocs(query(collection(s1, 'classrooms'), where('ownerUid', '==', 'tA'))));
  });

  it('students cannot edit classroom settings, rosters or join codes (teacher-only operations)', async () => {
    await twoStudents();
    const s1 = student('s1');
    await assertFails(updateDoc(doc(s1, 'classrooms', 'c1'), { name: 'Mine now', updatedAt: serverTimestamp() }));
    await assertFails(updateDoc(doc(s1, 'classrooms', 'c1', 'members', 's2'), { status: 'removed', approvedAt: serverTimestamp(), approvedBy: 's1' }));
    await assertFails(deleteDoc(doc(s1, 'classrooms', 'c1', 'players', 's2')));
    await assertFails(updateDoc(doc(s1, 'joinCodes', 'ABCD2345'), { classroomName: 'x' }));
    await assertFails(deleteDoc(doc(s1, 'joinCodes', 'ABCD2345')));
  });
});

describe('multiplayer authoritative state (PR #6)', () => {
  async function classroomWithStudent() {
    await seedAllowlist('a@school.org');
    await createClassroom(teacherA(), 'tA', 'c1', 'ABCD2345');
    await requestJoin(student('s1'), 's1', 'c1', 'ABCD2345');
    await approve(teacherA(), 'tA', 'c1', 's1');
    await env.withSecurityRulesDisabled(async (ctx) => {
      const adm = ctx.firestore();
      await setDoc(doc(adm, 'classrooms', 'c1', 'battle', 'campaign'), { weekIndex: 1, castleHp: 100 });
      await setDoc(doc(adm, 'classrooms', 'c1', 'serverOnly', 'secrets'), { questionSalt: 'x' });
      await setDoc(doc(adm, 'serverOnly', 'devClock'), { mode: 'fixed', value: 1 });
    });
  }

  it('members and the owning teacher read the shared campaign; outsiders and other teachers cannot', async () => {
    await classroomWithStudent();
    await seedAllowlist('b@school.org');
    await assertSucceeds(getDoc(doc(student('s1'), 'classrooms', 'c1', 'battle', 'campaign')));
    await assertSucceeds(getDoc(doc(teacherA(), 'classrooms', 'c1', 'battle', 'campaign')));
    await assertFails(getDoc(doc(student('outsider'), 'classrooms', 'c1', 'battle', 'campaign')));
    await assertFails(getDoc(doc(teacherB(), 'classrooms', 'c1', 'battle', 'campaign')));
    await assertFails(getDoc(doc(env.unauthenticatedContext().firestore(), 'classrooms', 'c1', 'battle', 'campaign')));
  });

  it('no client (student or teacher) can write the campaign, a player, or server-only documents', async () => {
    await classroomWithStudent();
    for (const db of [student('s1'), teacherA()]) {
      await assertFails(setDoc(doc(db, 'classrooms', 'c1', 'battle', 'campaign'), { weekIndex: 1, castleHp: 1e9 }));
      await assertFails(updateDoc(doc(db, 'classrooms', 'c1', 'battle', 'campaign'), { castleHp: 1e9 }));
      await assertFails(updateDoc(doc(db, 'classrooms', 'c1', 'players', 's1'), { coins: 1e6 }));
      await assertFails(setDoc(doc(db, 'classrooms', 'c1', 'players', 's1'), { uid: 's1', nickname: 'x', coins: 1e6, lifetimeCoins: 0, upgrades: { damage: 99, speed: 0, critChance: 0, critDamage: 0 } }));
      await assertFails(getDoc(doc(db, 'classrooms', 'c1', 'serverOnly', 'secrets')));
      await assertFails(setDoc(doc(db, 'classrooms', 'c1', 'serverOnly', 'secrets'), { questionSalt: 'mine' }));
      await assertFails(getDoc(doc(db, 'serverOnly', 'devClock')));
      await assertFails(setDoc(doc(db, 'serverOnly', 'devClock'), { mode: 'fixed', value: 0 }));
    }
  });

  it("a student can read only their own player document (answers and attempts live there), not a classmate's", async () => {
    await classroomWithStudent();
    await requestJoin(student('s2'), 's2', 'c1', 'ABCD2345', 'pending', 'Moon Cat');
    await approve(teacherA(), 'tA', 'c1', 's2', 'Moon Cat');
    await assertSucceeds(getDoc(doc(student('s1'), 'classrooms', 'c1', 'players', 's1')));
    await assertFails(getDoc(doc(student('s1'), 'classrooms', 'c1', 'players', 's2')));
  });
  it('the private Bonus Question bank is unreadable and unwritable for every client', async () => {
    await classroomWithStudent();
    await env.withSecurityRulesDisabled(async (ctx) => setDoc(doc(ctx.firestore(), 'serverOnly', 'bonusBank'), { questions: [] }));
    for (const db of [student('s1'), teacherA(), env.unauthenticatedContext().firestore()]) {
      await assertFails(getDoc(doc(db, 'serverOnly', 'bonusBank')));
      await assertFails(setDoc(doc(db, 'serverOnly', 'bonusBank'), { questions: [] }));
    }
  });

  it('an ACTIVE student cannot be removed or deleted by a direct client write (only through the trusted function)', async () => {
    await classroomWithStudent();
    const m = doc(teacherA(), 'classrooms', 'c1', 'members', 's1');
    await assertFails(updateDoc(m, { status: 'removed', approvedAt: serverTimestamp(), approvedBy: 'tA' }));
    await assertFails(deleteDoc(m));
    // Restoring/approving is still a client operation.
    await assertSucceeds(updateDoc(m, { status: 'active', approvedAt: serverTimestamp(), approvedBy: 'tA' }));
  });

  it('pending students can still be rejected, and inactive memberships can be deleted, by the owning teacher', async () => {
    await classroomWithStudent();
    await requestJoin(student('s2'), 's2', 'c1', 'ABCD2345', 'pending', 'Moon Cat');
    const m2 = doc(teacherA(), 'classrooms', 'c1', 'members', 's2');
    await assertSucceeds(updateDoc(m2, { status: 'removed', approvedAt: serverTimestamp(), approvedBy: 'tA' }));
    await assertSucceeds(deleteDoc(m2));
  });
});

describe('teacher accounts and platform administration (rules)', () => {
  const seedAccount = async (uid: string, status: string) =>
    env.withSecurityRulesDisabled(async (ctx) => setDoc(doc(ctx.firestore(), 'teacherAccounts', uid), { uid, status }));

  it('an approved account grants teacher access without any allowlist entry', async () => {
    await createClassroom(null, 'tA', 'c1', 'ABCD2345');
    await assertFails(getDoc(doc(teacherA(), 'classrooms', 'c1'))); // Google email alone: nothing
    await seedAccount('tA', 'pending');
    await assertFails(getDoc(doc(teacherA(), 'classrooms', 'c1'))); // pending is not enough
    await seedAccount('tA', 'approved');
    await assertSucceeds(getDoc(doc(teacherA(), 'classrooms', 'c1')));
  });

  it('suspended or rejected accounts lose access even if the legacy allowlist still lists them', async () => {
    await seedAllowlist('a@school.org');
    await createClassroom(teacherA(), 'tA', 'c1', 'ABCD2345');
    await seedAccount('tA', 'suspended');
    await assertFails(getDoc(doc(teacherA(), 'classrooms', 'c1')));
    await assertFails(updateDoc(doc(teacherA(), 'classrooms', 'c1'), { name: 'Nope', updatedAt: serverTimestamp() }));
    await seedAccount('tA', 'rejected');
    await assertFails(getDoc(doc(teacherA(), 'classrooms', 'c1')));
    await seedAccount('tA', 'approved'); // restore
    await assertSucceeds(getDoc(doc(teacherA(), 'classrooms', 'c1')));
  });

  it('nobody can write a teacher account from a client: no self-approval, no role escalation', async () => {
    await assertFails(setDoc(doc(teacherA(), 'teacherAccounts', 'tA'), { uid: 'tA', status: 'approved' }));
    await seedAccount('tA', 'pending');
    await assertFails(updateDoc(doc(teacherA(), 'teacherAccounts', 'tA'), { status: 'approved' }));
    await assertFails(setDoc(doc(student('s1'), 'teacherAccounts', 's1'), { uid: 's1', status: 'approved' }));
    await assertFails(deleteDoc(doc(teacherA(), 'teacherAccounts', 'tA')));
  });

  it('a teacher can read only their own account; accounts cannot be listed', async () => {
    await seedAccount('tA', 'pending');
    await seedAccount('tB', 'approved');
    await assertSucceeds(getDoc(doc(teacherA(), 'teacherAccounts', 'tA')));
    await assertFails(getDoc(doc(teacherA(), 'teacherAccounts', 'tB')));
    await assertFails(getDocs(collection(teacherA(), 'teacherAccounts')));
  });

  it('administrator list, platform settings and the audit log are closed to every client', async () => {
    await env.withSecurityRulesDisabled(async (ctx) => {
      await setDoc(doc(ctx.firestore(), 'platformAdmins', 'a@school.org'), { by: 'console' });
      await setDoc(doc(ctx.firestore(), 'platform', 'settings'), { maintenanceMode: false });
      await setDoc(doc(ctx.firestore(), 'adminAudit', 'x'), { action: 'x' });
    });
    for (const [c, d] of [['platformAdmins', 'a@school.org'], ['platform', 'settings'], ['adminAudit', 'x']] as const) {
      await assertFails(getDoc(doc(teacherA(), c, d)));
      await assertFails(setDoc(doc(teacherA(), c, d), { x: 1 }));
      await assertFails(setDoc(doc(student('s1'), c, d), { x: 1 }));
    }
  });
});

describe('educational activity records (PR #14)', () => {
  const seedActivity = async () => {
    await createClassroom(null, 'tA', 'c1', 'ABCD2345');
    await requestJoin(null, 's1', 'c1', 'ABCD2345', 'active');
    await env.withSecurityRulesDisabled(async (ctx) =>
      setDoc(doc(ctx.firestore(), 'classrooms', 'c1', 'activity', '2026-01-05_s1'), { uid: 's1', date: '2026-01-05', att: 3, cor: 2, fa: 2, fac: 1, bAtt: 0, bCor: 0, bySD: {} }));
  };

  it('nobody can read or write activity directly: not the student, the owning teacher, another teacher, or the public', async () => {
    await seedActivity();
    const who = [student('s1'), teacherA(), teacherB(), db('anon', anon), env.unauthenticatedContext().firestore()];
    for (const c of who) {
      await assertFails(getDoc(doc(c, 'classrooms', 'c1', 'activity', '2026-01-05_s1')));
      await assertFails(getDocs(collection(c, 'classrooms', 'c1', 'activity')));
      await assertFails(setDoc(doc(c, 'classrooms', 'c1', 'activity', '2026-01-05_s1'), { uid: 's1', att: 999 }));
      await assertFails(updateDoc(doc(c, 'classrooms', 'c1', 'activity', '2026-01-05_s1'), { cor: 999 }));
      await assertFails(deleteDoc(doc(c, 'classrooms', 'c1', 'activity', '2026-01-05_s1')));
    }
  });
});
