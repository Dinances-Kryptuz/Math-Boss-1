// Shared pieces for the Grade 6 question generators. Everything here is pure and deterministic given the rng.
import { pick, randInt } from '../rng';
import type { QuestionDifficulty } from '../types';

export type Rng = () => number;
export interface Core {
  prompt: string;
  /** Always a finite number with at most 4 decimal places. */
  answer: number;
  /** What to remember. */
  hint1: string;
  /** The worked steps for THIS question (shown, with the answer, after a miss). */
  hint2: string;
}
export type Gen = (rng: Rng, d: QuestionDifficulty) => Core;

export const ri = randInt;
export { pick };
export const MINUS = '−';

export const gcd = (a: number, b: number): number => (b === 0 ? Math.abs(a) : gcd(b, a % b));
export const lcm = (a: number, b: number): number => (a / gcd(a, b)) * b;
/** Round away floating point dust (all answers are exact decimals with few places). */
export const r6 = (x: number): number => Math.round(x * 1e6) / 1e6;
/** A number as text: real minus sign, no trailing zeros. */
export function fmt(x: number): string {
  const s = String(r6(x) + 0);
  return s.startsWith('-') ? MINUS + s.slice(1) : s;
}
/** A decimal with a fixed number of places (keeps trailing zeros, e.g. money). */
export function fix(x: number, places: number): string {
  const s = r6(x).toFixed(places);
  return s.startsWith('-') ? MINUS + s.slice(1) : s;
}
export const money = (x: number): string => `$${fix(x, 2)}`;
export const frac = (n: number, d: number): string => `${n}/${d}`;
/** 7/2 -> "3 1/2" (a mixed number), 6/3 -> "2". */
export function mixed(n: number, d: number): string {
  const g = gcd(n, d);
  const nn = n / g;
  const dd = d / g;
  const whole = Math.floor(nn / dd);
  const rem = nn - whole * dd;
  if (rem === 0) return String(whole);
  return whole === 0 ? frac(rem, dd) : `${whole} ${frac(rem, dd)}`;
}
/** The templates cross-check their own arithmetic: two independent ways must agree, or the question is not served. */
export function agree(a: number, b: number, what: string): number {
  if (!Number.isFinite(a) || !Number.isFinite(b) || Math.abs(a - b) > 1e-9) throw new Error(`question check failed (${what}): ${a} vs ${b}`);
  return a;
}
export const sum = (xs: number[]): number => xs.reduce((s, x) => s + x, 0);
export function shuffled<T>(rng: Rng, items: readonly T[]): T[] {
  const a = [...items];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
/** a, b with gcd 1 and a != b. */
export function coprimePair(rng: Rng, lo: number, hi: number): [number, number] {
  for (let i = 0; i < 200; i++) {
    const a = ri(rng, lo, hi);
    const b = ri(rng, lo, hi);
    if (a !== b && gcd(a, b) === 1) return [a, b];
  }
  return [lo, lo + 1];
}
export const byLevel = <T>(d: QuestionDifficulty, easy: T, medium: T, hard: T): T => (d === 'easy' ? easy : d === 'medium' ? medium : hard);
export const sortNum = (xs: number[]): number[] => [...xs].sort((a, b) => a - b);
export function median(sortedXs: number[]): number {
  const n = sortedXs.length;
  const m = n >> 1;
  return n % 2 ? sortedXs[m] : (sortedXs[m - 1] + sortedXs[m]) / 2;
}
/** Quartiles by the usual middle-school rule: the median splits the data, and for an odd count it belongs to neither half. */
export function quartiles(sortedXs: number[]): [number, number, number] {
  const n = sortedXs.length;
  const lower = sortedXs.slice(0, n >> 1);
  const upper = sortedXs.slice(n % 2 ? (n >> 1) + 1 : n >> 1);
  return [median(lower), median(sortedXs), median(upper)];
}
export const list = (xs: number[]): string => xs.map(fmt).join(', ');
