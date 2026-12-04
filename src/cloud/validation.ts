// Pure input rules shared by the client UI, the server router and the tests. The server re-validates everything it receives.
import { ALL_SKILLS } from '../game/questions';
import type { BossDifficulty, DifficultyPreset, Settings } from '../game/types';
import type { ClassroomSettings, GradeLevel } from './types';

export const GRADE_LEVELS: GradeLevel[] = ['K', '1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11', '12', 'Mixed'];
export const NAME_MAX = 60;
export const DISPLAY_NAME_MIN = 2;
export const DISPLAY_NAME_MAX = 24;
const PRESETS: DifficultyPreset[] = ['foundations', 'balanced', 'challenge'];
const BOSS_LEVELS: BossDifficulty[] = ['easy', 'normal', 'hard'];

export type Checked<T> = { ok: true; value: T } | { ok: false; error: string };

/** A character nickname: no real-name collection, no contact details. */
export function validateDisplayName(input: string): Checked<string> {
  const name = input.trim().replace(/\s+/g, ' ');
  if (name.length < DISPLAY_NAME_MIN || name.length > DISPLAY_NAME_MAX) {
    return { ok: false, error: `Pick a nickname between ${DISPLAY_NAME_MIN} and ${DISPLAY_NAME_MAX} characters.` };
  }
  if (!/^[\p{L}\p{N} _.'-]+$/u.test(name)) return { ok: false, error: 'Use letters, numbers, spaces, and . _ - \' only.' };
  return { ok: true, value: name };
}

export function isValidTimezone(tz: string): boolean {
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: tz });
    return tz.length > 0 && tz.length <= 64;
  } catch {
    return false;
  }
}

export function validateSettings(s: Settings): Checked<ClassroomSettings> {
  if (!PRESETS.includes(s.difficultyPreset)) return { ok: false, error: 'Unknown question difficulty.' };
  if (!BOSS_LEVELS.includes(s.bossDifficulty)) return { ok: false, error: 'Unknown boss difficulty.' };
  if (s.skills.length < 1 || s.skills.some((k) => !ALL_SKILLS.includes(k))) return { ok: false, error: 'Choose at least one math skill.' };
  if (s.dailyQuestions.length !== 7 || s.dailyQuestions.some((n) => !Number.isInteger(n) || n < 0 || n > 20)) {
    return { ok: false, error: 'Daily Review needs a whole number from 0 to 20 for each day.' };
  }
  return { ok: true, value: { ...s, skills: [...new Set(s.skills)], dailyQuestions: [...s.dailyQuestions] } };
}
