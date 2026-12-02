// Exact rational arithmetic and answer grading. Answers are NEVER compared as floating point: "0.75", "3/4", "75/100" and "6/8" are
// all the same rational number, and 0.1 + 0.2 style rounding cannot occur. Magnitudes are capped so JS integers stay exact.
export interface Rat {
  n: number; // numerator (carries the sign)
  d: number; // denominator, always > 0
}

const LIMIT = 1_000_000_000;
export const gcd = (a: number, b: number): number => {
  a = Math.abs(a);
  b = Math.abs(b);
  while (b) [a, b] = [b, a % b];
  return a;
};
export const lcm = (a: number, b: number): number => (a / gcd(a, b)) * b;

export function rat(n: number, d = 1): Rat {
  if (!Number.isInteger(n) || !Number.isInteger(d) || d === 0) throw new Error(`invalid rational ${n}/${d}`);
  if (d < 0) { n = -n; d = -d; }
  const g = gcd(n, d) || 1;
  return { n: n / g, d: d / g };
}
export const add = (a: Rat, b: Rat): Rat => rat(a.n * b.d + b.n * a.d, a.d * b.d);
export const sub = (a: Rat, b: Rat): Rat => rat(a.n * b.d - b.n * a.d, a.d * b.d);
export const mul = (a: Rat, b: Rat): Rat => rat(a.n * b.n, a.d * b.d);
export const div = (a: Rat, b: Rat): Rat => {
  if (b.n === 0) throw new Error('division by zero');
  return rat(a.n * b.d, a.d * b.n);
};
export const eq = (a: Rat, b: Rat): boolean => a.n === b.n && a.d === b.d; // both reduced
export const cmp = (a: Rat, b: Rat): number => Math.sign(a.n * b.d - b.n * a.d);
export const isInt = (a: Rat): boolean => a.d === 1;
export const toNumber = (a: Rat): number => a.n / a.d;

/** A decimal string such as "-3.25" or ".5" as an exact rational, or null. */
function fromDecimal(s: string): Rat | null {
  const m = /^(-?)(\d*)(?:\.(\d+))?$/.exec(s);
  if (!m || (m[2] === '' && m[3] === undefined)) return null;
  const frac = m[3] ?? '';
  if (frac.length > 6 || (m[2] + frac).length > 12) return null;
  const n = Number((m[2] || '0') + frac);
  return rat(m[1] ? -n : n, 10 ** frac.length);
}

/**
 * What a student may type: integers, decimals, fractions ("3/4"), mixed numbers ("1 1/2", "-2 3/5"), a leading $ or trailing %, and
 * thousands commas. Returns null when it is not a number (the server then rejects it WITHOUT counting an attempt).
 */
export function parseRational(raw: string): Rat | null {
  let t = raw.trim();
  if (!t || t.length > 40) return null;
  t = t.replace(/^\$/, '').replace(/%$/, '').trim();
  if (/^-?\d{1,3}(,\d{3})+(\.\d+)?$/.test(t)) t = t.replace(/,/g, '');
  const mixed = /^(-?)(\d+)\s+(\d+)\s*\/\s*(\d+)$/.exec(t);
  if (mixed) {
    const [, sign, w, n, d] = mixed;
    if (Number(d) === 0 || Number(w) > LIMIT || Number(n) > LIMIT || Number(d) > LIMIT) return null;
    const v = add(rat(Number(w)), rat(Number(n), Number(d)));
    return sign ? rat(-v.n, v.d) : v;
  }
  const frac = /^(-?)(\d+)\s*\/\s*(\d+)$/.exec(t);
  if (frac) {
    const [, sign, n, d] = frac;
    if (Number(d) === 0 || Number(n) > LIMIT || Number(d) > LIMIT) return null;
    return rat(sign ? -Number(n) : Number(n), Number(d));
  }
  return fromDecimal(t.replace(/\s/g, ''));
}

/** "3/4", "-2", "1 1/2" (mixed only when asked). Always exact. */
export function formatRat(r: Rat, mixed = false): string {
  if (r.d === 1) return String(r.n);
  if (mixed && Math.abs(r.n) > r.d) {
    const w = Math.trunc(r.n / r.d);
    return `${w} ${Math.abs(r.n) % r.d}/${r.d}`;
  }
  return `${r.n}/${r.d}`;
}
/** Exact decimal text, or null when the decimal does not terminate. */
export function formatDecimal(r: Rat): string | null {
  let d = r.d;
  let twos = 0, fives = 0;
  while (d % 2 === 0) { d /= 2; twos++; }
  while (d % 5 === 0) { d /= 5; fives++; }
  if (d !== 1) return null;
  const places = Math.max(twos, fives);
  const scaled = (Math.abs(r.n) * 10 ** places) / r.d;
  const s = String(Math.round(scaled)).padStart(places + 1, '0');
  const out = places ? `${s.slice(0, -places)}.${s.slice(-places)}` : s;
  return r.n < 0 ? `-${out}` : out;
}

export type AnswerSpec = { kind: 'rational'; value: Rat } | { kind: 'choice'; correct: string };
export type Verdict = 'correct' | 'wrong' | 'invalid';

/** Authoritative grading (server only). `choices` is the list shown for choice questions. */
export function gradeAnswer(spec: AnswerSpec, choices: readonly string[] | undefined, raw: string): Verdict {
  if (spec.kind === 'choice') {
    const t = raw.trim();
    if (!choices || !choices.includes(t)) return 'invalid';
    return t === spec.correct ? 'correct' : 'wrong';
  }
  if (choices) {
    // numeric-valued choice list: the submission must be one of the offered choices (compared exactly as numbers)
    const v = parseRational(raw);
    if (!v) return 'invalid';
    const offered = choices.map((c) => parseRational(c));
    if (!offered.some((o) => o && eq(o, v))) return 'invalid';
    return eq(v, spec.value) ? 'correct' : 'wrong';
  }
  const v = parseRational(raw);
  if (!v) return 'invalid';
  return eq(v, spec.value) ? 'correct' : 'wrong';
}
