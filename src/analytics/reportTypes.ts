// Shapes returned by the trusted report callables (functions/src/core/reports.ts). Shared with the teacher UI; no logic here.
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

