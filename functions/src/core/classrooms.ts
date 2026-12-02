// Trusted classroom service: classroom creation, join-code management and student enrollment.
//
// Why this exists: these used to be direct browser writes checked only by firestore.rules. Rules cannot count documents, cannot
// throttle, and cannot make "check the limit then write" atomic, so limits and abuse controls could be bypassed. Now:
//   * every create / regenerate / restore / join runs here, in ONE transaction, with the caller's identity from the verified token;
//   * firestore.rules deny the corresponding direct writes (see the PR #13 section of firestore.rules);
//   * contention is deliberate: concurrent creates by one teacher all write the same teacherAccounts document, and concurrent joins to
//     one class all write the same classroom enrollment lock, so Firestore serializes them and each re-checks the limit.
// Failures that must be COUNTED (wrong join codes) are returned from the transaction and thrown afterwards, so the counter commits.
import { createHash } from 'node:crypto';
import { effectiveEntitlements, canAddStudent, canCreateClass, isTeacherActive } from '../../../src/platform/entitlements';
import type { TeacherAccount } from '../../../src/platform/types';
import type { ClassroomInput } from '../../../src/cloud/types';
import { generateJoinCode, normalizeJoinCode, validateClassroomInput, validateDisplayName } from '../../../src/cloud/validation';
import { ServiceError } from './errors';
import { allowlistAccount, platformPath } from './platform';
import type { Caller } from './service';
import type { ClockSource, Doc, DocStore, Tx } from './store';

export const CLASSROOM_LIMITS = {
  /** Classroom creations per teacher per rolling hour (separate from the plan's total class count). */
  createsPerHour: 10,
  /** Join-code regenerations per teacher per rolling hour. */
  regenPerHour: 20,
  /** Wrong join codes per student before a temporary lock, and the length of the window and of the lock. */
  joinFailures: 10,
  joinWindowMs: 15 * 60 * 1000,
  joinLockMs: 15 * 60 * 1000,
  /** A student can belong to this many classrooms (blocks unbounded enrollment spam). */
  maxClassroomsPerStudent: 10,
  hourMs: 3600 * 1000,
  /** Largest classroom the roster scan will count (matches the settlement roster cap). */
  rosterScan: 201,
};

const path = {
  classroom: (cid: string) => `classrooms/${cid}`,
  classrooms: 'classrooms',
  joinCode: (code: string) => `joinCodes/${code}`,
  member: (cid: string, uid: string) => `classrooms/${cid}/members/${uid}`,
  members: (cid: string) => `classrooms/${cid}/members`,
  player: (cid: string, uid: string) => `classrooms/${cid}/players/${uid}`,
  lock: (cid: string) => `classrooms/${cid}/serverOnly/enrollment`,
  mine: (uid: string, cid: string) => `studentClassrooms/${uid}/classrooms/${cid}`,
  mineAll: (uid: string) => `studentClassrooms/${uid}/classrooms`,
  attempts: (uid: string) => `joinAttempts/${uid}`,
};

const REQ_ID = /^[A-Za-z0-9_-]{8,64}$/;
const CID = /^[A-Za-z0-9_-]{1,64}$/;

function keys(req: unknown, allowed: string[]): Record<string, unknown> {
  if (!req || typeof req !== 'object' || Array.isArray(req)) throw new ServiceError('invalid-argument', 'Malformed request.');
  const r = req as Record<string, unknown>;
  for (const k of Object.keys(r)) if (!allowed.includes(k)) throw new ServiceError('invalid-argument', `Unexpected field "${k}".`);
  return r;
}

interface ClassroomDoc extends Doc {
  ownerUid: string;
  name: string;
  status: 'active' | 'archived';
  joinCode: string;
  joinApproval: 'teacher' | 'auto';
}
interface Attempts { windowStart: number; failures: number; lockedUntil: number }

export type JoinResult = { classroomId: string; classroomName: string; status: 'pending' | 'active' | 'removed'; joinApproval?: 'teacher' | 'auto' };

export class ClassroomService {
  constructor(private deps: { store: DocStore; clock: ClockSource; newCode?: () => string }) {}
  private get store() { return this.deps.store; }
  private code() { return (this.deps.newCode ?? (() => generateJoinCode()))(); }

  // ------------------------------------------------------------------ teacher identity, limits
  /** Loads (creating on first sight for pilot teachers) the caller's account, and refuses anyone who is not an active teacher. */
  private async teacher(tx: Tx, caller: Caller, now: number): Promise<{ acct: TeacherAccount; fresh: boolean }> {
    if (!caller?.uid) throw new ServiceError('unauthenticated', 'Please sign in.');
    if (caller.provider !== 'google.com' || caller.emailVerified !== true || !caller.email) throw new ServiceError('permission-denied', 'Sign in with a verified Google account.');
    const email = caller.email.toLowerCase();
    const [acct, listed] = await tx.getMany<Doc>([platformPath.account(caller.uid), platformPath.allowlist(email)]);
    if (!isTeacherActive(acct?.status as never, !!listed)) throw new ServiceError('permission-denied', 'Teacher access is required.');
    if (acct) return { acct: acct as unknown as TeacherAccount, fresh: false };
    return { acct: allowlistAccount(caller.uid, email, now), fresh: true };
  }

  private rate(win: { windowStart: number; count: number } | undefined, now: number, max: number, what: string) {
    const cur = win && now - win.windowStart < CLASSROOM_LIMITS.hourMs ? win : { windowStart: now, count: 0 };
    if (cur.count >= max) throw new ServiceError('resource-exhausted', `Too many ${what} in the last hour. Please wait a while and try again.`);
    return { windowStart: cur.windowStart, count: cur.count + 1 };
  }

  private async freeCode(tx: Tx): Promise<string> {
    const candidates = Array.from({ length: 6 }, () => this.code());
    const taken = await tx.getMany<Doc>(candidates.map(path.joinCode));
    const i = taken.findIndex((t) => !t);
    if (i < 0) throw new ServiceError('aborted', 'Could not allocate a unique join code. Please try again.');
    return candidates[i];
  }

  private async ownedClassroom(tx: Tx, caller: Caller, classroomId: unknown): Promise<{ cid: string; c: ClassroomDoc }> {
    if (typeof classroomId !== 'string' || !CID.test(classroomId)) throw new ServiceError('invalid-argument', 'Invalid classroom.');
    const c = await tx.get<ClassroomDoc>(path.classroom(classroomId));
    // Same answer for "missing" and "someone else's": no information about other teachers' classrooms.
    if (!c || c.ownerUid !== caller.uid) throw new ServiceError('not-found', 'Classroom not found.');
    return { cid: classroomId, c };
  }

  // ------------------------------------------------------------------ teacher operations
  async createClassroom(caller: Caller, req: unknown): Promise<{ classroomId: string; joinCode: string; created: boolean }> {
    const r = keys(req, ['requestId', 'name', 'gradeLevel', 'timezone', 'joinApproval', 'settings']);
    if (typeof r.requestId !== 'string' || !REQ_ID.test(r.requestId)) throw new ServiceError('invalid-argument', 'Invalid request id.');
    if (typeof r.name !== 'string') throw new ServiceError('invalid-argument', 'Give the classroom a name.');
    const checked = validateClassroomInput({ name: r.name, gradeLevel: r.gradeLevel as never, timezone: r.timezone as never, joinApproval: r.joinApproval as never, settings: r.settings as never }, 'America/New_York');
    if (!checked.ok) throw new ServiceError('invalid-argument', checked.error);
    const input: ClassroomInput = checked.value;
    // Deterministic id: a retried request (double click, flaky network) lands on the same document and cannot create a second class.
    const cid = 'c' + createHash('sha256').update(`${caller?.uid}:${r.requestId}`).digest('hex').slice(0, 24);

    return this.store.runTransaction(async (tx) => {
      const now = await this.deps.clock(tx);
      const { acct } = await this.teacher(tx, caller, now);
      const existing = await tx.get<ClassroomDoc>(path.classroom(cid));
      if (existing) {
        if (existing.ownerUid !== caller.uid) throw new ServiceError('permission-denied', 'Invalid request.');
        return { classroomId: cid, joinCode: existing.joinCode, created: false };
      }
      const createRate = this.rate(acct.createRate, now, CLASSROOM_LIMITS.createsPerHour, 'classes created');
      const owned = await tx.list<ClassroomDoc>(path.classrooms, { field: 'ownerUid', equals: caller.uid }, 200);
      const active = owned.filter(([, c]) => c.status === 'active');
      const ent = effectiveEntitlements({ plan: acct.plan, limits: acct.limits });
      const ok = canCreateClass(ent, active.length);
      if (!ok.ok) throw new ServiceError('resource-exhausted', ok.reason);
      const norm = (s: string) => s.trim().toLowerCase().replace(/\s+/g, ' ');
      if (active.some(([, c]) => norm(c.name) === norm(input.name))) throw new ServiceError('failed-precondition', 'You already have an active class with that name.');
      const joinCode = await this.freeCode(tx);
      // Writing the account document is what serializes concurrent creates by the same teacher: each re-reads the count after a conflict.
      tx.set(platformPath.account(caller.uid), { ...acct, createRate, classroomWrites: (acct.classroomWrites ?? 0) + 1, updatedAt: acct.updatedAt } as unknown as Doc);
      tx.set(path.classroom(cid), { ownerUid: caller.uid, name: input.name, gradeLevel: input.gradeLevel, timezone: input.timezone, joinCode, joinApproval: input.joinApproval, status: 'active', settings: input.settings, createdAt: now, updatedAt: now });
      tx.set(path.joinCode(joinCode), { classroomId: cid, ownerUid: caller.uid, classroomName: input.name, joinApproval: input.joinApproval });
      return { classroomId: cid, joinCode, created: true };
    });
  }

  async regenerateJoinCode(caller: Caller, req: unknown): Promise<{ joinCode: string }> {
    const r = keys(req, ['classroomId']);
    return this.store.runTransaction(async (tx) => {
      const now = await this.deps.clock(tx);
      const { acct } = await this.teacher(tx, caller, now);
      const { cid, c } = await this.ownedClassroom(tx, caller, r.classroomId);
      if (c.status !== 'active') throw new ServiceError('failed-precondition', 'Restore the class before changing its code.');
      const codeRate = this.rate(acct.codeRate, now, CLASSROOM_LIMITS.regenPerHour, 'code changes');
      const joinCode = await this.freeCode(tx);
      tx.set(platformPath.account(caller.uid), { ...acct, codeRate, classroomWrites: (acct.classroomWrites ?? 0) + 1 } as unknown as Doc);
      tx.set(path.classroom(cid), { ...c, joinCode, updatedAt: now });
      tx.delete(path.joinCode(c.joinCode));
      tx.set(path.joinCode(joinCode), { classroomId: cid, ownerUid: caller.uid, classroomName: c.name, joinApproval: c.joinApproval });
      return { joinCode };
    });
  }

  /** Un-archiving would bypass the class limit if the browser could do it directly, so it is a server operation that re-checks the limit. */
  async restoreClassroom(caller: Caller, req: unknown): Promise<{ ok: true }> {
    const r = keys(req, ['classroomId']);
    return this.store.runTransaction(async (tx) => {
      const now = await this.deps.clock(tx);
      const { acct } = await this.teacher(tx, caller, now);
      const { cid, c } = await this.ownedClassroom(tx, caller, r.classroomId);
      if (c.status === 'active') return { ok: true as const };
      const owned = await tx.list<ClassroomDoc>(path.classrooms, { field: 'ownerUid', equals: caller.uid }, 200);
      const active = owned.filter(([, x]) => x.status === 'active');
      const ok = canCreateClass(effectiveEntitlements({ plan: acct.plan, limits: acct.limits }), active.length);
      if (!ok.ok) throw new ServiceError('resource-exhausted', ok.reason);
      const norm = (s: string) => s.trim().toLowerCase().replace(/\s+/g, ' ');
      if (active.some(([, x]) => norm(x.name) === norm(c.name))) throw new ServiceError('failed-precondition', 'You already have an active class with that name.');
      tx.set(platformPath.account(caller.uid), { ...acct, classroomWrites: (acct.classroomWrites ?? 0) + 1 } as unknown as Doc);
      tx.set(path.classroom(cid), { ...c, status: 'active', updatedAt: now });
      return { ok: true as const };
    });
  }

  // ------------------------------------------------------------------ students
  /** Throttle state for one student. Returns the updated state to write, or throws if locked. */
  private checkAttempts(a: Attempts | undefined, now: number): Attempts {
    const cur: Attempts = a && now - a.windowStart < CLASSROOM_LIMITS.joinWindowMs ? { ...a } : { windowStart: now, failures: 0, lockedUntil: a?.lockedUntil ?? 0 };
    if (cur.lockedUntil > now) {
      const mins = Math.max(1, Math.ceil((cur.lockedUntil - now) / 60000));
      throw new ServiceError('resource-exhausted', `Too many wrong codes. Wait about ${mins} minute${mins === 1 ? '' : 's'} and try again, or ask your teacher for the code.`);
    }
    return cur;
  }

  private async findClass(tx: Tx, code: string): Promise<{ cid: string; c: ClassroomDoc; owner: TeacherAccount | undefined } | 'no-such-code' | 'closed'> {
    const link = await tx.get<{ classroomId: string }>(path.joinCode(code));
    if (!link) return 'no-such-code';
    const c = await tx.get<ClassroomDoc>(path.classroom(link.classroomId));
    if (!c || c.status !== 'active' || c.joinCode !== code) return 'closed';
    const owner = await tx.get<Doc>(platformPath.account(c.ownerUid));
    return { cid: link.classroomId, c, owner: owner as unknown as TeacherAccount | undefined };
  }

  /** Shared by preview and join: counts wrong codes, never reveals whether a code once existed. */
  private async lookup<T>(caller: Caller, rawCode: unknown, body: (tx: Tx, hit: { cid: string; c: ClassroomDoc; owner: TeacherAccount | undefined }, now: number) => Promise<T | { fail: string }>): Promise<T> {
    if (!caller?.uid) throw new ServiceError('unauthenticated', 'Please sign in.');
    if (typeof rawCode !== 'string') throw new ServiceError('invalid-argument', 'Enter the classroom code.');
    const code = normalizeJoinCode(rawCode);
    const outcome = await this.store.runTransaction(async (tx) => {
      const now = await this.deps.clock(tx);
      const att = this.checkAttempts(await tx.get<Attempts>(path.attempts(caller.uid)), now); // throws while locked
      const bad = (msg: string, count: boolean) => {
        if (count) {
          att.failures += 1;
          if (att.failures >= CLASSROOM_LIMITS.joinFailures) att.lockedUntil = now + CLASSROOM_LIMITS.joinLockMs;
          tx.set(path.attempts(caller.uid), att as unknown as Doc); // committed even though the request then fails
        }
        return { failed: msg } as const;
      };
      if (!code) return bad('Join codes have 8 letters and numbers, like K7QM-3XRD.', true);
      const hit = await this.findClass(tx, code);
      if (hit === 'no-such-code') return bad('That code does not match a classroom. Check it with your teacher.', true);
      if (hit === 'closed') return bad('This classroom is not accepting that code right now. Ask your teacher for the current code.', false);
      const out = await body(tx, hit, now);
      if (typeof out === 'object' && out && 'fail' in (out as object)) return bad((out as { fail: string }).fail, false);
      if (att.failures > 0) tx.set(path.attempts(caller.uid), { ...att, failures: 0 } as unknown as Doc); // a correct code clears the count
      return { ok: out as T } as const;
    });
    if ('failed' in outcome) throw new ServiceError('failed-precondition', outcome.failed);
    return outcome.ok;
  }

  async previewJoinCode(caller: Caller, req: unknown): Promise<{ classroomId: string; classroomName: string; joinApproval: 'teacher' | 'auto' }> {
    const r = keys(req, ['code']);
    return this.lookup(caller, r.code, async (_tx, hit) => ({ classroomId: hit.cid, classroomName: hit.c.name, joinApproval: hit.c.joinApproval }));
  }

  async joinClassroom(caller: Caller, req: unknown): Promise<JoinResult> {
    const r = keys(req, ['code', 'displayName']);
    if (typeof r.displayName !== 'string') throw new ServiceError('invalid-argument', 'Pick a nickname.');
    const name = validateDisplayName(r.displayName);
    if (!name.ok) throw new ServiceError('invalid-argument', name.error);
    return this.lookup<JoinResult>(caller, r.code, async (tx, { cid, c, owner }, now) => {
      // Pilot teachers have no account document until they first sign in; they keep enrollment (same rule as firestore.rules).
      if (owner && owner.enrollmentAuthorized !== true) return { fail: 'Student enrollment is not switched on for this class yet. Ask your teacher.' };
      if (owner && (owner.status === 'suspended' || owner.status === 'rejected')) return { fail: 'This classroom is not accepting students right now. Ask your teacher.' };
      const mine = await tx.get<{ status: 'pending' | 'active' | 'removed' }>(path.member(cid, caller.uid));
      if (mine) return { classroomId: cid, classroomName: c.name, status: mine.status }; // idempotent: never a second membership
      const lock = await tx.get<{ v: number }>(path.lock(cid));
      const [members, myClasses] = await Promise.all([tx.list<{ status: string }>(path.members(cid), undefined, CLASSROOM_LIMITS.rosterScan), tx.list(path.mineAll(caller.uid), undefined, CLASSROOM_LIMITS.maxClassroomsPerStudent + 1)]);
      if (myClasses.length >= CLASSROOM_LIMITS.maxClassroomsPerStudent) return { fail: `You can be in up to ${CLASSROOM_LIMITS.maxClassroomsPerStudent} classes.` };
      const ent = effectiveEntitlements(owner ? { plan: owner.plan, limits: owner.limits } : { plan: 'school' });
      const used = members.filter(([, m]) => m.status === 'active' || m.status === 'pending').length;
      const room = canAddStudent(ent, used);
      if (!room.ok) return { fail: 'This class is full. Ask your teacher.' };
      const status = c.joinApproval === 'auto' ? ('active' as const) : ('pending' as const);
      // The lock write is what makes two simultaneous joins to the same class serialize, so the limit above cannot be oversold.
      tx.set(path.lock(cid), { v: (lock?.v ?? 0) + 1 });
      tx.set(path.member(cid, caller.uid), { uid: caller.uid, displayName: name.value, status, joinCode: c.joinCode, requestedAt: now });
      tx.set(path.mine(caller.uid, cid), { classroomId: cid, classroomName: c.name, joinedAt: now });
      if (status === 'active') tx.set(path.player(cid, caller.uid), { uid: caller.uid, nickname: name.value, coins: 0, lifetimeCoins: 0, upgrades: { damage: 0, speed: 0, critChance: 0, critDamage: 0 }, createdAt: now });
      return { classroomId: cid, classroomName: c.name, status };
    });
  }
}
