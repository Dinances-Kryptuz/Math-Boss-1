// Shared helpers for the Grade 6 generators. Generators are PURE and deterministic: all variety comes from the seeded `G`.
import { formatDecimal, formatRat, rat, type Rat } from '../rational';

export type Diff = 'easy' | 'medium' | 'hard';

export interface G {
  int(lo: number, hi: number): number;
  pick<T>(items: readonly T[]): T;
  shuffle<T>(items: readonly T[]): T[];
  chance(p: number): boolean;
  /** Two different first names. */
  names(): [string, string];
}

/** What every generator returns. `structure` names the mathematical structure so variety can be measured. */
export interface GQ {
  type: 'numeric' | 'choice';
  prompt: string;
  /** numeric: the exact answer. choice: the text of the correct choice. */
  answer: Rat | string;
  choices?: string[];
  hint1: string;
  hint2: string;
  explanation: string;
  structure: string;
  /** Inputs the generator used, so a test can recompute the answer independently. Numbers/strings only. */
  facts?: Record<string, number | string | number[]>;
}
export type Generator = (g: G, d: Diff) => GQ;

const NAMES = ['Maya', 'Jamal', 'Sofia', 'Liam', 'Aiden', 'Priya', 'Carlos', 'Zoe', 'Noah', 'Amara', 'Ethan', 'Lena', 'Omar', 'Chloe', 'Diego', 'Hana'];
export const makeG = (rng: () => number): G => {
  const int = (lo: number, hi: number) => lo + Math.floor(rng() * (hi - lo + 1));
  const shuffle = <T,>(a: readonly T[]): T[] => {
    const o = [...a];
    for (let i = o.length - 1; i > 0; i--) { const j = int(0, i); [o[i], o[j]] = [o[j], o[i]]; }
    return o;
  };
  return {
    int,
    pick: (a) => a[Math.floor(rng() * a.length)],
    shuffle,
    chance: (p) => rng() < p,
    names: () => { const s = shuffle(NAMES); return [s[0], s[1]]; },
  };
};

export const F = (r: Rat, mixed = false): string => formatRat(r, mixed);
/** Exact decimal text for a rational that terminates (every decimal generator builds such values). */
export const Dec = (r: Rat): string => {
  const s = formatDecimal(r);
  if (s === null) throw new Error('non-terminating decimal');
  return s;
};
export const money = (r: Rat): string => {
  const v = Number(formatDecimal(r) ?? 'NaN');
  return `$${v.toFixed(2)}`;
};
export { rat };

/** Numeric-answer question. */
export const num = (structure: string, prompt: string, answer: Rat, hint1: string, hint2: string, explanation: string): GQ => ({ type: 'numeric', prompt, answer, hint1, hint2, explanation, structure });

/** Multiple-choice question with a single correct choice. Distractors must already be distinct and wrong. */
export function mc(g: G, structure: string, prompt: string, correct: string, wrong: string[], hint1: string, hint2: string, explanation: string, keepOrder = false): GQ {
  const uniq = [...new Set(wrong.filter((w) => w !== correct))].slice(0, 3);
  const choices = keepOrder ? [correct, ...uniq] : g.shuffle([correct, ...uniq]);
  return { type: 'choice', prompt, answer: correct, choices, hint1, hint2, explanation, structure };
}
/** Same, with the choices given as numbers. */
export function mcNum(g: G, structure: string, prompt: string, correct: Rat, wrong: Rat[], hint1: string, hint2: string, explanation: string): GQ {
  const seen = new Set([F(correct)]);
  const ws: string[] = [];
  for (const w of wrong) { const t = F(w); if (!seen.has(t)) { seen.add(t); ws.push(t); } }
  const q = mc(g, structure, prompt, F(correct), ws, hint1, hint2, explanation);
  return { ...q, type: 'numeric', answer: correct };
}
export const plural = (n: number, one: string, many = one + 's') => (n === 1 ? one : many);
export const sum = (a: number[]) => a.reduce((x, y) => x + y, 0);
export const median = (a: number[]): number => {
  const s = [...a].sort((x, y) => x - y);
  const m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};
/** Quartiles by the middle-of-halves method taught in Grade 6 (the median is excluded from both halves when n is odd). */
export const quartiles = (a: number[]): { q1: number; q3: number } => {
  const s = [...a].sort((x, y) => x - y);
  const h = s.length >> 1;
  const lower = s.slice(0, h);
  const upper = s.slice(s.length % 2 ? h + 1 : h);
  return { q1: median(lower), q3: median(upper) };
};
