import assert from 'node:assert/strict';
import test from 'node:test';
import { defaultSettings } from '../game/sample';
import { DISPLAY_NAME_MAX, GRADE_LEVELS, isValidTimezone, validateDisplayName, validateSettings } from './validation';

test('student nicknames: short, plain, no contact details', () => {
  assert.deepEqual(validateDisplayName('  Star   Fox  '), { ok: true, value: 'Star Fox' });
  assert.equal(validateDisplayName('A').ok, false);
  assert.equal(validateDisplayName('x'.repeat(DISPLAY_NAME_MAX + 1)).ok, false);
  assert.equal(validateDisplayName('kid@school.org').ok, false);
  assert.equal(validateDisplayName('<script>').ok, false);
  assert.equal(validateDisplayName('=1+1').ok, false); // would be a spreadsheet formula
  assert.equal(validateDisplayName("Zoë O'Neil-2").ok, true);
});

test('time zones and grade levels', () => {
  assert.ok(isValidTimezone('America/Chicago'));
  assert.ok(!isValidTimezone('Mars/Olympus'));
  assert.ok(GRADE_LEVELS.includes('K') && GRADE_LEVELS.includes('Mixed'));
});

test('settings validation rejects bad input, de-duplicates skills and copies arrays', () => {
  assert.equal(validateSettings({ ...defaultSettings(), dailyQuestions: [10, 10, 10, 10, 10, 0] }).ok, false);
  assert.equal(validateSettings({ ...defaultSettings(), dailyQuestions: [21, 0, 0, 0, 0, 0, 0] }).ok, false);
  assert.equal(validateSettings({ ...defaultSettings(), skills: [] }).ok, false);
  const s = { ...defaultSettings(), skills: ['addition' as const, 'addition' as const] };
  const r = validateSettings(s);
  assert.ok(r.ok);
  assert.deepEqual(r.value.skills, ['addition']);
  assert.notEqual(r.value.dailyQuestions, s.dailyQuestions);
});

test('default classroom settings match the prototype game defaults exactly (no balance change)', () => {
  const d = defaultSettings();
  assert.deepEqual(d.dailyQuestions, [10, 10, 10, 10, 10, 0, 0]);
  assert.equal(d.bossDifficulty, 'normal');
  assert.equal(d.difficultyPreset, 'balanced');
  assert.equal(d.bonusEnabled, true);
  assert.equal(d.requireMathForUpgrades, false);
});
