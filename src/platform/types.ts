// Platform-level types shared by the browser and the trusted Functions package. Pure data: no Firebase, no React.
//
// Roles are NEVER stored as a client-editable field. They are derived on the server (and in firestore.rules) from:
//   * Teacher: Google sign-in + verified email + an APPROVED teacherAccounts/{uid} document, or a legacy teacherAllowlist entry
//     that has not been suspended/rejected. Only the trusted Functions package writes teacherAccounts.
//   * Platform administrator: Google sign-in + verified email + a platformAdmins/{email} document (console / Admin SDK only).
//   * Student: any other signed-in user with an active classroom membership.
export type TeacherStatus = 'pending' | 'approved' | 'suspended' | 'rejected';
export const TEACHER_STATUSES: TeacherStatus[] = ['pending', 'approved', 'suspended', 'rejected'];

export type OrganizationType = 'public-school' | 'private-school' | 'district' | 'homeschool' | 'other';
export const ORGANIZATION_TYPES: OrganizationType[] = ['public-school', 'private-school', 'district', 'homeschool', 'other'];

/** Where a teacher account came from. `allowlist` accounts are the pre-registration pilot teachers, preserved as approved. */
export type TeacherSource = 'registration' | 'allowlist';

/** School / district authorization record kept on the teacher account. A teacher ticking a box never sets this: only an administrator does. */
export type DpaStatus = 'none' | 'in-review' | 'signed';
export const DPA_STATUSES: DpaStatus[] = ['none', 'in-review', 'signed'];
export interface SchoolAuthorization {
  status: 'none' | 'authorized' | 'revoked';
  dpaStatus: DpaStatus;
  /** Which version of the (draft, legally reviewed) data privacy agreement was signed, e.g. "2026-draft-1". Free text, administrator-set. */
  dpaVersion: string;
  updatedAt: number;
}

export type PlanId = 'free' | 'professional' | 'school';
export const PLAN_IDS: PlanId[] = ['free', 'professional', 'school'];

export interface TeacherAccount {
  uid: string;
  email: string;
  displayName: string;
  schoolName: string;
  organizationType: OrganizationType;
  /** Free text, optional: grade bands or a short reason for access. Never student data. */
  note: string;
  status: TeacherStatus;
  source: TeacherSource;
  /** Server-assigned. Not a payment field: changing it needs the platform administrator. See src/platform/entitlements.ts. */
  plan: PlanId;
  /**
   * May this teacher's classrooms enroll STUDENTS? Enforced by firestore.rules on membership create. Pilot (allowlist) teachers keep it true so
   * nothing existing breaks; new registrations start false until an administrator records school authorization.
   */
  enrollmentAuthorized: boolean;
  schoolAuth: SchoolAuthorization;
  /** Per-teacher overrides set by a platform administrator (null = use the plan's limit). */
  limits: { maxClasses: number | null; maxStudentsPerClass: number | null };
  requestedAt: number;
  decidedAt: number | null;
  decidedBy: string | null;
  decisionReason: string;
  updatedAt: number;
  /** Server-only bookkeeping written by the classroom service (rate window + a write counter that serializes concurrent creates). */
  createRate?: { windowStart: number; count: number };
  codeRate?: { windowStart: number; count: number };
  classroomWrites?: number;
}

export interface PlatformSettings {
  /** When false, new teacher requests are refused. Existing accounts are unaffected. */
  registrationOpen: boolean;
  /** When true, student game operations are refused with a friendly message. Stored and enforced by the trusted service. */
  maintenanceMode: boolean;
  maintenanceMessage: string;
  /** Platform-wide ceiling on teacher requests accepted per rolling day (abuse control). */
  maxRegistrationsPerDay: number;
  updatedAt: number;
  updatedBy: string | null;
}

export const DEFAULT_PLATFORM_SETTINGS: PlatformSettings = {
  registrationOpen: true,
  maintenanceMode: false,
  maintenanceMessage: '',
  maxRegistrationsPerDay: 50,
  updatedAt: 0,
  updatedBy: null,
};

export interface AuditEntry {
  id: string;
  at: number;
  actorUid: string;
  actorEmail: string;
  action: string;
  targetUid: string | null;
  /** Short, non-student details only (status change, limit values). Never question text, answers or student names. */
  detail: Record<string, string | number | boolean | null>;
}

// ---- request / reply shapes for the platform callables ----
export interface RegisterTeacherReq {
  schoolName: string;
  organizationType: OrganizationType;
  note?: string;
  displayName?: string;
}
export interface TeacherStatusReply {
  status: TeacherStatus | 'none';
  /** True when the caller may act as a teacher right now (approved, or a legacy allowlisted account that is not suspended). */
  active: boolean;
  isPlatformAdmin: boolean;
  account: Pick<TeacherAccount, 'schoolName' | 'organizationType' | 'status' | 'plan' | 'requestedAt' | 'decidedAt' | 'decisionReason' | 'enrollmentAuthorized'> | null;
  registrationOpen: boolean;
}
export interface AdminSetStatusReq {
  targetUid: string;
  status: 'approved' | 'rejected' | 'suspended';
  reason?: string;
}
export interface AdminListReq {
  status?: TeacherStatus;
  limit?: number;
}
export interface AdminTeacherRow {
  uid: string;
  email: string;
  displayName: string;
  schoolName: string;
  organizationType: OrganizationType;
  status: TeacherStatus;
  source: TeacherSource;
  plan: PlanId;
  limits: TeacherAccount['limits'];
  enrollmentAuthorized: boolean;
  schoolAuth: SchoolAuthorization;
  requestedAt: number;
  decidedAt: number | null;
}
export interface AdminSetLimitsReq {
  targetUid: string;
  plan?: PlanId;
  maxClasses?: number | null;
  maxStudentsPerClass?: number | null;
}
export interface AdminSettingsReq {
  registrationOpen?: boolean;
  maintenanceMode?: boolean;
  maintenanceMessage?: string;
  maxRegistrationsPerDay?: number;
}
export interface AdminSchoolAuthReq {
  targetUid: string;
  /** true = authorize student enrollment for this teacher's classrooms; false = revoke. */
  authorized: boolean;
  dpaStatus: DpaStatus;
  dpaVersion?: string;
  reason?: string;
}
