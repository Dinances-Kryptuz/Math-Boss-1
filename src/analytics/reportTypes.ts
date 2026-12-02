// Shapes returned by the trusted report callables (functions/src/core/reports.ts). Shared with the teacher UI; no logic here.
export interface ReportRequest {
  classroomId: string;
  from?: string;
  to?: string;
  studentId?: string;
  skill?: string; // a stable skill id (built-in or teacher outline) or a legacy skill key
  unit?: string; // restrict to one unit (stable id)
  topic?: string; // restrict to one topic (stable id)
  difficulty?: string;
  /** A unit, topic or skill id: the reply also lists which students practiced it and how they did. */
  drill?: string;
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
/** One node of the Unit -> Topic -> Skill tree, with real counts. `att === 0` means "not practiced" (never shown as 0%). */
export interface NodeRow extends Counts {
  id: string;
  name: string;
  level: 'unit' | 'topic' | 'skill';
  source: 'built-in' | 'teacher' | 'legacy';
  standards: string; // official Ohio codes for built-in nodes; empty for teacher and legacy nodes (never inferred)
  students: number; // students with at least one attempt here
  children: NodeRow[];
}
export interface DrillRow extends Counts { uid: string; name: string }
export interface Drill { id: string; name: string; level: 'unit' | 'topic' | 'skill'; students: DrillRow[]; notPracticed: number }

export interface ReportReply {
  ok: true;
  classroom: { id: string; name: string; timezone: string };
  period: { from: string; to: string; today: string; days: number; capped: boolean };
  filters: { skill: string | null; unit: string | null; topic: string | null; difficulty: string | null; studentId: string | null };
  /** True when the class practices from the Grade 6 curriculum (selected skills); false for the original skill mix. */
  usesCurriculum: boolean;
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
  /** Class-wide Unit -> Topic -> Skill performance (honours the date and difficulty filters). */
  units: NodeRow[];
  drill: Drill | null;
  student: null | { row: StudentRow; days: DayRow[]; skills: SliceRow[]; difficulties: SliceRow[]; units: NodeRow[] };
}

