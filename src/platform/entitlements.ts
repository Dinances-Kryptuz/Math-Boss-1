// Entitlements: what a teacher's PLAN allows. Deliberately separate from roles and from approval status.
//
//   * Role / approval answers "may this person be a teacher at all?" (teacherAccounts.status, server-written).
//   * Entitlements answer "how much of the product may this approved teacher use?" (plan + optional per-teacher overrides).
//
// There is no billing here: no Stripe, no checkout, no payment data. `plan` is written only by the trusted backend / a platform
// administrator. A client can never grant itself a plan, and no code path treats a plan as proof of teacher status
// (`isTeacherActive` below looks at approval status only).
import type { PlanId, TeacherStatus } from './types';

export interface Entitlements {
  maxClasses: number;
  maxStudentsPerClass: number;
  advancedReports: boolean;
  customQuestions: boolean;
  csvExport: boolean;
}

/** Practical ceiling used by "unlimited" plans so a runaway account still cannot exhaust shared capacity (matches the roster cap). */
export const HARD_MAX_STUDENTS_PER_CLASS = 200;
export const HARD_MAX_CLASSES = 50;

// The concept tiers. Until the owner decides on packaging, every approved teacher keeps ALL features (see `initialPlanFor`), so
// these limits only bite if a platform administrator deliberately assigns a lower plan.
export const PLAN_ENTITLEMENTS: Record<PlanId, Entitlements> = {
  free: { maxClasses: 2, maxStudentsPerClass: 40, advancedReports: false, customQuestions: false, csvExport: true },
  professional: { maxClasses: 10, maxStudentsPerClass: 40, advancedReports: true, customQuestions: true, csvExport: true },
  school: { maxClasses: HARD_MAX_CLASSES, maxStudentsPerClass: HARD_MAX_STUDENTS_PER_CLASS, advancedReports: true, customQuestions: true, csvExport: true },
};

/** Approved teachers start with every feature ("school" tier) until the owner sets pricing. */
export function initialPlanFor(): PlanId {
  return 'school';
}

export interface EntitlementInput {
  plan?: PlanId;
  limits?: { maxClasses?: number | null; maxStudentsPerClass?: number | null };
}

const clampInt = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, Math.floor(n)));

/** The effective entitlements: the plan, optionally tightened or loosened by a per-teacher override, always within the hard ceilings. */
export function effectiveEntitlements(input: EntitlementInput | null | undefined): Entitlements {
  const plan: PlanId = input?.plan && input.plan in PLAN_ENTITLEMENTS ? input.plan : 'free';
  const base = PLAN_ENTITLEMENTS[plan];
  const mc = input?.limits?.maxClasses;
  const ms = input?.limits?.maxStudentsPerClass;
  return {
    ...base,
    maxClasses: typeof mc === 'number' && Number.isFinite(mc) ? clampInt(mc, 0, HARD_MAX_CLASSES) : base.maxClasses,
    maxStudentsPerClass: typeof ms === 'number' && Number.isFinite(ms) ? clampInt(ms, 1, HARD_MAX_STUDENTS_PER_CLASS) : base.maxStudentsPerClass,
  };
}

export type LimitCheck = { ok: true } | { ok: false; reason: string };

export function canCreateClass(e: Entitlements, currentClasses: number): LimitCheck {
  return currentClasses < e.maxClasses ? { ok: true } : { ok: false, reason: `Your plan allows ${e.maxClasses} active classes.` };
}
export function canAddStudent(e: Entitlements, currentStudents: number): LimitCheck {
  return currentStudents < e.maxStudentsPerClass ? { ok: true } : { ok: false, reason: `Your plan allows ${e.maxStudentsPerClass} students per class.` };
}

/**
 * Teacher privileges come ONLY from approval. `legacyAllowlisted` is the pre-registration pilot list; it still works unless the
 * platform administrator has explicitly suspended or rejected that person's account document.
 */
export function isTeacherActive(status: TeacherStatus | null | undefined, legacyAllowlisted: boolean): boolean {
  if (status === 'approved') return true;
  if (status === 'suspended' || status === 'rejected') return false;
  return legacyAllowlisted; // no account (or still pending) but on the pilot list
}
