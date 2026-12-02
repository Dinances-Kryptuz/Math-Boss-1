// Educational analytics: pure functions shared by the trusted functions and the tests. No Firebase, no React.
//
// Terms (used everywhere in the product and docs):
//   attempt            an ACCEPTED answer submission: a valid, well-formed answer to the student's current question (right or wrong).
//                      Rejected, stale, non-numeric, duplicate (replayed) and locked submissions are never attempts.
//   participation      a student with >= 1 attempt on a classroom-local date. A wrong attempt counts; viewing a question does not.
//   first attempt      the first accepted attempt at a question. First-attempt accuracy = questions answered correctly on that first
//                      attempt / questions that received a first attempt. It is NOT derived from coins.
//   attempt accuracy   correct attempts / attempts.
// Mastery is deliberately never calculated: reports show demonstrated accuracy only.
import { zonedParts } from '../game/zoned';
import type { QuestionDifficulty } from '../game/types';

export const DIFFICULTIES: QuestionDifficulty[] = ['easy', 'medium', 'hard'];

/** Counters for one slice (a skill or a difficulty) of one student-day. Short keys keep the documents small. */
export interface Slice {
  a: number; // attempts
  c: number; // correct attempts
  fa: number; // first attempts (questions that received a first accepted attempt)
  fc: number; // first attempts that were correct
}

/** classrooms/{cid}/activity/{YYYY-MM-DD}_{uid}: one bounded document per student per classroom-local day. */
export interface ActivityDoc {
  uid: string;
  date: string; // classroom-local YYYY-MM-DD (the educational reporting date, not the campaign week)
  att: number;
  cor: number;
  fa: number;
  fac: number;
  bAtt: number; // Bonus Question attempts (one per question, always a first attempt)
  bCor: number;
  done?: boolean; // Daily Review completed on this date (set once)
  doneAt?: number;
  firstAt: number;
  lastAt: number;
  /** Outcomes by `${skill}|${difficulty}` (at most 6 x 3 keys). Skill-only and difficulty-only views are sums over this map. */
  bySD: Record<string, Slice>;
}

export interface AttemptEvent {
  uid: string;
  now: number;
  tz: string;
  kind: 'daily' | 'bonus';
  correct: boolean;
  first: boolean;
  /** Stable skill id: a built-in curriculum path (g6u1.rates.unit-rate), a teacher-outline path, or a legacy key (addition). */
  skill?: string;
  difficulty?: QuestionDifficulty;
  /** Daily Review completed by this accepted attempt (decided by the service from the teacher's configured schedule). */
  completed?: boolean;
}

/** Classroom-local calendar date. DST and midnight boundaries follow the IANA zone, never the device. */
export function dateKey(t: number, tz: string): string {
  const p = zonedParts(t, tz);
  return `${String(p.year).padStart(4, '0')}-${String(p.month).padStart(2, '0')}-${String(p.day).padStart(2, '0')}`;
}

export const activityId = (date: string, uid: string): string => `${date}_${uid}`;
export const isDateKey = (s: unknown): s is string => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s + 'T00:00:00Z'));

/** Adds n calendar days to a YYYY-MM-DD key (pure calendar arithmetic, so it is DST-proof). */
export function addDays(key: string, n: number): string {
  const d = new Date(key + 'T00:00:00Z');
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}
export const daysBetween = (from: string, to: string): number => Math.round((Date.parse(to + 'T00:00:00Z') - Date.parse(from + 'T00:00:00Z')) / 86_400_000);
/** 0 = Monday ... 6 = Sunday, matching Settings.dailyQuestions. */
export const weekdayOfKey = (key: string): number => (new Date(key + 'T00:00:00Z').getUTCDay() + 6) % 7;

const emptySlice = (): Slice => ({ a: 0, c: 0, fa: 0, fc: 0 });
function bump(s: Slice | undefined, e: AttemptEvent): Slice {
  const o = s ? { ...s } : emptySlice();
  o.a += 1;
  if (e.correct) o.c += 1;
  if (e.first) {
    o.fa += 1;
    if (e.correct) o.fc += 1;
  }
  return o;
}

/** The new student-day document after one ACCEPTED attempt. Pure; callers decide what is accepted. */
export function recordAttempt(prev: ActivityDoc | undefined, e: AttemptEvent): ActivityDoc {
  const date = dateKey(e.now, e.tz);
  const d: ActivityDoc = prev
    ? { ...prev, bySD: { ...prev.bySD } }
    : { uid: e.uid, date, att: 0, cor: 0, fa: 0, fac: 0, bAtt: 0, bCor: 0, firstAt: e.now, lastAt: e.now, bySD: {} };
  d.lastAt = e.now;
  if (e.kind === 'bonus') {
    d.bAtt += 1;
    if (e.correct) d.bCor += 1;
    return d; // Bonus questions have no skill/difficulty tags and do not enter the Daily Review accuracy figures
  }
  d.att += 1;
  if (e.correct) d.cor += 1;
  if (e.first) {
    d.fa += 1;
    if (e.correct) d.fac += 1;
  }
  if (e.skill && e.difficulty) {
    const k = `${e.skill}|${e.difficulty}`;
    d.bySD[k] = bump(d.bySD[k], e);
  }
  if (e.completed && !d.done) {
    d.done = true;
    d.doneAt = e.now;
  }
  return d;
}

/** A ratio, or null when there is nothing to divide by. Null is shown as "no data", never as 0%. */
export const ratio = (num: number, den: number): number | null => (den > 0 ? num / den : null);

export interface Totals {
  att: number;
  cor: number;
  fa: number;
  fac: number;
  bAtt: number;
  bCor: number;
  doneDays: number;
  activeDays: number;
  lastDate: string | null;
}
export const emptyTotals = (): Totals => ({ att: 0, cor: 0, fa: 0, fac: 0, bAtt: 0, bCor: 0, doneDays: 0, activeDays: 0, lastDate: null });
export function addDoc(t: Totals, d: ActivityDoc): void {
  t.att += d.att;
  t.cor += d.cor;
  t.fa += d.fa;
  t.fac += d.fac;
  t.bAtt += d.bAtt;
  t.bCor += d.bCor;
  if (d.done) t.doneDays += 1;
  if (d.att + d.bAtt > 0) {
    t.activeDays += 1;
    if (!t.lastDate || d.date > t.lastDate) t.lastDate = d.date;
  }
}
export const attemptAccuracy = (t: Pick<Totals, 'att' | 'cor'>): number | null => ratio(t.cor, t.att);
export const firstAttemptAccuracy = (t: Pick<Totals, 'fa' | 'fac'>): number | null => ratio(t.fac, t.fa);

/** Below this many first attempts a "needs practice" flag would be noise, so none is raised. */
export const MIN_ATTEMPTS_FOR_FLAG = 5;
export const FOLLOW_UP_FIRST_TRY_BELOW = 0.5;
