// Teacher reports and CSV export. Trusted, read-only: every call re-checks that the caller is an ACTIVE teacher who OWNS the classroom
// (suspended/rejected teachers, other teachers, students and platform administrators are all refused). Activity documents are never
// readable by clients (see firestore.rules); this is the only door.
//
// Cost: 1 classroom read + 1 roster list (<= 201) + 1 "earliest activity" read + the student-day documents inside the selected
// period (bounded: <= 92 days and <= MAX_DOCS documents). Nothing is written and no realtime listener is involved.
import { effectiveEntitlements, isTeacherActive } from '../../../src/platform/entitlements';
import { ALL_SKILLS, SKILL_LABELS } from '../../../src/game/questions';
import { isValidTimeZone } from '../../../src/game/zoned';
import type { QuestionDifficulty, SkillKey } from '../../../src/game/types';
import {
  DIFFICULTIES, FOLLOW_UP_FIRST_TRY_BELOW, MIN_ATTEMPTS_FOR_FLAG, addDays, dateKey, daysBetween, isDateKey, ratio, weekdayOfKey,
  type ActivityDoc, type Slice,
} from '../../../src/analytics/metrics';
import { toCsv, type Cell } from '../../../src/analytics/csv';
import { ServiceError } from './errors';
import { allowlistAccount, platformPath } from './platform';
import type { Caller } from './service';
import type { ClockSource, Doc, DocStore, Tx } from './store';
import type { TeacherAccount } from '../../../src/platform/types';

export const REPORT_LIMITS = { maxDays: 92, defaultDays: 14, maxDocs: 6000, roster: 201 };

export interface ReportRequest {
  classroomId: string;
  from?: string;
  to?: string;
  studentId?: string;
  skill?: string;
  difficulty?: string;
}
export type ExportKind = 'participation' | 'students' | 'skills';

export interface Counts {
  att: number;
  cor: number;
  fa: number;
  fac: number;
}
export interface StudentRow extends Counts {
  uid: string;
  name: string;
  activeDays: number;
  doneDays: number | null; // null when a skill/difficulty filter is on (completion is not skill specific)
  eligibleDays: number;
  bonusAtt: number;
  bonusCor: number;
  lastDate: string | null;
  followUp: boolean;
  activeToday: boolean;
}
export interface DayRow extends Counts {
  date: string;
  scheduled: boolean;
  active: number;
  done: number;
}
export interface SliceRow extends Counts {
  key: string;
  label: string;
  students: number;
}
export interface ReportReply {
  ok: true;
  classroom: { id: string; name: string; timezone: string };
  period: { from: string; to: string; today: string; days: number; capped: boolean };
  filters: { skill: string | null; difficulty: string | null; studentId: string | null };
  /** Date of the first recorded activity in this classroom. Before it there is NO data (not zeros). */
  firstRecordedDate: string | null;
  truncated: boolean;
  enrolled: number;
  participating: number;
  completing: number | null;
  activeToday: number;
  totals: Counts & { bonusAtt: number; bonusCor: number };
  students: StudentRow[];
  days: DayRow[];
  skills: SliceRow[];
  difficulties: SliceRow[];
  student: null | { row: StudentRow; days: DayRow[]; skills: SliceRow[]; difficulties: SliceRow[] };
}

const msOf = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : v && typeof (v as { toMillis?: unknown }).toMillis === 'function' ? (v as { toMillis(): number }).toMillis() : null);
const CID = /^[A-Za-z0-9_-]{1,64}$/;
const emptyCounts = (): Counts => ({ att: 0, cor: 0, fa: 0, fac: 0 });

function validate(req: unknown, allowed: string[]): Record<string, unknown> {
  if (!req || typeof req !== 'object' || Array.isArray(req)) throw new ServiceError('invalid-argument', 'Malformed request.');
  const r = req as Record<string, unknown>;
  for (const k of Object.keys(r)) if (!allowed.includes(k)) throw new ServiceError('invalid-argument', `Unexpected field "${k}".`);
  if (typeof r.classroomId !== 'string' || !CID.test(r.classroomId)) throw new ServiceError('invalid-argument', 'Invalid classroom.');
  for (const k of ['from', 'to']) if (r[k] !== undefined && !isDateKey(r[k])) throw new ServiceError('invalid-argument', 'Dates must be YYYY-MM-DD.');
  if (r.skill !== undefined && !(ALL_SKILLS as string[]).includes(r.skill as string)) throw new ServiceError('invalid-argument', 'Unknown skill.');
  if (r.difficulty !== undefined && !(DIFFICULTIES as string[]).includes(r.difficulty as string)) throw new ServiceError('invalid-argument', 'Unknown difficulty.');
  if (r.studentId !== undefined && (typeof r.studentId !== 'string' || !/^[A-Za-z0-9_-]{1,128}$/.test(r.studentId))) throw new ServiceError('invalid-argument', 'Invalid student.');
  return r;
}

export class ReportService {
  private store: DocStore;
  private clock: ClockSource;
  constructor(opts: { store: DocStore; clock: ClockSource }) {
    this.store = opts.store;
    this.clock = opts.clock;
  }

  async getReport(caller: Caller, req: ReportRequest): Promise<ReportReply> {
    const r = validate(req, ['classroomId', 'from', 'to', 'studentId', 'skill', 'difficulty']);
    return this.store.runTransaction((tx) => this.build(tx, caller, r));
  }

  async exportCsv(caller: Caller, req: ReportRequest & { kind: ExportKind }): Promise<{ ok: true; filename: string; csv: string }> {
    const r = validate(req, ['classroomId', 'from', 'to', 'studentId', 'skill', 'difficulty', 'kind']);
    if (!['participation', 'students', 'skills'].includes(r.kind as string)) throw new ServiceError('invalid-argument', 'Unknown export.');
    const kind = r.kind as ExportKind;
    const rep = await this.store.runTransaction(async (tx) => {
      const ent = await this.assertCsvAllowed(tx, caller);
      void ent;
      return this.build(tx, caller, r);
    });
    const pct = (n: number | null) => (n === null ? '' : Math.round(n * 1000) / 10);
    const head: Cell[][] = [[`Classroom: ${rep.classroom.name}`], [`Period: ${rep.period.from} to ${rep.period.to} (${rep.classroom.timezone})`], []];
    let rows: Cell[][];
    if (kind === 'participation') {
      rows = [['Date', 'Scheduled day', 'Students active', 'Daily Reviews completed', 'Attempts', 'Correct', 'Attempt accuracy %', 'First attempts', 'First-attempt correct', 'First-attempt accuracy %'],
        ...rep.days.map((d) => [d.date, d.scheduled, d.active, d.done, d.att, d.cor, pct(ratio(d.cor, d.att)), d.fa, d.fac, pct(ratio(d.fac, d.fa))])];
    } else if (kind === 'students') {
      rows = [['Student', 'Active days', 'Daily Reviews completed', 'Scheduled days (current schedule)', 'Attempts', 'Correct', 'Attempt accuracy %', 'First attempts', 'First-attempt correct', 'First-attempt accuracy %', 'Bonus attempts', 'Bonus correct', 'Last active in period'],
        ...rep.students.map((s) => [s.name, s.activeDays, s.doneDays, s.eligibleDays, s.att, s.cor, pct(ratio(s.cor, s.att)), s.fa, s.fac, pct(ratio(s.fac, s.fa)), s.bonusAtt, s.bonusCor, s.lastDate])];
    } else {
      rows = [['Skill', 'Attempts', 'Correct', 'Attempt accuracy %', 'First attempts', 'First-attempt correct', 'First-attempt accuracy %', 'Students attempting'],
        ...rep.skills.map((s) => [s.label, s.att, s.cor, pct(ratio(s.cor, s.att)), s.fa, s.fac, pct(ratio(s.fac, s.fa)), s.students])];
    }
    // Student emails are never part of an export. Display names are text written by students, so csv.ts neutralizes formulas.
    return { ok: true, filename: `math-boss-${kind}-${rep.period.from}_to_${rep.period.to}.csv`, csv: toCsv([...head, ...rows]) };
  }

  // ------------------------------------------------------------------ internals
  private async teacher(tx: Tx, caller: Caller, now: number) {
    if (!caller?.uid) throw new ServiceError('unauthenticated', 'Please sign in.');
    if (caller.provider !== 'google.com' || caller.emailVerified !== true || !caller.email) throw new ServiceError('permission-denied', 'Sign in with a verified Google account.');
    const email = caller.email.toLowerCase();
    const [acct, listed] = await tx.getMany<Doc>([platformPath.account(caller.uid), platformPath.allowlist(email)]);
    if (!isTeacherActive(acct?.status as never, !!listed)) throw new ServiceError('permission-denied', 'Teacher access is required.');
    return (acct as unknown as TeacherAccount | undefined) ?? allowlistAccount(caller.uid, email, now);
  }

  private async assertCsvAllowed(tx: Tx, caller: Caller): Promise<true> {
    const now = await this.clock(tx);
    const acct = await this.teacher(tx, caller, now);
    if (!effectiveEntitlements(acct).csvExport) throw new ServiceError('permission-denied', 'CSV export is not included in this plan.');
    return true;
  }

  private async build(tx: Tx, caller: Caller, r: Record<string, unknown>): Promise<ReportReply> {
    const cid = r.classroomId as string;
    const now = await this.clock(tx);
    await this.teacher(tx, caller, now);
    const classroom = await tx.get<Doc>(`classrooms/${cid}`);
    // Same answer for "does not exist" and "belongs to someone else": no probing other teachers' classrooms.
    if (!classroom || classroom.ownerUid !== caller.uid) throw new ServiceError('permission-denied', 'You do not have access to this classroom.');
    const tz = typeof classroom.timezone === 'string' && isValidTimeZone(classroom.timezone) ? classroom.timezone : 'UTC';
    const today = dateKey(now, tz);
    const to = (r.to as string | undefined) ?? today;
    const effTo = to > today ? today : to; // future dates are never reported (and never counted as missed)
    const wantFrom = (r.from as string | undefined) ?? addDays(effTo, -(REPORT_LIMITS.defaultDays - 1));
    if (r.from !== undefined && wantFrom > to) throw new ServiceError('invalid-argument', 'The start date is after the end date.');
    let from = wantFrom;
    let capped = false;
    if (daysBetween(from, effTo) + 1 > REPORT_LIMITS.maxDays) {
      from = addDays(effTo, -(REPORT_LIMITS.maxDays - 1));
      capped = true;
    }
    const skillF = (r.skill as SkillKey | undefined) ?? null;
    const diffF = (r.difficulty as QuestionDifficulty | undefined) ?? null;
    const filtered = !!(skillF || diffF);

    const members = await tx.list<Doc>(`classrooms/${cid}/members`, { field: 'status', equals: 'active' }, REPORT_LIMITS.roster);
    const roster = new Map(members.map(([uid, m]) => [uid, m]));
    let studentId: string | null = null;
    if (r.studentId !== undefined) {
      if (!roster.has(r.studentId as string)) throw new ServiceError('not-found', 'That student is not enrolled in this classroom.');
      studentId = r.studentId as string;
    }
    const first = await tx.list<ActivityDoc>(`classrooms/${cid}/activity`, undefined, 1, { field: 'date', gte: '0000-01-01', lte: '9999-12-31' });
    const firstRecordedDate = first[0]?.[1]?.date ?? null;

    const docs = from <= effTo ? await tx.list<ActivityDoc>(`classrooms/${cid}/activity`, undefined, REPORT_LIMITS.maxDocs + 1, { field: 'date', gte: from, lte: effTo }) : [];
    const truncated = docs.length > REPORT_LIMITS.maxDocs;
    // Only currently enrolled (active) students are reported. Removed students' records are kept (retention) but not shown.
    const use = docs.slice(0, REPORT_LIMITS.maxDocs).map(([, d]) => d).filter((d) => roster.has(d.uid));

    const sliceOf = (d: ActivityDoc): Counts & { present: boolean } => {
      if (!filtered) return { att: d.att, cor: d.cor, fa: d.fa, fac: d.fac, present: d.att + d.bAtt > 0 };
      const t = emptyCounts();
      for (const [k, s] of Object.entries(d.bySD ?? {})) {
        const [sk, df] = k.split('|');
        if ((skillF && sk !== skillF) || (diffF && df !== diffF)) continue;
        t.att += s.a; t.cor += s.c; t.fa += s.fa; t.fac += s.fc;
      }
      return { ...t, present: t.att > 0 };
    };

    const dayMap = new Map<string, DayRow>();
    for (let k = from; k <= effTo; k = addDays(k, 1)) dayMap.set(k, { date: k, scheduled: ((classroom.settings as { dailyQuestions?: number[] } | undefined)?.dailyQuestions?.[weekdayOfKey(k)] ?? 0) > 0, active: 0, done: 0, ...emptyCounts() });
    const studentMap = new Map<string, StudentRow>();
    const joinedKey = (uid: string): string | null => {
      const m = roster.get(uid) as Doc;
      const t = msOf(m.approvedAt) ?? msOf(m.requestedAt); // older members carry Firestore Timestamps, newer ones epoch numbers
      return t === null ? null : dateKey(t, tz);
    };
    for (const [uid, m] of roster) {
      const jk = joinedKey(uid);
      const start = [from, firstRecordedDate ?? from, jk ?? from].reduce((a, b) => (a > b ? a : b));
      let eligible = 0;
      for (let k = start; k <= effTo; k = addDays(k, 1)) if (dayMap.get(k)?.scheduled) eligible += 1;
      studentMap.set(uid, { uid, name: String(m.displayName ?? 'Student'), activeDays: 0, doneDays: filtered ? null : 0, eligibleDays: firstRecordedDate ? eligible : 0, bonusAtt: 0, bonusCor: 0, lastDate: null, followUp: false, activeToday: false, ...emptyCounts() });
    }
    type Agg = Map<string, Counts & { students: Set<string> }>;
    const skillAgg: Agg = new Map(ALL_SKILLS.map((s) => [s, { ...emptyCounts(), students: new Set<string>() }]));
    const diffAgg: Agg = new Map(DIFFICULTIES.map((s) => [s, { ...emptyCounts(), students: new Set<string>() }]));
    const perStudent = new Map<string, { skills: Agg; diffs: Agg; days: Map<string, DayRow> }>();
    const mk = (keys: string[]): Agg => new Map(keys.map((k) => [k, { ...emptyCounts(), students: new Set<string>() }]));
    const addTo = (m: Agg, k: string, s: Slice, uid: string) => {
      const a = m.get(k);
      if (!a) return;
      a.att += s.a; a.cor += s.c; a.fa += s.fa; a.fac += s.fc;
      if (s.a > 0) a.students.add(uid);
    };

    const participants = new Set<string>();
    const completers = new Set<string>();
    const activeTodaySet = new Set<string>();
    const totals = { ...emptyCounts(), bonusAtt: 0, bonusCor: 0 };
    for (const d of use) {
      const day = dayMap.get(d.date);
      const row = studentMap.get(d.uid);
      if (!day || !row) continue;
      const sl = sliceOf(d);
      if (studentId && d.uid !== studentId) { /* classroom totals still use everyone; the detail view below uses this student */ }
      if (sl.present) {
        participants.add(d.uid);
        row.activeDays += 1;
        day.active += 1;
        if (!row.lastDate || d.date > row.lastDate) row.lastDate = d.date;
        if (d.date === today) activeTodaySet.add(d.uid);
      }
      if (!filtered && d.done) {
        completers.add(d.uid);
        day.done += 1;
        if (row.doneDays !== null) row.doneDays += 1;
      }
      for (const c of ['att', 'cor', 'fa', 'fac'] as const) { row[c] += sl[c]; day[c] += sl[c]; totals[c] += sl[c]; }
      if (!filtered) { row.bonusAtt += d.bAtt; row.bonusCor += d.bCor; totals.bonusAtt += d.bAtt; totals.bonusCor += d.bCor; }
      const ps = perStudent.get(d.uid) ?? { skills: mk(ALL_SKILLS), diffs: mk(DIFFICULTIES), days: new Map<string, DayRow>() };
      perStudent.set(d.uid, ps);
      ps.days.set(d.date, { date: d.date, scheduled: day.scheduled, active: sl.present ? 1 : 0, done: !filtered && d.done ? 1 : 0, att: sl.att, cor: sl.cor, fa: sl.fa, fac: sl.fac });
      for (const [k, s] of Object.entries(d.bySD ?? {})) {
        const [sk, df] = k.split('|');
        if (diffF && df !== diffF) { /* skill table honours the difficulty filter */ } else addTo(skillAgg, sk, s, d.uid);
        if (skillF && sk !== skillF) { /* difficulty table honours the skill filter */ } else addTo(diffAgg, df, s, d.uid);
        if (!diffF || df === diffF) addTo(ps.skills, sk, s, d.uid);
        if (!skillF || sk === skillF) addTo(ps.diffs, df, s, d.uid);
      }
    }
    // Active today even if today is outside the selected period: one small extra query, only when needed.
    if (!(today >= from && today <= effTo)) {
      const t = await tx.list<ActivityDoc>(`classrooms/${cid}/activity`, undefined, REPORT_LIMITS.roster, { field: 'date', gte: today, lte: today });
      for (const [, d] of t) if (roster.has(d.uid) && d.att + d.bAtt > 0) activeTodaySet.add(d.uid);
    }
    for (const row of studentMap.values()) {
      row.activeToday = activeTodaySet.has(row.uid);
      row.followUp = row.fa >= MIN_ATTEMPTS_FOR_FLAG && (ratio(row.fac, row.fa) ?? 1) < FOLLOW_UP_FIRST_TRY_BELOW;
    }
    const toSlices = (m: Agg, labels: (k: string) => string): SliceRow[] => [...m].map(([key, a]) => ({ key, label: labels(key), att: a.att, cor: a.cor, fa: a.fa, fac: a.fac, students: a.students.size }));
    const skillLabel = (k: string) => SKILL_LABELS[k as SkillKey] ?? k;
    const diffLabel = (k: string) => k[0].toUpperCase() + k.slice(1);
    const students = [...studentMap.values()].sort((a, b) => a.name.localeCompare(b.name));
    let detail: ReportReply['student'] = null;
    if (studentId) {
      const ps = perStudent.get(studentId);
      detail = {
        row: studentMap.get(studentId) as StudentRow,
        days: [...dayMap.values()].map((d) => ps?.days.get(d.date) ?? { date: d.date, scheduled: d.scheduled, active: 0, done: 0, ...emptyCounts() }),
        skills: toSlices(ps?.skills ?? mk(ALL_SKILLS), skillLabel),
        difficulties: toSlices(ps?.diffs ?? mk(DIFFICULTIES), diffLabel),
      };
    }
    return {
      ok: true,
      classroom: { id: cid, name: String(classroom.name ?? ''), timezone: tz },
      period: { from, to: effTo, today, days: Math.max(0, daysBetween(from, effTo) + 1), capped },
      filters: { skill: skillF, difficulty: diffF, studentId },
      firstRecordedDate,
      truncated,
      enrolled: roster.size,
      participating: participants.size,
      completing: filtered ? null : completers.size,
      activeToday: activeTodaySet.size,
      totals,
      students,
      days: [...dayMap.values()],
      skills: toSlices(skillAgg, skillLabel),
      difficulties: toSlices(diffAgg, diffLabel),
      student: detail,
    };
  }
}
