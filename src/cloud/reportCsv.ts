// CSV of the mastery report: one row per student per topic they have tried, plus a total per student and per class.
import { MASTERY_LABELS, masteryLevel, type ClassReport } from '../game/mastery';
import { topicInfo } from '../game/curriculum';
import { toCsv, type Cell } from './csv';

export const REPORT_CSV_HEADER = ['Student', 'Topic code', 'Topic', 'Questions answered', 'Correct', 'Accuracy %', 'Mastery'];

const pct = (n: number, c: number): number | null => (n > 0 ? Math.round((c / n) * 1000) / 10 : null);

export function reportCsv(report: ClassReport): string {
  const rows: Cell[][] = [];
  for (const s of report.students) {
    rows.push([s.name, 'ALL', 'All topics', s.n, s.c, pct(s.n, s.c), '']);
    for (const t of report.topics) {
      const st = s.topics[t.code];
      if (!st || st.n === 0) continue;
      rows.push([s.name, t.code, topicInfo(t.code)?.title ?? t.code, st.n, st.c, pct(st.n, st.c), MASTERY_LABELS[masteryLevel(st)]]);
    }
  }
  rows.push(['Whole class', 'ALL', 'All topics', report.total.n, report.total.c, pct(report.total.n, report.total.c), '']);
  for (const t of report.topics) if (t.n > 0) rows.push(['Whole class', t.code, t.title, t.n, t.c, pct(t.n, t.c), '']);
  return toCsv(REPORT_CSV_HEADER, rows);
}
