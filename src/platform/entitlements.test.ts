import assert from 'node:assert/strict';
import test from 'node:test';
import { canAddStudent, canCreateClass, effectiveEntitlements, HARD_MAX_CLASSES, HARD_MAX_STUDENTS_PER_CLASS, initialPlanFor, isTeacherActive, PLAN_ENTITLEMENTS } from './entitlements';

test('approved teachers start with every feature (no new paywalls)', () => {
  const e = effectiveEntitlements({ plan: initialPlanFor() });
  assert.ok(e.advancedReports && e.customQuestions && e.csvExport);
  assert.ok(e.maxClasses >= PLAN_ENTITLEMENTS.professional.maxClasses && e.maxStudentsPerClass >= 40);
});

test('overrides are clamped to hard ceilings and unknown plans fall back to free', () => {
  const e = effectiveEntitlements({ plan: 'free', limits: { maxClasses: 9999, maxStudentsPerClass: 9999 } });
  assert.equal(e.maxClasses, HARD_MAX_CLASSES);
  assert.equal(e.maxStudentsPerClass, HARD_MAX_STUDENTS_PER_CLASS);
  assert.deepEqual(effectiveEntitlements({ plan: 'gold' as never }), PLAN_ENTITLEMENTS.free);
  assert.deepEqual(effectiveEntitlements(null), PLAN_ENTITLEMENTS.free);
  assert.equal(effectiveEntitlements({ plan: 'school', limits: { maxClasses: null } }).maxClasses, HARD_MAX_CLASSES);
});

test('limit checks', () => {
  const e = effectiveEntitlements({ plan: 'free', limits: { maxClasses: 2, maxStudentsPerClass: 30 } });
  assert.equal(canCreateClass(e, 1).ok, true);
  assert.equal(canCreateClass(e, 2).ok, false);
  assert.equal(canAddStudent(e, 29).ok, true);
  assert.equal(canAddStudent(e, 30).ok, false);
});

test('teacher status never depends on the plan: only approval (or a non-suspended legacy listing) counts', () => {
  assert.equal(isTeacherActive('approved', false), true);
  assert.equal(isTeacherActive('pending', false), false);
  assert.equal(isTeacherActive(undefined, false), false);
  assert.equal(isTeacherActive('suspended', true), false);
  assert.equal(isTeacherActive('rejected', true), false);
  assert.equal(isTeacherActive(undefined, true), true);
  // The function takes no plan argument at all, so a client-controlled subscription field cannot influence it.
  assert.equal(isTeacherActive.length, 2);
});
