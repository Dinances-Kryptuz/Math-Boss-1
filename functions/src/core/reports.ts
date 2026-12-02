// Teacher reports and CSV export. Trusted, read-only: every call re-checks that the caller is an ACTIVE teacher who OWNS the classroom
// (suspended/rejected teachers, other teachers, students and platform administrators are all refused). Activity documents are never
// readable by clients (see firestore.rules); this is the only door.
//
// Cost: 1 classroom read + 1 roster list (<= 201) + 1 "earliest activity" read + the student-day documents inside the selected
// period (bounded: <= 92 days and <= MAX_DOCS documents). Nothing is written and no realtime listener is involved.
import { effectiveEntitlements } from '../../../src/platform/entitlements';
import { ALL_SKILLS, SKILL_LABELS } from '../../../src/game/questions';
import { isValidTimeZone } from '../../../src/game/zoned';
import type { QuestionDifficulty, SkillKey } from '../../../src/game/types';
import {
  DIFFICULTIES, FOLLOW_UP_FIRST_TRY_BELOW, MIN_ATTEMPTS_FOR_FLAG, addDays, dateKey, daysBetween, isDateKey, ratio, weekdayOfKey,
  type ActivityDoc, type Slice,
} from '../../../src/analytics/metrics';
import { toCsv, type Cell } from '../../../src/analytics/csv';
import type { Counts, DayRow, Drill, DrillRow, ExportKind, NodeRow, ReportReply, ReportRequest, SliceRow, StudentRow } from '../../../src/analytics/reportTypes';
import { SKILL_BY_ID, TOPIC_BY_ID, UNITS, UNIT_BY_ID } from '../../../src/curriculum/catalog';
import { outlineSkill, type Outline } from '../../../src/curriculum/custom';
import { ServiceError } from './errors';
import { requireTeacher } from './teacherAuth';
import type { Caller } from './service';
import type { ClockSource, Doc, DocStore, Tx } from './store';

export const REPORT_LIMITS = { maxDays: 92, defaultDays: 14, maxDocs: 6000, roster: 201 };

export type { Counts, DayRow, ExportKind, ReportReply, ReportRequest, SliceRow, StudentRow };

interface Described { unit: { id: string; name: string; level: 'unit'; source: NodeRow['source']; standards: string }; topic: { id: string; name: string; level: 'topic'; source: NodeRow['source']; standards: string }; skill: { name: string; standards: string } }
/** Where a stable skill id sits in the hierarchy, derived from the id itself (history never depends on later re-ordering). */
export function describeSkill(skillId: string, outline?: Outline): Described {
  const b = SKILL_BY_ID.get(skillId);
  if (b) {
    const u = UNIT_BY_ID.get(skillId.split('.')[0])!;
    const t = TOPIC_BY_ID.get(skillId.split('.').slice(0, 2).join('.'))!;
    return { unit: { id: u.id, name: u.name, level: 'unit', source: 'built-in', standards: u.standards }, topic: { id: t.id, name: t.name, level: 'topic', source: 'built-in', standards: '' }, skill: { name: b.name, standards: b.standards.join(', ') } };
  }
  const c = outlineSkill(outline, skillId);
  if (c) return { unit: { id: c.unit.id, name: c.unit.name, level: 'unit', source: 'teacher', standards: '' }, topic: { id: c.topic.id, name: c.topic.name, level: 'topic', source: 'teacher', standards: '' }, skill: { name: c.skill.name, standards: '' } };
  if (!skillId.includes('.')) return { unit: { id: 'legacy', name: 'Earlier practice (before the curriculum)', level: 'unit', source: 'legacy', standards: '' }, topic: { id: 'legacy.original', name: 'Original skill mix', level: 'topic', source: 'legacy', standards: '' }, skill: { name: SKILL_LABELS[skillId as SkillKey] ?? skillId, standards: '' } };
  return { unit: { id: skillId.split('.')[0], name: 'Teacher unit (no longer listed)', level: 'unit', source: 'teacher', standards: '' }, topic: { id: skillId.split('.').slice(0, 2).join('.'), name: 'Topic', level: 'topic', source: 'teacher', standards: '' }, skill: { name: 'Skill', standards: '' } };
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
  for (const k of ['skill', 'unit', 'topic', 'drill']) {
    const v = r[k];
    // A stable id is a path ("g6u1.rates.unit-rate", "g6u1", "u1abcdef.t2abcdef"); only a skill may also be a legacy key ("addition").
    const ok = v === undefined || (typeof v === 'string' && /^[A-Za-z0-9._-]{3,80}$/.test(v) && (v.includes('.') || (k === 'skill' && (ALL_SKILLS as string[]).includes(v)) || (k !== 'skill' && /^[a-z0-9]{3,12}$/.test(v) && (k === 'unit' || k === 'drill'))));
    if (!ok) throw new ServiceError('invalid-argument', `Unknown ${k === 'drill' ? 'item' : k}.`);
  }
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
    const r = validate(req, ['classroomId', 'from', 'to', 'studentId', 'skill', 'unit', 'topic', 'difficulty', 'drill']);
    return this.store.runTransaction((tx) => this.build(tx, caller, r));
  }

  async exportCsv(caller: Caller, req: ReportRequest & { kind: ExportKind }): Promise<{ ok: true; filename: string; csv: string }> {
    const r = validate(req, ['classroomId', 'from', 'to', 'studentId', 'skill', 'unit', 'topic', 'difficulty', 'drill', 'kind']);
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
      rows = [['Unit', 'Topic', 'Skill', 'Official standards', 'Source', 'Attempts', 'Correct', 'Attempt accuracy %', 'First attempts', 'First-attempt correct', 'First-attempt accuracy %', 'Students attempting'],
        ...rep.units.flatMap((u) => u.children.flatMap((t) => t.children.map((s) => [u.name, t.name, s.name, s.standards, s.source, s.att, s.cor, pct(ratio(s.cor, s.att)), s.fa, s.fac, pct(ratio(s.fac, s.fa)), s.students])))];
    }
    // Student emails are never part of an export. Display names are text written by students, so csv.ts neutralizes formulas.
    return { ok: true, filename: `math-boss-${kind}-${rep.period.from}_to_${rep.period.to}.csv`, csv: toCsv([...head, ...rows]) };
  }

  // ------------------------------------------------------------------ internals
  private teacher(tx: Tx, caller: Caller, now: number) {
    return requireTeacher(tx, caller, now);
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
    const skillF = (r.skill as string | undefined) ?? null;
    const unitF = (r.unit as string | undefined) ?? null;
    const topicF = (r.topic as string | undefined) ?? null;
    const diffF = (r.difficulty as QuestionDifficulty | undefined) ?? null;
    const filtered = !!(skillF || unitF || topicF || diffF);
    const settings = (classroom.settings ?? {}) as { curriculum?: { skills?: string[] } };
    const selected = Array.isArray(settings.curriculum?.skills) ? (settings.curriculum!.skills as string[]) : [];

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

    // Skill-side filters (skill / unit / topic) compare against the STABLE id stored with each attempt, so a later reorganisation of the
    // curriculum never rewrites history.
    const matchesSkill = (sk: string): boolean => (!skillF || sk === skillF) && (!unitF || sk.startsWith(unitF + '.')) && (!topicF || sk.startsWith(topicF + '.'));
    const sliceOf = (d: ActivityDoc): Counts & { present: boolean } => {
      if (!filtered) return { att: d.att, cor: d.cor, fa: d.fa, fac: d.fac, present: d.att + d.bAtt > 0 };
      const t = emptyCounts();
      for (const [k, s] of Object.entries(d.bySD ?? {})) {
        const [sk, df] = k.split('|');
        if (!matchesSkill(sk) || (diffF && df !== diffF)) continue;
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
    // Per-student, per-skill counts (honouring the difficulty filter), the base for the class tree, drill-down and student profile.
    const perSkill = new Map<string, Map<string, Counts>>(); // uid -> skillId -> counts (difficulty filter only)
    const diffAgg = new Map<string, Counts & { students: Set<string> }>(DIFFICULTIES.map((x) => [x, { ...emptyCounts(), students: new Set<string>() }]));
    const perStudentDiff = new Map<string, Map<string, Counts>>();
    const perStudentDays = new Map<string, Map<string, DayRow>>();
    const bump = (c: Counts, sl: Slice) => { c.att += sl.a; c.cor += sl.c; c.fa += sl.fa; c.fac += sl.fc; };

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
      const days = perStudentDays.get(d.uid) ?? new Map<string, DayRow>();
      perStudentDays.set(d.uid, days);
      days.set(d.date, { date: d.date, scheduled: day.scheduled, active: sl.present ? 1 : 0, done: !filtered && d.done ? 1 : 0, att: sl.att, cor: sl.cor, fa: sl.fa, fac: sl.fac });
      const sMap = perSkill.get(d.uid) ?? new Map<string, Counts>();
      perSkill.set(d.uid, sMap);
      const dMap = perStudentDiff.get(d.uid) ?? new Map<string, Counts>();
      perStudentDiff.set(d.uid, dMap);
      for (const [k, sl2] of Object.entries(d.bySD ?? {})) {
        const [sk, df] = k.split('|');
        if (!diffF || df === diffF) { const c = sMap.get(sk) ?? emptyCounts(); bump(c, sl2); sMap.set(sk, c); }
        if (matchesSkill(sk)) {
          const c = dMap.get(df) ?? emptyCounts(); bump(c, sl2); dMap.set(df, c);
          const a = diffAgg.get(df);
          if (a) { bump(a, sl2); if (sl2.a > 0) a.students.add(d.uid); }
        }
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
    const diffLabel = (k: string) => k[0].toUpperCase() + k.slice(1);
    const students = [...studentMap.values()].sort((a, b) => a.name.localeCompare(b.name));

    // Names for teacher-created ids come from the teacher's own outline (one read, only when such ids are involved).
    const anyCustom = [...perSkill.values()].some((m) => [...m.keys()].some((k) => k.includes('.') && !SKILL_BY_ID.has(k))) || selected.some((k) => !SKILL_BY_ID.has(k));
    const outline = anyCustom ? ((await tx.get<Doc>(`teacherQuestions/${String(classroom.ownerUid)}/meta/outline`)) as unknown as Outline | undefined) : undefined;
    const nodeFor = (skillId: string) => describeSkill(skillId, outline);

    /** Builds Unit -> Topic -> Skill from per-skill counts; `extra` ids (the class's selected skills) appear as "not practiced" when empty. */
    const buildTree = (counts: Map<string, Counts & { who: Set<string> }>, extra: string[]): NodeRow[] => {
      const units = new Map<string, NodeRow>();
      const ensure = (skillId: string) => {
        const d = nodeFor(skillId);
        let u = units.get(d.unit.id);
        if (!u) { u = { ...d.unit, ...emptyCounts(), students: 0, children: [] }; units.set(u.id, u); }
        let t = u.children.find((x) => x.id === d.topic.id);
        if (!t) { t = { ...d.topic, ...emptyCounts(), students: 0, children: [] }; u.children.push(t); }
        let sk = t.children.find((x) => x.id === skillId);
        if (!sk) { sk = { id: skillId, name: d.skill.name, level: 'skill', source: d.unit.source, standards: d.skill.standards, ...emptyCounts(), students: 0, children: [] }; t.children.push(sk); }
        return { u, t, sk };
      };
      for (const id of extra) ensure(id);
      const whoU = new Map<string, Set<string>>(); const whoT = new Map<string, Set<string>>();
      for (const [id, c] of counts) {
        const { u, t, sk } = ensure(id);
        for (const n of [u, t, sk]) { n.att += c.att; n.cor += c.cor; n.fa += c.fa; n.fac += c.fac; }
        sk.students = c.who.size;
        for (const [m, key] of [[whoU, u.id], [whoT, t.id]] as const) { const set = m.get(key) ?? new Set<string>(); c.who.forEach((x) => set.add(x)); m.set(key, set); }
      }
      for (const u of units.values()) { u.students = whoU.get(u.id)?.size ?? 0; for (const t of u.children) t.students = whoT.get(t.id)?.size ?? 0; }
      const order = (id: string) => (UNIT_BY_ID.has(id) ? UNITS.findIndex((x) => x.id === id) : id === 'legacy' ? 999 : 100);
      return [...units.values()].sort((a, b) => order(a.id) - order(b.id) || a.name.localeCompare(b.name));
    };
    const classCounts = new Map<string, Counts & { who: Set<string> }>();
    for (const [uid, m] of perSkill) {
      if (!studentMap.has(uid)) continue;
      for (const [sk, c] of m) { const a = classCounts.get(sk) ?? { ...emptyCounts(), who: new Set<string>() }; a.att += c.att; a.cor += c.cor; a.fa += c.fa; a.fac += c.fac; if (c.att > 0) a.who.add(uid); classCounts.set(sk, a); }
    }
    const usesCurriculum = selected.length > 0;
    // Unit/topic/skill filters trim the tree to what was asked for.
    const keep = (id: string) => matchesSkill(id);
    for (const k of [...classCounts.keys()]) if (!keep(k)) classCounts.delete(k);
    const legacyIds = usesCurriculum ? [] : (ALL_SKILLS as string[]);
    const units = buildTree(classCounts, [...selected, ...legacyIds].filter(keep));

    const flatSkills = (tree: NodeRow[]): SliceRow[] => tree.flatMap((u) => u.children.flatMap((t) => t.children.map((s) => ({ key: s.id, label: s.name, att: s.att, cor: s.cor, fa: s.fa, fac: s.fac, students: s.students }))));
    const skills = flatSkills(units);
    const diffRows = (m: Map<string, Counts & { students: Set<string> }>): SliceRow[] => [...m].map(([key, a]) => ({ key, label: diffLabel(key), att: a.att, cor: a.cor, fa: a.fa, fac: a.fac, students: a.students.size }));

    let detail: ReportReply['student'] = null;
    if (studentId) {
      const mine = new Map<string, Counts & { who: Set<string> }>();
      for (const [sk, c] of perSkill.get(studentId) ?? []) if (keep(sk)) mine.set(sk, { ...c, who: c.att > 0 ? new Set([studentId]) : new Set<string>() });
      const tree = buildTree(mine, []); // only what this student has practiced: everything else is simply "no data"
      const dd = new Map<string, Counts & { students: Set<string> }>(DIFFICULTIES.map((x) => [x, { ...(perStudentDiff.get(studentId)?.get(x) ?? emptyCounts()), students: new Set<string>() }]));
      const days = perStudentDays.get(studentId);
      detail = {
        row: studentMap.get(studentId) as StudentRow,
        days: [...dayMap.values()].map((d) => days?.get(d.date) ?? { date: d.date, scheduled: d.scheduled, active: 0, done: 0, ...emptyCounts() }),
        skills: flatSkills(tree),
        difficulties: diffRows(dd).map((x) => ({ ...x, students: x.att > 0 ? 1 : 0 })),
        units: tree,
      };
    }

    let drill: Drill | null = null;
    if (r.drill !== undefined) {
      const id = r.drill as string;
      const node = units.flatMap((u) => [u, ...u.children, ...u.children.flatMap((t) => t.children)]).find((n) => n.id === id);
      if (!node) throw new ServiceError('not-found', 'That unit, topic or skill has no data in this report.');
      const within = (sk: string) => sk === id || sk.startsWith(id + '.');
      const rows: DrillRow[] = [];
      for (const [uid, m] of perSkill) {
        const row = studentMap.get(uid);
        if (!row) continue;
        const c = emptyCounts();
        for (const [sk, v] of m) if (within(sk) && keep(sk)) { c.att += v.att; c.cor += v.cor; c.fa += v.fa; c.fac += v.fac; }
        if (c.att > 0) rows.push({ uid, name: row.name, ...c });
      }
      rows.sort((a, b) => a.name.localeCompare(b.name));
      drill = { id, name: node.name, level: node.level, students: rows, notPracticed: roster.size - rows.length };
    }

    return {
      ok: true,
      classroom: { id: cid, name: String(classroom.name ?? ''), timezone: tz },
      period: { from, to: effTo, today, days: Math.max(0, daysBetween(from, effTo) + 1), capped },
      filters: { skill: skillF, unit: unitF, topic: topicF, difficulty: diffF, studentId },
      usesCurriculum,
      firstRecordedDate,
      truncated,
      enrolled: roster.size,
      participating: participants.size,
      completing: filtered ? null : completers.size,
      activeToday: activeTodaySet.size,
      totals,
      students,
      days: [...dayMap.values()],
      skills,
      difficulties: diffRows(diffAgg),
      units,
      drill,
      student: detail,
    };
  }
}
