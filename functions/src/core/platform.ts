// Trusted platform service: teacher registration, approval, suspension, limits, platform settings and the admin audit log.
// Same rules as the game service: identity comes from the verified token, requests carry intents only, every decision is made here
// (Admin SDK writes bypass Firestore rules), and each operation is one transaction.
import { randomBytes } from 'node:crypto';
import { initialPlanFor, isTeacherActive } from '../../../src/platform/entitlements';
import {
  DEFAULT_PLATFORM_SETTINGS,
  DPA_STATUSES,
  ORGANIZATION_TYPES,
  PLAN_IDS,
  type AdminListReq,
  type AdminSchoolAuthReq,
  type AdminSetLimitsReq,
  type AdminSetStatusReq,
  type AdminSettingsReq,
  type AdminTeacherRow,
  type AuditEntry,
  type PlatformSettings,
  type RegisterTeacherReq,
  type TeacherAccount,
  type TeacherStatus,
  type TeacherStatusReply,
} from '../../../src/platform/types';
import { ServiceError } from './errors';
import type { Caller } from './service';
import type { ClockSource, Doc, DocStore, Tx } from './store';

export const platformPath = {
  account: (uid: string) => `teacherAccounts/${uid}`,
  accounts: 'teacherAccounts',
  allowlist: (email: string) => `teacherAllowlist/${email.toLowerCase()}`,
  admin: (email: string) => `platformAdmins/${email.toLowerCase()}`,
  settings: 'platform/settings',
  counter: 'platform/registrationCounter',
  audit: (id: string) => `adminAudit/${id}`,
};

export const PLATFORM_LIMITS = {
  /** Largest page an administrator can list at once. */
  maxList: 200,
  maxSchoolName: 120,
  maxNote: 300,
  maxDisplayName: 100,
  maxReason: 300,
  maxMessage: 300,
  /** A person can ask for access this many times (rejected accounts are never silently re-opened). */
  dayMs: 24 * 3600 * 1000,
};

const UID = /^[A-Za-z0-9_-]{1,128}$/;

function strictKeys(req: unknown, allowed: string[]): Record<string, unknown> {
  if (!req || typeof req !== 'object' || Array.isArray(req)) throw new ServiceError('invalid-argument', 'Malformed request.');
  const r = req as Record<string, unknown>;
  for (const k of Object.keys(r)) if (!allowed.includes(k)) throw new ServiceError('invalid-argument', `Unexpected field "${k}".`);
  return r;
}
const text = (v: unknown, max: number, field: string, required = false): string => {
  if (v === undefined || v === null) {
    if (required) throw new ServiceError('invalid-argument', `${field} is required.`);
    return '';
  }
  if (typeof v !== 'string') throw new ServiceError('invalid-argument', `${field} must be text.`);
  const s = v.replace(/[\u0000-\u001f\u007f]/g, ' ').trim();
  if (required && s.length < 2) throw new ServiceError('invalid-argument', `${field} is required.`);
  if (s.length > max) throw new ServiceError('invalid-argument', `${field} is too long (max ${max}).`);
  return s;
};

export interface PlatformDeps {
  store: DocStore;
  clock: ClockSource;
  newId?: () => string;
}

export class PlatformService {
  private newId: () => string;
  constructor(private deps: PlatformDeps) {
    this.newId = deps.newId ?? (() => randomBytes(9).toString('base64url'));
  }
  private get store() {
    return this.deps.store;
  }

  // ------------------------------------------------------------------ identity helpers
  private requireGoogle(caller: Caller): { uid: string; email: string } {
    if (!caller?.uid) throw new ServiceError('unauthenticated', 'Please sign in.');
    if (caller.provider !== 'google.com' || caller.emailVerified !== true || !caller.email) {
      throw new ServiceError('permission-denied', 'Sign in with a verified Google account.');
    }
    return { uid: caller.uid, email: caller.email.toLowerCase() };
  }

  private async requireAdmin(tx: Tx, caller: Caller): Promise<{ uid: string; email: string }> {
    const who = this.requireGoogle(caller);
    if (!(await tx.get(platformPath.admin(who.email)))) throw new ServiceError('permission-denied', 'Platform administrator access is required.');
    return who;
  }

  private async loadSettings(tx: Tx): Promise<PlatformSettings> {
    const raw = await tx.get<Partial<PlatformSettings>>(platformPath.settings);
    return { ...DEFAULT_PLATFORM_SETTINGS, ...(raw ?? {}) };
  }

  private audit(tx: Tx, at: number, who: { uid: string; email: string }, action: string, targetUid: string | null, detail: AuditEntry['detail']): void {
    const id = `${String(at).padStart(14, '0')}-${this.newId()}`;
    const entry: AuditEntry = { id, at, actorUid: who.uid, actorEmail: who.email, action, targetUid, detail };
    tx.set(platformPath.audit(id), entry as unknown as Doc);
  }

  // ------------------------------------------------------------------ teacher-facing
  /** Current standing of the caller. Legacy allowlisted teachers get an approved account the first time they ask (no data loss). */
  async myTeacherStatus(caller: Caller): Promise<TeacherStatusReply> {
    if (!caller?.uid) throw new ServiceError('unauthenticated', 'Please sign in.');
    return this.store.runTransaction(async (tx) => {
      const settings = await this.loadSettings(tx);
      const google = caller.provider === 'google.com' && caller.emailVerified === true && !!caller.email;
      if (!google) return this.reply(null, false, false, settings);
      const email = caller.email!.toLowerCase();
      const [acct, listed, admin] = await tx.getMany<Doc>([platformPath.account(caller.uid), platformPath.allowlist(email), platformPath.admin(email)]);
      let account = acct as unknown as TeacherAccount | undefined;
      if (!account && listed) {
        const now = await this.deps.clock(tx);
        account = this.fromAllowlist(caller.uid, email, now);
        tx.set(platformPath.account(caller.uid), account as unknown as Doc);
      }
      const active = isTeacherActive(account?.status, !!listed);
      return this.reply(account ?? null, active, !!admin, settings);
    });
  }

  private reply(account: TeacherAccount | null, active: boolean, isPlatformAdmin: boolean, s: PlatformSettings): TeacherStatusReply {
    return {
      status: account?.status ?? 'none',
      active,
      isPlatformAdmin,
      registrationOpen: s.registrationOpen,
      account: account
        ? {
            schoolName: account.schoolName,
            organizationType: account.organizationType,
            status: account.status,
            plan: account.plan,
            requestedAt: account.requestedAt,
            decidedAt: account.decidedAt,
            decisionReason: account.decidedBy ? account.decisionReason : '',
            enrollmentAuthorized: account.enrollmentAuthorized === true,
          }
        : null,
    };
  }

  private fromAllowlist(uid: string, email: string, now: number): TeacherAccount {
    return allowlistAccount(uid, email, now);
  }

  /** Teachers request access. A Google email alone never grants privileges: the account starts `pending` and needs an administrator. */
  async registerTeacher(caller: Caller, req: RegisterTeacherReq): Promise<TeacherStatusReply> {
    const who = this.requireGoogle(caller);
    const r = strictKeys(req, ['schoolName', 'organizationType', 'note', 'displayName']);
    const schoolName = text(r.schoolName, PLATFORM_LIMITS.maxSchoolName, 'School or organization', true);
    if (typeof r.organizationType !== 'string' || !ORGANIZATION_TYPES.includes(r.organizationType as never)) throw new ServiceError('invalid-argument', 'Choose an organization type.');
    const note = text(r.note, PLATFORM_LIMITS.maxNote, 'Note');
    const displayName = text(r.displayName, PLATFORM_LIMITS.maxDisplayName, 'Name');
    return this.store.runTransaction(async (tx) => {
      const [existing, listed, admin] = await tx.getMany<Doc>([platformPath.account(who.uid), platformPath.allowlist(who.email), platformPath.admin(who.email)]);
      const settings = await this.loadSettings(tx);
      const now = await this.deps.clock(tx);
      if (existing) {
        // Idempotent. A rejected or suspended account is never reopened by re-registering.
        const a = existing as unknown as TeacherAccount;
        return this.reply(a, isTeacherActive(a.status, !!listed), !!admin, settings);
      }
      if (listed) {
        const a = this.fromAllowlist(who.uid, who.email, now);
        a.displayName = displayName;
        a.schoolName = schoolName;
        a.organizationType = r.organizationType as TeacherAccount['organizationType'];
        tx.set(platformPath.account(who.uid), a as unknown as Doc);
        return this.reply(a, true, !!admin, settings);
      }
      if (!settings.registrationOpen) throw new ServiceError('failed-precondition', 'Teacher registration is not open right now.');
      const counter = (await tx.get<{ day: number; count: number }>(platformPath.counter)) ?? { day: 0, count: 0 };
      const day = Math.floor(now / PLATFORM_LIMITS.dayMs);
      const count = counter.day === day ? counter.count : 0;
      if (count >= settings.maxRegistrationsPerDay) throw new ServiceError('resource-exhausted', 'Too many registration requests today. Please try again tomorrow.');
      tx.set(platformPath.counter, { day, count: count + 1 });
      const a: TeacherAccount = {
        uid: who.uid, email: who.email, displayName, schoolName, organizationType: r.organizationType as TeacherAccount['organizationType'], note,
        status: 'pending', source: 'registration', plan: initialPlanFor(),
        enrollmentAuthorized: false, schoolAuth: { status: 'none', dpaStatus: 'none', dpaVersion: '', updatedAt: now }, limits: { maxClasses: null, maxStudentsPerClass: null },
        requestedAt: now, decidedAt: null, decidedBy: null, decisionReason: '', updatedAt: now,
      };
      tx.set(platformPath.account(who.uid), a as unknown as Doc);
      return this.reply(a, false, !!admin, settings);
    });
  }

  // ------------------------------------------------------------------ administrator operations
  private static readonly TRANSITIONS: Record<TeacherStatus, TeacherStatus[]> = {
    pending: ['approved', 'rejected'],
    approved: ['suspended'],
    suspended: ['approved'], // restore
    rejected: ['approved'], // a deliberate second look, always audited
  };

  async adminSetTeacherStatus(caller: Caller, req: AdminSetStatusReq): Promise<{ ok: true; status: TeacherStatus }> {
    const r = strictKeys(req, ['targetUid', 'status', 'reason']);
    if (typeof r.targetUid !== 'string' || !UID.test(r.targetUid)) throw new ServiceError('invalid-argument', 'Invalid teacher.');
    if (r.status !== 'approved' && r.status !== 'rejected' && r.status !== 'suspended') throw new ServiceError('invalid-argument', 'Invalid status.');
    const reason = text(r.reason, PLATFORM_LIMITS.maxReason, 'Reason');
    const target = r.targetUid;
    const next = r.status;
    return this.store.runTransaction(async (tx) => {
      const who = await this.requireAdmin(tx, caller);
      if (target === who.uid) throw new ServiceError('failed-precondition', 'Administrators cannot change their own teacher status.');
      const cur = await tx.get<Doc>(platformPath.account(target));
      if (!cur) throw new ServiceError('not-found', 'No such teacher account.');
      const a = cur as unknown as TeacherAccount;
      if (a.status === next) return { ok: true as const, status: next }; // idempotent
      if (!PlatformService.TRANSITIONS[a.status].includes(next)) throw new ServiceError('failed-precondition', `A ${a.status} account cannot become ${next}.`);
      const now = await this.deps.clock(tx);
      tx.set(platformPath.account(target), { ...a, status: next, decidedAt: now, decidedBy: who.uid, decisionReason: reason, updatedAt: now } as unknown as Doc);
      this.audit(tx, now, who, `teacher.${next}`, target, { from: a.status, to: next, reason: reason || null });
      return { ok: true as const, status: next };
    });
  }

  /**
   * Records school / district authorization for a teacher's classrooms and flips student enrollment accordingly. Only an administrator can
   * do this, only for an APPROVED teacher, and every change (including revocation) is audited. Revocation stops NEW enrollment; existing
   * members keep their records until a deletion/removal workflow is run (see docs/PRIVACY_ARCHITECTURE.md).
   */
  async adminSetSchoolAuthorization(caller: Caller, req: AdminSchoolAuthReq): Promise<{ ok: true; enrollmentAuthorized: boolean }> {
    const r = strictKeys(req, ['targetUid', 'authorized', 'dpaStatus', 'dpaVersion', 'reason']);
    if (typeof r.targetUid !== 'string' || !UID.test(r.targetUid)) throw new ServiceError('invalid-argument', 'Invalid teacher.');
    if (typeof r.authorized !== 'boolean') throw new ServiceError('invalid-argument', 'authorized must be true or false.');
    if (typeof r.dpaStatus !== 'string' || !DPA_STATUSES.includes(r.dpaStatus as never)) throw new ServiceError('invalid-argument', 'Invalid agreement status.');
    const dpaVersion = text(r.dpaVersion, 40, 'Agreement version');
    const reason = text(r.reason, PLATFORM_LIMITS.maxReason, 'Reason');
    if (r.authorized && r.dpaStatus !== 'signed') throw new ServiceError('failed-precondition', 'Student enrollment needs a signed data privacy agreement on record.');
    if (r.authorized && !dpaVersion) throw new ServiceError('invalid-argument', 'Record the agreement version.');
    return this.store.runTransaction(async (tx) => {
      const who = await this.requireAdmin(tx, caller);
      const cur = await tx.get<Doc>(platformPath.account(r.targetUid as string));
      if (!cur) throw new ServiceError('not-found', 'No such teacher account.');
      const a = cur as unknown as TeacherAccount;
      if (r.authorized && a.status !== 'approved') throw new ServiceError('failed-precondition', 'Only approved teachers can be authorized for student enrollment.');
      const now = await this.deps.clock(tx);
      const schoolAuth = { status: r.authorized ? ('authorized' as const) : a.schoolAuth?.status === 'authorized' || a.enrollmentAuthorized ? ('revoked' as const) : ('none' as const), dpaStatus: r.dpaStatus as never, dpaVersion, updatedAt: now };
      tx.set(platformPath.account(a.uid), { ...a, enrollmentAuthorized: r.authorized, schoolAuth, updatedAt: now } as unknown as Doc);
      this.audit(tx, now, who, r.authorized ? 'school.authorized' : 'school.revoked', a.uid, { dpaStatus: r.dpaStatus as string, dpaVersion: dpaVersion || null, reason: reason || null });
      return { ok: true as const, enrollmentAuthorized: r.authorized as boolean };
    });
  }

  async adminSetLimits(caller: Caller, req: AdminSetLimitsReq): Promise<{ ok: true }> {
    const r = strictKeys(req, ['targetUid', 'plan', 'maxClasses', 'maxStudentsPerClass']);
    if (typeof r.targetUid !== 'string' || !UID.test(r.targetUid)) throw new ServiceError('invalid-argument', 'Invalid teacher.');
    const lim = (v: unknown, name: string, lo: number, hi: number): number | null | undefined => {
      if (v === undefined) return undefined;
      if (v === null) return null;
      if (typeof v !== 'number' || !Number.isInteger(v) || v < lo || v > hi) throw new ServiceError('invalid-argument', `${name} must be a whole number from ${lo} to ${hi}, or null.`);
      return v;
    };
    if (r.plan !== undefined && !PLAN_IDS.includes(r.plan as never)) throw new ServiceError('invalid-argument', 'Unknown plan.');
    const maxClasses = lim(r.maxClasses, 'maxClasses', 0, 50);
    const maxStudents = lim(r.maxStudentsPerClass, 'maxStudentsPerClass', 1, 200);
    return this.store.runTransaction(async (tx) => {
      const who = await this.requireAdmin(tx, caller);
      const cur = await tx.get<Doc>(platformPath.account(r.targetUid as string));
      if (!cur) throw new ServiceError('not-found', 'No such teacher account.');
      const a = cur as unknown as TeacherAccount;
      const now = await this.deps.clock(tx);
      const limits = { maxClasses: maxClasses === undefined ? a.limits.maxClasses : maxClasses, maxStudentsPerClass: maxStudents === undefined ? a.limits.maxStudentsPerClass : maxStudents };
      const plan = (r.plan as TeacherAccount['plan'] | undefined) ?? a.plan;
      tx.set(platformPath.account(a.uid), { ...a, plan, limits, updatedAt: now } as unknown as Doc);
      this.audit(tx, now, who, 'teacher.limits', a.uid, { plan, maxClasses: limits.maxClasses, maxStudentsPerClass: limits.maxStudentsPerClass });
      return { ok: true as const };
    });
  }

  /** Minimal fields only: no student data of any kind is reachable from the administrator surface. */
  async adminListTeachers(caller: Caller, req: AdminListReq = {}): Promise<{ teachers: AdminTeacherRow[]; truncated: boolean }> {
    const r = strictKeys(req ?? {}, ['status', 'limit']);
    if (r.status !== undefined && !['pending', 'approved', 'suspended', 'rejected'].includes(r.status as string)) throw new ServiceError('invalid-argument', 'Invalid status filter.');
    const limit = r.limit === undefined ? 100 : Number(r.limit);
    if (!Number.isInteger(limit) || limit < 1 || limit > PLATFORM_LIMITS.maxList) throw new ServiceError('invalid-argument', `limit must be 1 to ${PLATFORM_LIMITS.maxList}.`);
    return this.store.runTransaction(async (tx) => {
      await this.requireAdmin(tx, caller);
      const rows = await tx.list<TeacherAccount>(platformPath.accounts, r.status ? { field: 'status', equals: r.status } : undefined, limit + 1);
      const teachers = rows
        .slice(0, limit)
        .map(([, a]) => ({
          uid: a.uid, email: a.email, displayName: a.displayName, schoolName: a.schoolName, organizationType: a.organizationType,
          status: a.status, source: a.source, plan: a.plan, limits: a.limits, enrollmentAuthorized: a.enrollmentAuthorized === true, schoolAuth: a.schoolAuth ?? { status: 'none', dpaStatus: 'none', dpaVersion: '', updatedAt: 0 }, requestedAt: a.requestedAt, decidedAt: a.decidedAt,
        }))
        .sort((x, y) => y.requestedAt - x.requestedAt);
      return { teachers, truncated: rows.length > limit };
    });
  }

  async adminGetSettings(caller: Caller): Promise<PlatformSettings> {
    return this.store.runTransaction(async (tx) => {
      await this.requireAdmin(tx, caller);
      return this.loadSettings(tx);
    });
  }

  async adminSetSettings(caller: Caller, req: AdminSettingsReq): Promise<PlatformSettings> {
    const r = strictKeys(req, ['registrationOpen', 'maintenanceMode', 'maintenanceMessage', 'maxRegistrationsPerDay']);
    if (r.registrationOpen !== undefined && typeof r.registrationOpen !== 'boolean') throw new ServiceError('invalid-argument', 'registrationOpen must be true or false.');
    if (r.maintenanceMode !== undefined && typeof r.maintenanceMode !== 'boolean') throw new ServiceError('invalid-argument', 'maintenanceMode must be true or false.');
    const message = r.maintenanceMessage === undefined ? undefined : text(r.maintenanceMessage, PLATFORM_LIMITS.maxMessage, 'Message');
    const perDay = r.maxRegistrationsPerDay;
    if (perDay !== undefined && (typeof perDay !== 'number' || !Number.isInteger(perDay) || perDay < 0 || perDay > 1000)) throw new ServiceError('invalid-argument', 'maxRegistrationsPerDay must be 0 to 1000.');
    return this.store.runTransaction(async (tx) => {
      const who = await this.requireAdmin(tx, caller);
      const cur = await this.loadSettings(tx);
      const now = await this.deps.clock(tx);
      const next: PlatformSettings = {
        ...cur,
        registrationOpen: (r.registrationOpen as boolean | undefined) ?? cur.registrationOpen,
        maintenanceMode: (r.maintenanceMode as boolean | undefined) ?? cur.maintenanceMode,
        maintenanceMessage: message ?? cur.maintenanceMessage,
        maxRegistrationsPerDay: (perDay as number | undefined) ?? cur.maxRegistrationsPerDay,
        updatedAt: now,
        updatedBy: who.uid,
      };
      tx.set(platformPath.settings, next as unknown as Doc);
      this.audit(tx, now, who, 'platform.settings', null, {
        registrationOpen: next.registrationOpen, maintenanceMode: next.maintenanceMode, maxRegistrationsPerDay: next.maxRegistrationsPerDay,
      });
      return next;
    });
  }

  async adminListAudit(caller: Caller, limit = 50): Promise<AuditEntry[]> {
    if (!Number.isInteger(limit) || limit < 1 || limit > PLATFORM_LIMITS.maxList) throw new ServiceError('invalid-argument', 'Invalid limit.');
    return this.store.runTransaction(async (tx) => {
      await this.requireAdmin(tx, caller);
      const rows = await tx.list<AuditEntry>('adminAudit', undefined, 1000);
      return rows.map(([, e]) => e).sort((a, b) => b.at - a.at).slice(0, limit);
    });
  }
}

/** The account created for a pre-registration (allowlist) teacher the first time the server sees them. Nothing existing is changed. */
export function allowlistAccount(uid: string, email: string, now: number): TeacherAccount {
  return {
    uid, email, displayName: '', schoolName: '', organizationType: 'other', note: '',
    status: 'approved', source: 'allowlist', plan: initialPlanFor(),
    enrollmentAuthorized: true,
    schoolAuth: { status: 'none', dpaStatus: 'none', dpaVersion: '', updatedAt: now },
    limits: { maxClasses: null, maxStudentsPerClass: null },
    requestedAt: now, decidedAt: now, decidedBy: 'allowlist-migration', decisionReason: 'Pilot teacher preserved from the allowlist.', updatedAt: now,
  };
}
