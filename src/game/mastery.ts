// Per-topic results and the mastery level a teacher sees. Pure functions: the server records results, everything else reads them.
import { topicInfo } from './curriculum';

export interface TopicStat {
  /** Questions answered. */
  n: number;
  /** Questions answered correctly. */
  c: number;
  /** The most recent results, oldest first ('1' right, '0' wrong). */
  r: string;
}

export type MasteryLevel = 'none' | 'started' | 'support' | 'developing' | 'proficient' | 'mastered';

export const RECENT_WINDOW = 8;

export const MASTERY_LABELS: Record<MasteryLevel, string> = {
  none: 'Not started',
  started: 'Just started',
  support: 'Needs support',
  developing: 'Developing',
  proficient: 'Proficient',
  mastered: 'Mastered',
};

/** Records one Daily Review result on a player document (mutates it). */
export function recordTopicResult(player: { topics?: Record<string, TopicStat> }, topic: string, correct: boolean): void {
  const topics = (player.topics ??= {});
  const t = (topics[topic] ??= { n: 0, c: 0, r: '' });
  t.n += 1;
  if (correct) t.c += 1;
  t.r = (t.r + (correct ? '1' : '0')).slice(-RECENT_WINDOW);
}

/** Share of the recent results that were right, 0 to 1 (null when nothing has been answered). */
export function recentRate(t: TopicStat | undefined): number | null {
  if (!t || !t.r) return null;
  let right = 0;
  for (const ch of t.r) if (ch === '1') right += 1;
  return right / t.r.length;
}

/**
 * Mastery rests on RECENT work, so a student who improves is not held back by early misses:
 *   under 3 answers: just started; recent under 60%: needs support; under 80%: developing;
 *   80% or more: proficient; 90% or more over at least 8 answers: mastered.
 */
export function masteryLevel(t: TopicStat | undefined): MasteryLevel {
  if (!t || t.n === 0) return 'none';
  if (t.n < 3) return 'started';
  const r = recentRate(t) ?? 0;
  if (r < 0.6) return 'support';
  if (r < 0.8) return 'developing';
  if (r >= 0.9 && t.n >= RECENT_WINDOW) return 'mastered';
  return 'proficient';
}

export const accuracy = (n: number, c: number): number | null => (n > 0 ? c / n : null);

// ---------------------------------------------------------------------------------------------------- teacher report
export interface ReportStudent {
  uid: string;
  name: string;
  status: 'active' | 'removed';
  n: number;
  c: number;
  topics: Record<string, TopicStat>;
}

export interface TopicRollup {
  code: string;
  title: string;
  domain: string;
  /** Answers by every student in the class. */
  n: number;
  c: number;
  /** Students who have answered at least one question on this topic. */
  students: number;
  levels: Record<MasteryLevel, number>;
}

export interface ClassReport {
  students: ReportStudent[];
  topics: TopicRollup[];
  total: { n: number; c: number };
}

const EMPTY_LEVELS = (): Record<MasteryLevel, number> => ({ none: 0, started: 0, support: 0, developing: 0, proficient: 0, mastered: 0 });

/** Builds the class report from the roster. `shown` lists the topic codes to include even when nobody has answered them yet. */
export function buildReport(
  people: { uid: string; name: string; status: 'active' | 'removed'; topics?: Record<string, TopicStat> }[],
  shown: string[],
): ClassReport {
  const students: ReportStudent[] = people.map((p) => {
    const topics = p.topics ?? {};
    let n = 0;
    let c = 0;
    for (const t of Object.values(topics)) {
      n += t.n;
      c += t.c;
    }
    return { uid: p.uid, name: p.name, status: p.status, n, c, topics };
  });
  const codes: string[] = [...shown];
  for (const s of students) for (const code of Object.keys(s.topics)) if (!codes.includes(code)) codes.push(code);
  const active = students.filter((s) => s.status === 'active');
  const topics: TopicRollup[] = codes.map((code) => {
    const info = topicInfo(code);
    const roll: TopicRollup = { code, title: info?.title ?? code, domain: info?.domain ?? 'FL', n: 0, c: 0, students: 0, levels: EMPTY_LEVELS() };
    for (const s of active) {
      const t = s.topics[code];
      roll.levels[masteryLevel(t)] += 1;
      if (t && t.n > 0) {
        roll.n += t.n;
        roll.c += t.c;
        roll.students += 1;
      }
    }
    return roll;
  });
  const total = active.reduce((a, s) => ({ n: a.n + s.n, c: a.c + s.c }), { n: 0, c: 0 });
  return { students, topics, total };
}
