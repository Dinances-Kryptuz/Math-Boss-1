// Unit 5 (g6u5): equations, inequalities and variable relationships. Nonnegative values only (Grade 6).
import { add, eq, mul, rat, sub, type Rat } from '../rational';
import { Dec, F, mc, mcNum, num, type Diff, type G, type GQ } from './kit';
import type { GenDef } from './types';

const T = (id: string, make: GenDef['make'], verify: GenDef['verify'], diffs?: Diff[]): GenDef => ({ id, skill: id.split('/')[0], make, verify, ...(diffs ? { diffs } : {}) });
const W = (q: GQ, facts: GQ['facts']): GQ => ({ ...q, facts });
const lvl = <A,>(d: Diff, e: A, m: A, h: A): A => (d === 'easy' ? e : d === 'medium' ? m : h);
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const fx = (q: GQ) => q.facts as Record<string, any>;
const R = (n: number, dd = 1) => rat(n, dd);
const T10 = (n: number) => (n % 10 === 0 ? String(n / 10) : Dec(rat(n, 10)));
const T100 = (n: number) => Dec(rat(n, 100));
/** First three distinct nonnegative integers (not x) from the candidate list, padded with near misses. */
const wrongs = (x: number, c: number[], n = 3): number[] => {
  const out: number[] = [];
  for (const v of [...c, x + 1, x + 2, x - 1, x + 3, x + 4, x - 2]) { if (Number.isInteger(v) && v >= 0 && v !== x && !out.includes(v)) out.push(v); if (out.length === n) break; }
  return out;
};

// ---- tiny evaluator for equation/inequality text, used only by verify() to test choices by substitution ----
const N = '(\\d+(?:\\.\\d+)?)';
function evalL(l: string, x: number): number | null {
  let m: RegExpExecArray | null;
  if (/^[a-z]$/.test(l)) return x;
  if ((m = new RegExp(`^[a-z] \\+ ${N}$`).exec(l))) return x + +m[1];
  if ((m = new RegExp(`^[a-z] - ${N}$`).exec(l))) return x - +m[1];
  if ((m = new RegExp(`^${N} - [a-z]$`).exec(l))) return +m[1] - x;
  if ((m = new RegExp(`^${N} \\+ [a-z]$`).exec(l))) return x + +m[1];
  if ((m = new RegExp(`^${N}[a-z]$`).exec(l))) return +m[1] * x;
  if ((m = new RegExp(`^[a-z] ÷ ${N}$`).exec(l))) return x / +m[1];
  return null;
}
const holds = (s: string, x: number): boolean => {
  const m = /^(.+?) (=|≥|≤|>|<) (\d+(?:\.\d+)?)$/.exec(s);
  if (!m) throw new Error(`bad relation ${s}`);
  const v = evalL(m[1], x);
  if (v === null) throw new Error(`bad expression ${s}`);
  const r = +m[3], e = 1e-9;
  switch (m[2]) {
    case '=': return Math.abs(v - r) < e;
    case '>': return v > r + e;
    case '<': return v < r - e;
    case '≥': return v > r - e;
    default: return v < r + e;
  }
};
const sat = (sign: string, a: number, c: number): boolean => (sign === '>' ? a > c : sign === '<' ? a < c : sign === '≥' ? a >= c : a <= c);

type K = 'add' | 'sub' | 'mul' | 'div';
const eqT = (k: K, p: number | string, q: number | string) => (k === 'add' ? `x + ${p} = ${q}` : k === 'sub' ? `x - ${p} = ${q}` : k === 'mul' ? `${p}x = ${q}` : `x ÷ ${p} = ${q}`);
function build(g: G, d: Diff, k: K) {
  let p: number, x: number;
  if (k === 'add') { p = lvl(d, g.int(2, 9), g.int(5, 25), g.int(12, 48)); x = lvl(d, g.int(2, 12), g.int(8, 30), g.int(20, 90)); }
  else if (k === 'sub') { p = lvl(d, g.int(2, 9), g.int(5, 25), g.int(12, 48)); x = p + lvl(d, g.int(2, 10), g.int(5, 25), g.int(15, 60)); }
  else if (k === 'mul') { p = lvl(d, g.int(2, 5), g.int(3, 9), g.int(6, 15)); x = lvl(d, g.int(2, 9), g.int(4, 15), g.int(7, 25)); }
  else { p = lvl(d, g.int(2, 5), g.int(3, 9), g.int(6, 12)); x = p * lvl(d, g.int(2, 8), g.int(3, 12), g.int(5, 15)); }
  const q = k === 'add' ? x + p : k === 'sub' ? x - p : k === 'mul' ? p * x : x / p;
  return { p, x, q };
}
/** Scaled-by-ten truth test used by verify() (everything stored in tenths). */
const holds10 = (k: K, p10: number, q10: number, a10: number) => (k === 'add' ? a10 + p10 === q10 : k === 'sub' ? a10 - p10 === q10 : k === 'mul' ? p10 * a10 === q10 * 10 : a10 * 10 === q10 * p10);

const THINGS = ['stickers', 'trading cards', 'marbles', 'stamps', 'baseball cards'];

// ======================================================= substitute
const substitute: GenDef[] = [
  T('g6u5.solutions.substitute/which-value', (g, d) => {
    const k: K = d === 'easy' ? g.pick<K>(['add', 'mul']) : g.pick<K>(['add', 'sub', 'mul', 'div']);
    const { p, x, q } = build(g, d, k);
    const cand = k === 'add' ? [q + p, q, p] : k === 'sub' ? [q - p, q, p] : k === 'mul' ? [q - p, q + p, q * p] : [q - p, q + p, q];
    const e = eqT(k, p, q);
    return W(mcNum(g, 'substitute-choose', `Which value of x makes the equation ${e} true? Test each choice by substituting it for x.`, R(x), wrongs(x, cand).map((v) => R(v)),
      'Replace x with each choice and check whether the left side equals the right side.',
      'Example with different numbers: to test x = 4 in x + 3 = 10, compute 4 + 3 = 7. Since 7 is not 10, x = 4 is not a solution.',
      `Substituting x = ${x} gives ${k === 'add' ? `${x} + ${p}` : k === 'sub' ? `${x} - ${p}` : k === 'mul' ? `${p} * ${x}` : `${x} ÷ ${p}`} = ${q}, so the answer is ${x}.`), { k, p, q });
  }, (q) => { const f = fx(q); const e = eqT(f.k, f.p, f.q); const good = q.choices!.filter((c) => holds(e, Number(c))); return good.length === 1 && good[0] === F(q.answer as Rat); }),

  T('g6u5.solutions.substitute/is-it-solution', (g, d) => {
    const dec = d === 'hard' && g.chance(0.5);
    const k: K = d === 'easy' ? g.pick<K>(['add', 'mul']) : dec ? g.pick<K>(['add', 'sub', 'mul']) : g.pick<K>(['add', 'sub', 'mul', 'div']);
    let p10: number, q10: number, x10: number, ptxt: string, qtxt: string;
    if (dec) {
      if (k === 'mul') { p10 = g.pick([2, 3, 4, 5, 6, 8, 12, 15, 25]); const x = g.int(2, 12); x10 = 10 * x; q10 = p10 * x; }
      else if (k === 'add') { p10 = g.int(3, 39); x10 = g.int(5, 70); q10 = x10 + p10; }
      else { p10 = g.int(3, 39); x10 = p10 + g.int(4, 60); q10 = x10 - p10; }
      ptxt = T10(p10); qtxt = T10(q10);
    } else {
      const b = build(g, d, k); p10 = b.p * 10; x10 = b.x * 10; q10 = b.q * 10; ptxt = String(b.p); qtxt = String(b.q);
    }
    const yes = g.chance(0.5);
    // common wrong tries: apply the wrong operation, or use the right-hand side directly
    const tries = k === 'add' ? [q10 + p10, q10, p10] : k === 'sub' ? [q10 - p10, q10, p10] : k === 'mul' ? [q10 + p10, q10 - p10 , q10] : [q10 + p10 * 10, q10 - p10 * 10, q10];
    const wrong = tries.find((t) => t >= 0 && !holds10(k, p10, q10, t)) ?? x10 + 10;
    const a10 = yes ? x10 : wrong;
    const e = eqT(k, ptxt, qtxt);
    return W(mc(g, 'substitute-yesno', `Is x = ${T10(a10)} a solution of the equation ${e}?`, yes ? 'Yes' : 'No', [yes ? 'No' : 'Yes'],
      'Substitute the given number for x and see whether both sides of the equation are equal.',
      'Example with different numbers: is x = 6 a solution of x + 2 = 9? 6 + 2 = 8, and 8 is not 9, so No.',
      `Substituting x = ${T10(a10)} into ${e} gives ${yes ? 'a true statement' : 'a false statement'}, so the answer is ${yes ? 'Yes' : 'No'}.`, true),
    { k, p10, q10, a10 });
  }, (q) => { const f = fx(q); return holds10(f.k, f.p10, f.q10, f.a10) === (q.answer === 'Yes'); }),

  T('g6u5.solutions.substitute/which-equation', (g, d) => {
    const x = lvl(d, g.int(3, 9), g.int(4, 15), g.int(5, 30));
    const pool: string[] = [];
    const used = new Set<number>();
    for (let t = 0; t < 40 && pool.length < 12; t++) {
      const p = g.int(2, lvl(d, 6, 9, 14));
      const s = g.pick<K>(['add', 'sub', 'mul', 'div']);
      if (s === 'div' && x % p !== 0) continue;
      if (s === 'sub' && x < p) continue;
      const q = s === 'add' ? x + p : s === 'sub' ? x - p : s === 'mul' ? p * x : x / p;
      pool.push(eqT(s, p, q)); used.add(p);
    }
    const good = pool[0];
    // near-miss equations that use the same numbers but fail for x
    const bad: string[] = [];
    for (let t = 0; t < 60 && bad.length < 3; t++) {
      const p = g.int(2, lvl(d, 6, 9, 14)); const s = g.pick<K>(['add', 'sub', 'mul', 'div']);
      const q = g.int(2, lvl(d, 20, 40, 120));
      const e = eqT(s, p, q);
      if (!holds(e.replace('x', 'x'), x) && !bad.includes(e) && e !== good) bad.push(e);
    }
    return W(mc(g, 'substitute-find-equation', `Which of these equations has the solution x = ${x}?`, good, bad,
      'Substitute the given value of x into each equation and see which one becomes a true statement.',
      'Example with a different number: if x = 1, then x + 8 = 9 is true because 1 + 8 = 9, but 5x = 7 is false because 5 × 1 = 5.',
      `Only ${good} is true when x = ${x}; the others give false statements.`), { x });
  }, (q) => { const x = fx(q).x; const good = q.choices!.filter((c) => holds(c, x)); return good.length === 1 && good[0] === q.answer; }),
];

// ======================================================= writing equations
const letters = ['n', 't', 's', 'm', 'b', 'c'];
const write: GenDef[] = [
  T('g6u5.writing.write/choose-equation', (g, d) => {
    const [a] = g.names();
    const v = g.pick(letters);
    const kinds: string[] = lvl(d, ['add', 'mul'], ['add', 'sub', 'mul'], ['add', 'sub', 'mul', 'share']);
    const k = g.pick(kinds);
    const p = g.int(3, lvl(d, 8, 12, 20));
    const x = g.int(3, lvl(d, 12, 25, 60));
    const thing = g.pick(THINGS);
    let story: string, good: string, bad: string[], q: number;
    if (k === 'add') { q = x + p; story = `${a} had some ${thing}. After getting ${p} more, ${a} has ${q}. Let ${v} be the number ${a} had at first.`; good = `${v} + ${p} = ${q}`; bad = [`${v} - ${p} = ${q}`, `${p}${v} = ${q}`, `${v} + ${q} = ${p}`]; }
    else if (k === 'sub') { q = x; const xx = q + p; story = `${a} had some money and spent $${p}. Now ${a} has $${q} left. Let ${v} be the dollars ${a} had at first.`; good = `${v} - ${p} = ${q}`; bad = [`${v} + ${p} = ${q}`, `${p} - ${v} = ${q}`, `${p}${v} = ${q}`]; return W(mc(g, 'write-choose', `${story} Which equation fits the story?`, good, bad, 'Decide what happened to the amount: was something added, taken away, or shared equally?', 'Example: "Ben had n marbles, lost 3, and has 10 left" is n - 3 = 10 (start, minus what was lost, equals what is left).', `The starting amount minus ${p} equals ${q}, so ${good}.`), { x: xx, v }); }
    else if (k === 'mul') { q = p * x; story = `Tickets cost $${p} each. ${a} paid $${q} in all. Let ${v} be the number of tickets.`; good = `${p}${v} = ${q}`; bad = [`${v} + ${p} = ${q}`, `${v} ÷ ${p} = ${q}`, `${q}${v} = ${p}`]; }
    else { q = p * x; story = `${q} ${thing} are shared equally among ${p} friends. Let ${v} be the number each friend gets.`; good = `${p}${v} = ${q}`; bad = [`${v} ÷ ${p} = ${q}`, `${v} + ${p} = ${q}`, `${q}${v} = ${p}`]; }
    return W(mc(g, 'write-choose', `${story} Which equation fits the story?`, good, bad,
      'Decide what happened to the amount: was something added, taken away, or shared equally?',
      'Example: "Ben had n marbles, then found 4 more and has 15" is n + 4 = 15 (start, plus what was found, equals the total).',
      `${k === 'add' ? `Start plus ${p} equals ${q}` : `${p} equal parts of size ${v} make ${q}`}, so ${good}.`), { x, v });
  }, (q) => { const f = fx(q); const good = q.choices!.filter((c) => holds(c, f.x)); return good.length === 1 && good[0] === q.answer; }),

  T('g6u5.writing.write/translate-phrase', (g, d) => {
    const v = g.pick(letters);
    for (let t = 0; t < 200; t++) {
      const p = g.int(3, lvl(d, 8, 12, 20));
      const k = g.pick<K>(lvl<K[]>(d, ['add', 'mul'], ['add', 'sub', 'mul', 'div'], ['add', 'sub', 'mul', 'div']));
      const x = k === 'div' ? p * g.int(3, 12) : g.int(3, lvl(d, 12, 25, 50));
      if (k === 'sub' && x < p) continue;
      const q = k === 'add' ? x + p : k === 'sub' ? x - p : k === 'mul' ? p * x : x / p;
      const phrases: Record<K, string[]> = {
        add: [`${p} more than a number ${v} is ${q}`, `The sum of a number ${v} and ${p} is ${q}`, `A number ${v} increased by ${p} equals ${q}`],
        sub: [`${p} less than a number ${v} is ${q}`, `A number ${v} decreased by ${p} equals ${q}`, `A number ${v} minus ${p} is ${q}`],
        mul: [`The product of ${p} and a number ${v} is ${q}`, `${p} times a number ${v} is ${q}`, `Twice... `],
        div: [`A number ${v} divided by ${p} is ${q}`, `The quotient of a number ${v} and ${p} is ${q}`, `A number ${v} split into ${p} equal parts gives ${q}`],
      };
      phrases.mul[2] = `${p} groups of a number ${v} make ${q}`;
      const forms: Record<K, string> = { add: `${v} + ${p} = ${q}`, sub: `${v} - ${p} = ${q}`, mul: `${p}${v} = ${q}`, div: `${v} ÷ ${p} = ${q}` };
      const pool = [forms.add, forms.sub, `${p} - ${v} = ${q}`, forms.mul, forms.div];
      const good = forms[k];
      const nGood = pool.filter((e) => holds(e, x)).length;
      if (nGood !== 1) continue;
      const bad = g.shuffle(pool.filter((e) => e !== good)).slice(0, 3);
      return W(mc(g, 'write-phrase', `Which equation matches the words "${g.pick(phrases[k])}"?`, good, bad,
        'Look for the key words: "more than" or "sum" mean add, "less than" or "decreased" mean subtract, "product" or "times" mean multiply, "divided" means divide.',
        'Example: "8 less than a number n is 20" becomes n - 8 = 20, because the number comes first and 8 is taken away.',
        `Translate each part of the sentence in order: ${good}.`), { x, v });
    }
    throw new Error('no valid phrase');
  }, (q) => { const f = fx(q); const good = q.choices!.filter((c) => holds(c, f.x)); return good.length === 1 && good[0] === q.answer; }),

  T('g6u5.writing.write/story-match', (g, d) => {
    const [a] = g.names();
    const thing = g.pick(THINGS);
    const p = g.int(3, lvl(d, 9, 15, 25)), q = g.int(p + 2, p + lvl(d, 15, 30, 60));
    const kind = g.pick<K>(lvl<K[]>(d, ['add', 'mul'], ['add', 'sub', 'mul'], ['add', 'sub', 'mul', 'div']));
    const mq = g.int(2, 9) * p;
    const eqs: Record<K, string> = { add: `x + ${p} = ${q}`, sub: `x - ${p} = ${q}`, mul: `${p}x = ${mq}`, div: `x ÷ ${p} = ${q}` };
    const story: Record<K, string> = {
      add: `${a} got ${p} more ${thing} and now has ${q}.`,
      sub: `${a} gave away ${p} ${thing}; ${q} are left.`,
      mul: `${p} friends each get the same number; ${mq} in all.`,
      div: `${a} split them among ${p} friends; each had ${q}.`,
    };
    const others = (['add', 'sub', 'mul', 'div'] as K[]).filter((k) => k !== kind);
    return W(mc(g, 'write-story-match', `Which story matches the equation ${eqs[kind]}? (Here x is the unknown number of ${thing}.)`, story[kind], others.map((o) => story[o]),
      'Read the equation as a sentence: is x being added to, subtracted from, multiplied, or divided?',
      'Example: x + 6 = 14 matches "Dan had some cards, got 6 more, and now has 14". The unknown is the starting amount, then 6 are added.',
      `${eqs[kind]} says the unknown number was ${kind === 'add' ? 'increased' : kind === 'sub' ? 'decreased' : kind === 'mul' ? 'multiplied (equal groups)' : 'divided (shared equally)'}, which matches: ${story[kind]}`), { kind, p, q: kind === 'mul' ? mq : q });
  }, (q) => {
    const f = fx(q); const key: Record<string, string> = { add: 'got', sub: 'gave away', mul: 'each get the same', div: 'split' };
    return (q.answer as string).includes(key[f.kind]) && (q.answer as string).includes(String(f.p)) && (q.answer as string).includes(String(f.q)) && q.choices!.filter((c) => c.includes(key[f.kind])).length === 1;
  }),

  T('g6u5.writing.write/what-is-variable', (g, d) => {
    const [a] = g.names();
    const p = g.int(3, lvl(d, 9, 15, 25)), x = g.int(3, lvl(d, 9, 20, 40)), q = p * x;
    const stories = [
      { s: `Tickets cost $${p} each. ${a} paid $${q} in all.`, v: 't', what: 'the number of tickets', rate: 'the price of one ticket', total: 'the total cost' },
      { s: `A hiker walks ${p} kilometers each hour and walked ${q} kilometers.`, v: 'h', what: 'the number of hours walked', rate: 'the distance walked in one hour', total: 'the total distance walked' },
      { s: `Each pack has ${p} pencils and ${a} has ${q} pencils in all.`, v: 'k', what: 'the number of packs', rate: 'the number of pencils in one pack', total: 'the total number of pencils' },
    ];
    const s = g.pick(stories);
    const askConst = d !== 'easy' && g.chance(0.5);
    const askRate = d === 'hard' && g.chance(0.5);
    const target = askConst ? 'total' : askRate ? 'rate' : 'what';
    const num_ = askConst ? q : askRate ? p : null;
    const sub_ = askConst ? `What does the number ${q} stand for in the equation?` : askRate ? `What does the number ${p} stand for in the equation?` : `What does the variable ${s.v} stand for?`;
    const pool = [s.what, s.rate, s.total, 'the number of friends who helped'];
    const good = s[target as 'what' | 'rate' | 'total'];
    return W(mc(g, 'write-meaning', `${s.s} The situation is modeled by ${p}${s.v} = ${q}. ${sub_}`, good, pool.filter((x2) => x2 !== good),
      'Match each part of the equation to the story: which part is multiplied, and which part is the answer?',
      'Example: in 4w = 28 for "a worker earns $4 per hour and earned $28", w is hours, 4 is the pay per hour, and 28 is the total earned.',
      `In ${p}${s.v} = ${q}, ${s.v} is ${s.what}, ${p} is ${s.rate}, and ${q} is ${s.total}. So the answer is ${good}.`), { target, num: num_ ?? 0 });
  }, (q) => {
    const f = fx(q); const a = q.answer as string;
    return f.target === 'what' ? /number of/.test(a) && !/who helped/.test(a) : f.target === 'total' ? /total/.test(a) : /one|each|per/.test(a) && !/total/.test(a);
  }),
];

// ======================================================= x + p = q
const addSkill: GenDef[] = [
  T('g6u5.one-step.add/bare', (g, d) => {
    const p = lvl(d, g.int(2, 9), g.int(10, 60), g.int(35, 480));
    const x = lvl(d, g.int(2, 12), g.int(8, 90), g.int(40, 900));
    const q = x + p;
    const flip = d !== 'easy' && g.chance(0.5);
    const e = flip ? `${p} + x = ${q}` : `x + ${p} = ${q}`;
    const extra = d === 'hard' && g.chance(0.6) ? g.int(2, 30) : 0;
    const ask = extra ? ` Then find the value of x + ${extra}.` : '';
    return W(num('add-bare', `Solve ${e}.${ask} Enter a number.`, R(x + extra),
      'Undo the addition: do the inverse operation to both sides to get x alone.',
      'Example with different numbers: x + 6 = 15. Subtract 6 from both sides: x = 15 - 6.',
      `Subtract ${p} from both sides: x = ${q} - ${p} = ${x}${extra ? `, so x + ${extra} = ${x + extra}` : ''}.`), { p, q, extra });
  }, (q) => { const f = fx(q); let x = 0; while (x + f.p < f.q) x++; return eq(R(x + f.extra), q.answer as Rat) && x + f.p === f.q; }),

  T('g6u5.one-step.add/word', (g, d) => {
    const [a] = g.names();
    const p = lvl(d, g.int(3, 12), g.int(10, 45), g.int(60, 350));
    const x = lvl(d, g.int(5, 25), g.int(20, 90), g.int(120, 900));
    const q = x + p;
    const thing = g.pick(THINGS);
    const ctx = [
      `${a} added ${p} ${thing} to a collection and now has ${q}. How many ${thing} were in the collection at first?`,
      `A sunflower grew ${p} cm this week and is now ${q} cm tall. How tall was it last week, in cm?`,
      `After ${p} more students got on the bus, there were ${q} students on the bus. How many students were on it before?`,
      `${a} saved $${p} more this month and now has $${q} saved. How many dollars did ${a} have before? (Enter dollars only.)`,
      `A game score went up by ${p} points and is now ${q}. What was the score before it went up?`,
    ];
    return W(num('add-word', g.pick(ctx), R(x),
      'Write an equation with a letter for the unknown starting amount, then undo the addition.',
      'Example with different numbers: "after getting 8 more, Kim has 21" is s + 8 = 21, so s = 21 - 8.',
      `Let x be the starting amount: x + ${p} = ${q}, so x = ${q} - ${p} = ${x}.`), { p, q });
  }, (q) => { const f = fx(q); const a = q.answer as Rat; return eq(add(a, R(f.p)), R(f.q)); }),

  T('g6u5.one-step.add/balance', (g, d) => {
    const items = ['a box of crayons', 'a toy car', 'a book', 'a bag of apples', 'a small trophy'];
    const w = lvl(d, g.int(2, 9), g.int(10, 40), g.int(25, 160));
    const x = lvl(d, g.int(5, 40), g.int(20, 150), g.int(80, 700));
    const side = g.chance(0.5);
    const total = x + w;
    return W(num('add-balance', `A balance scale is perfectly level. On one pan are ${g.pick(items)} (mass x grams) and a ${w} g weight${side ? '' : ', added next to it'}. On the other pan is a ${total} g weight. What is the mass x in grams?`, R(x),
      'A level balance means both pans have equal mass: write it as an equation x + weight = total.',
      'Example with different numbers: x + 5 = 20 means x is 20 - 5 = 15, because taking 5 g from each pan keeps it level.',
      `x + ${w} = ${total}. Take ${w} g from both pans: x = ${total} - ${w} = ${x} grams.`), { p: w, q: total });
  }, (q) => { const f = fx(q); for (let x = 0; x <= f.q; x++) if (x + f.p === f.q) return eq(R(x), q.answer as Rat); return false; }),

  T('g6u5.one-step.add/error-check', (g, d) => {
    const [a] = g.names();
    const p = lvl(d, g.int(3, 12), g.int(10, 40), g.int(30, 200));
    const x = lvl(d, g.int(4, 20), g.int(10, 60), g.int(40, 400));
    const q = x + p;
    return W(num('add-error', `${a} solved x + ${p} = ${q} and got x = ${q + p} by adding ${p} to both sides. That answer is wrong. What is the correct value of x?`, R(x),
      'To undo "+ p", you must do the opposite operation, not the same one.',
      'Example with different numbers: for x + 4 = 11, the correct move is 11 - 4 = 7, not 11 + 4 = 15. Check: 7 + 4 = 11.',
      `Subtracting ${p} from both sides gives x = ${q} - ${p} = ${x}. Check: ${x} + ${p} = ${q}.`), { p, q });
  }, (q) => { const f = fx(q); const a = q.answer as Rat; return eq(add(a, R(f.p)), R(f.q)); }),

  T('g6u5.one-step.add/method', (g, d) => {
    const useSub = d !== 'easy' && g.chance(0.4);
    const p = g.int(3, lvl(d, 9, 25, 80));
    const x = g.int(5, lvl(d, 15, 40, 120)) + (useSub ? p : 0);
    const q = useSub ? x - p : x + p;
    const e = useSub ? `x - ${p} = ${q}` : g.chance(0.5) ? `x + ${p} = ${q}` : `${p} + x = ${q}`;
    const good = useSub ? `Add ${p} to both sides` : `Subtract ${p} from both sides`;
    const bad = useSub ? [`Subtract ${p} from both sides`, `Multiply both sides by ${p}`, `Divide both sides by ${p}`] : [`Add ${p} to both sides`, `Multiply both sides by ${p}`, `Divide both sides by ${p}`];
    return W(mc(g, 'add-method', `To get x by itself in ${e}, which step should you do to both sides?`, good, bad,
      'Addition and subtraction undo each other; multiplication and division undo each other.',
      'Example with different numbers: in x + 9 = 30 the 9 is added, so subtract 9 from both sides.',
      `${e}: the number ${p} is ${useSub ? 'subtracted' : 'added'} to x, so you ${good.toLowerCase()}.`), { useSub: useSub ? 1 : 0, p });
  }, (q) => { const f = fx(q); const a = q.answer as string; return a.startsWith(f.useSub ? 'Add' : 'Subtract') && a.includes(String(f.p)); }),
];

// ======================================================= px = q
const mulSkill: GenDef[] = [
  T('g6u5.one-step.multiply/bare', (g, d) => {
    const p = lvl(d, g.int(2, 5), g.int(3, 12), g.int(7, 25));
    const x = lvl(d, g.int(2, 9), g.int(4, 15), g.int(12, 60));
    const q = p * x;
    const flip = d !== 'easy' && g.chance(0.5);
    const extra = d === 'hard' && g.chance(0.5) ? g.int(2, 20) : 0;
    return W(num('multiply-bare', `Solve ${flip ? `${q} = ${p}x` : `${p}x = ${q}`}.${extra ? ` Then find the value of x - ${Math.min(extra, x)}.` : ''} Enter a number.`, R(x - (extra ? Math.min(extra, x) : 0)),
      'x is being multiplied by a number. Undo that with the opposite operation on both sides.',
      'Example with different numbers: 6x = 42. Divide both sides by 6: x = 42 ÷ 6.',
      `Divide both sides by ${p}: x = ${q} ÷ ${p} = ${x}${extra ? `, so x - ${Math.min(extra, x)} = ${x - Math.min(extra, x)}` : ''}.`), { p, q, sub: extra ? Math.min(extra, x) : 0 });
  }, (q) => { const f = fx(q); let x = 0; while (f.p * x < f.q) x++; return f.p * x === f.q && eq(R(x - f.sub), q.answer as Rat); }),

  T('g6u5.one-step.multiply/word', (g, d) => {
    const [a] = g.names();
    const p = lvl(d, g.int(2, 6), g.int(3, 12), g.int(6, 25));
    const x = lvl(d, g.int(3, 9), g.int(4, 20), g.int(10, 48));
    const q = p * x;
    const ctx = [
      `${a} earns $${p} for each hour of babysitting and earned $${q}. How many hours did ${a} babysit?`,
      `Each pack holds ${p} pencils. There are ${q} pencils in all. How many packs are there?`,
      `A car travels ${p} miles on each gallon of gas. It drove ${q} miles. How many gallons did it use?`,
      `Tickets to the school play cost $${p} each. The class paid $${q}. How many tickets did they buy?`,
      `A machine makes ${p} bracelets every minute. How many minutes does it need to make ${q} bracelets?`,
    ];
    return W(num('multiply-word', g.pick(ctx), R(x),
      'Write an equation: (amount per one) times (the unknown number) equals the total. Then undo the multiplication.',
      'Example with different numbers: "$4 each, total $36" is 4x = 36, so x = 36 ÷ 4.',
      `${p}x = ${q}, so x = ${q} ÷ ${p} = ${x}.`), { p, q });
  }, (q) => { const f = fx(q); const a = (q.answer as Rat).n; let total = 0; for (let i = 0; i < a; i++) total += f.p; return (q.answer as Rat).d === 1 && total === f.q; }),

  T('g6u5.one-step.multiply/share', (g, d) => {
    const [a] = g.names();
    const p = lvl(d, g.int(2, 6), g.int(3, 9), g.int(5, 12));
    const x = lvl(d, g.int(3, 9), g.int(5, 20), g.int(12, 60));
    const q = p * x;
    const thing = g.pick(THINGS);
    return W(num('multiply-share', `${a} shares ${q} ${thing} equally among ${p} friends. Let x be the number each friend gets, so ${p}x = ${q}. How many ${thing} does each friend get?`, R(x),
      'Each friend gets x, and there are several friends: use the equation to find x by undoing the multiplication.',
      'Example with different numbers: 30 cards among 5 friends is 5x = 30, so x = 30 ÷ 5.',
      `${p}x = ${q}, so x = ${q} ÷ ${p} = ${x} ${thing} each.`), { p, q });
  }, (q) => { const f = fx(q); return eq(mul(R(f.p), q.answer as Rat), R(f.q)); }),

  T('g6u5.one-step.multiply/rectangle', (g, d) => {
    const w = lvl(d, g.int(2, 6), g.int(3, 12), g.int(5, 20));
    const l = lvl(d, g.int(4, 12), g.int(6, 25), g.int(10, 40));
    const area = w * l;
    const perim = d === 'hard' && g.chance(0.6);
    const where = g.pick(['garden', 'poster', 'classroom rug', 'playground']);
    return W(num('multiply-area', `A rectangular ${where} has an area of ${area} square units and a width of ${w} units. The equation ${w}x = ${area} gives its length x.${perim ? ' What is its perimeter in units?' : ' What is its length in units?'}`, R(perim ? 2 * (w + l) : l),
      `Area = width times length, so undo the multiplication by ${w}${perim ? ', then add the length and width and double it' : ''}.`,
      'Example with different numbers: area 48 and width 6 means 6x = 48, so x = 48 ÷ 6.',
      `x = ${area} ÷ ${w} = ${l}.${perim ? ` Perimeter = 2(${w} + ${l}) = ${2 * (w + l)}.` : ''}`), { w, area, perim: perim ? 1 : 0 });
  }, (q) => { const f = fx(q); let l = 1; while (f.w * l < f.area) l++; return eq(R(f.perim ? l + l + f.w + f.w : l), q.answer as Rat); }),

  T('g6u5.one-step.multiply/method', (g, d) => {
    const dv = d !== 'easy' && g.chance(0.4);
    const p = g.int(3, lvl(d, 9, 12, 20));
    const q = dv ? g.int(3, 15) : p * g.int(3, 20);
    const e = dv ? `x ÷ ${p} = ${q}` : g.chance(0.5) ? `${p}x = ${q}` : `${q} = ${p}x`;
    const good = dv ? `Multiply both sides by ${p}` : `Divide both sides by ${p}`;
    const bad = dv ? [`Divide both sides by ${p}`, `Add ${p} to both sides`, `Subtract ${p} from both sides`] : [`Multiply both sides by ${p}`, `Subtract ${p} from both sides`, `Add ${p} to both sides`];
    return W(mc(g, 'multiply-method', `Which step gets x alone in ${e}?`, good, bad,
      'Multiplication and division undo each other.',
      'Example with different numbers: in 7x = 56, x is multiplied by 7, so divide both sides by 7.',
      `${p} ${dv ? 'divides' : 'multiplies'} x, so ${good.toLowerCase()}.`), { dv: dv ? 1 : 0, p });
  }, (q) => { const f = fx(q); const a = q.answer as string; return a.startsWith(f.dv ? 'Multiply' : 'Divide') && a.endsWith(String(f.p)); }),
];

// ======================================================= decimals & fractions
const rationalSkill: GenDef[] = [
  T('g6u5.one-step.rational/decimal-add', (g, d) => {
    const hundredths = d !== 'easy';
    const sc = hundredths ? 100 : 10;
    const p = hundredths ? g.int(5, 195) : g.int(2, 49);
    const x = hundredths ? g.int(10, 600) : g.int(3, 80);
    const q = x + p;
    const fmt = (n: number) => (hundredths ? T100(n) : T10(n));
    const flip = d === 'hard' && g.chance(0.5);
    return W(num('rational-decimal-add', `Solve ${flip ? `${fmt(p)} + x = ${fmt(q)}` : `x + ${fmt(p)} = ${fmt(q)}`}. Enter a decimal or fraction.`, rat(x, sc),
      'Undo the addition by subtracting the decimal from both sides. Line up the decimal points.',
      'Example with different numbers: x + 0.35 = 1.2. Subtract: 1.20 - 0.35 = 0.85.',
      `x = ${fmt(q)} - ${fmt(p)} = ${fmt(x)}.`), { p, q, sc });
  }, (q) => { const f = fx(q); const a = q.answer as Rat; return eq(add(a, rat(f.p, f.sc)), rat(f.q, f.sc)); }),

  T('g6u5.one-step.rational/decimal-multiply', (g, d) => {
    let p10: number, x10: number, q100: number;
    if (d === 'easy') { p10 = g.pick([2, 3, 4, 5, 6, 8]); x10 = 10 * g.int(2, 9); q100 = p10 * x10 / 10 * 10; }
    else if (d === 'medium') { p10 = g.pick([2, 4, 5, 6, 8, 12, 15, 25]); x10 = g.int(11, 60); q100 = p10 * x10; }
    else { p10 = g.pick([15, 25, 35, 45, 12, 16, 24, 75]); x10 = g.int(11, 90); q100 = p10 * x10; }
    // p = p10/10, x = x10/10, q = p10*x10/100 exactly
    const qq = rat(p10 * x10, 100);
    void q100;
    const qtxt = Dec(qq);
    return W(num('rational-decimal-multiply', `Solve ${T10(p10)}x = ${qtxt}. Enter a decimal or fraction.`, rat(x10, 10),
      'Divide both sides by the decimal. It can help to multiply top and bottom by 10 or 100 to get whole numbers.',
      'Example with different numbers: 0.5x = 3.5. Dividing by 0.5 is the same as multiplying by 2, so x = 7.',
      `x = ${qtxt} ÷ ${T10(p10)} = ${T10(x10)}.`), { p10, x10 });
  }, (q) => { const f = fx(q); const a = q.answer as Rat; return eq(mul(rat(f.p10, 10), a), rat(f.p10 * f.x10, 100)) && eq(a, rat(f.x10, 10)); }),

  T('g6u5.one-step.rational/fraction-add', (g, d) => {
    const dens = lvl(d, [4, 5, 6, 8, 10], [2, 3, 4, 6, 8], [3, 4, 5, 6, 8, 12]);
    let xr: Rat, pr: Rat;
    if (d === 'easy') { const den = g.pick(dens); const a = g.int(1, den - 3); const b = g.int(1, den - 1 - a); xr = rat(a, den); pr = rat(b, den); }
    else if (d === 'medium') { const D = g.pick([4, 6, 8]); const d2 = D / 2; xr = rat(g.int(1, D - 1), D); pr = rat(g.int(1, d2 - 1 || 1), d2); }
    else { const d1 = g.pick([3, 4, 5, 6]); const d2 = g.pick([2, 3, 4, 5, 6].filter((z) => z !== d1)); xr = rat(g.int(1, d1 + 3), d1); pr = rat(g.int(1, d2), d2); }
    const q = add(xr, pr);
    const ctx = d === 'hard' && g.chance(0.5);
    const txt = ctx ? `A recipe uses ${F(q)} cups of flour in all, which is ${F(pr)} cup more than the amount x already in the bowl. So x + ${F(pr)} = ${F(q)}. How many cups x are in the bowl? Enter a fraction.` : `Solve x + ${F(pr)} = ${F(q)}. Enter a fraction (or whole number).`;
    return W(num('rational-fraction-add', txt, xr,
      'Subtract the fraction from both sides. Use a common denominator if the denominators differ.',
      'Example with different numbers: x + 1/6 = 5/6. Subtract: 5/6 - 1/6 = 4/6, which simplifies to 2/3.',
      `x = ${F(q)} - ${F(pr)} = ${F(xr)}.`), { pn: pr.n, pd: pr.d, qn: q.n, qd: q.d });
  }, (q) => { const f = fx(q); const a = q.answer as Rat; return eq(add(a, rat(f.pn, f.pd)), rat(f.qn, f.qd)); }),

  T('g6u5.one-step.rational/fraction-multiply', (g, d) => {
    let p: Rat, x: Rat;
    if (d === 'easy') { p = rat(1, g.pick([2, 3, 4, 5])); x = R(g.int(2, 6) * p.d); }
    else if (d === 'medium') { const den = g.pick([2, 3, 4, 5]); p = rat(g.int(2, den + 1) === den ? 1 : g.int(1, den - 1), den); x = R(g.int(2, 6) * den); }
    else { const dp = g.pick([3, 4, 5, 6]); p = rat(g.int(1, dp - 1), dp); const dx = g.pick([2, 3, 4, 5]); x = rat(g.int(1, 9), dx); }
    const q = mul(p, x);
    const pt = p.n === 1 ? `(1/${p.d})` : `(${p.n}/${p.d})`;
    return W(num('rational-fraction-multiply', `Solve ${pt}x = ${F(q)}. Enter a fraction or whole number.`, x,
      'Divide both sides by the fraction. Dividing by a fraction means multiplying by its reciprocal (flip it).',
      'Example with different numbers: (2/5)x = 4. Multiply both sides by 5/2: x = 4 * 5/2 = 10.',
      `x = ${F(q)} ÷ ${F(p)} = ${F(q)} * ${F(rat(p.d, p.n))} = ${F(x)}.`), { pn: p.n, pd: p.d, qn: q.n, qd: q.d });
  }, (q) => { const f = fx(q); return eq(mul(rat(f.pn, f.pd), q.answer as Rat), rat(f.qn, f.qd)); }),

  T('g6u5.one-step.rational/price-each', (g, d) => {
    const n = lvl(d, g.int(2, 5), g.int(3, 8), g.int(4, 12));
    const cents = lvl(d, g.pick([50, 25, 75, 150]), g.pick([125, 175, 225, 85, 95, 150]), g.int(105, 695));
    const total = n * cents;
    const item = g.pick(['notebooks', 'pens', 'granola bars', 'juice boxes', 'stickers sheets']);
    const unit = g.chance(0.5);
    if (unit) return W(num('rational-price', `${n} packs of ${item} cost $${(total / 100).toFixed(2)} in all. Every pack costs the same amount x dollars, so ${n}x = ${(total / 100).toFixed(2)}. What is x, the price of one pack in dollars? Enter a decimal such as 2.5.`, rat(cents, 100),
      'Divide the total by the number of packs to undo the multiplication.',
      'Example with different numbers: 4 packs cost $9.00, so 4x = 9, and x = 9 ÷ 4 = 2.25.',
      `x = ${(total / 100).toFixed(2)} ÷ ${n} = ${T100(cents)}.`), { n, total });
    return W(num('rational-length', `A ribbon is cut into ${n} equal pieces. Together the pieces are ${T100(total)} meters long. If each piece is x meters long, ${n}x = ${T100(total)}. Find x in meters. Enter a decimal.`, rat(cents, 100),
      'Each piece is the same, so divide the total length by the number of pieces.',
      'Example with different numbers: 5 pieces totaling 3.5 meters means each is 3.5 ÷ 5 = 0.7 meters.',
      `x = ${T100(total)} ÷ ${n} = ${T100(cents)} meters.`), { n, total });
  }, (q) => { const f = fx(q); return eq(mul(R(f.n), q.answer as Rat), rat(f.total, 100)); }),
];

// ======================================================= inequalities: writing
const SYMS = ['>', '<', '≥', '≤'];
const writeIneq: GenDef[] = [
  T('g6u5.inequalities.write/words-to-symbol', (g, d) => {
    const c = g.int(2, lvl(d, 12, 40, 90));
    const v = g.pick(letters);
    const pool: [string, string][] = lvl(d,
      [['greater than', '>'], ['less than', '<'], ['more than', '>'], ['fewer than', '<']],
      [['greater than', '>'], ['less than', '<'], ['at least', '≥'], ['at most', '≤'], ['more than', '>'], ['fewer than', '<']],
      [['at least', '≥'], ['at most', '≤'], ['no more than', '≤'], ['no less than', '≥'], ['more than', '>'], ['fewer than', '<']]);
    const [phrase, sym] = g.pick(pool);
    const good = `${v} ${sym} ${c}`;
    return W(mc(g, 'ineq-words', `Which inequality says "${v} is ${phrase} ${c}"?`, good, SYMS.filter((s) => s !== sym).map((s) => `${v} ${s} ${c}`),
      'Match the words to a symbol: > for greater or more than, < for less or fewer than, ≥ for at least, ≤ for at most.',
      'Example with different numbers: "n is at least 6" means n can be 6 or more, so n ≥ 6.',
      `"${phrase}" is written ${sym}, so ${good}.`, true), { phrase, c });
  }, (q) => {
    const f = fx(q); const p = f.phrase as string; const sym = /at least|no less/.test(p) ? '≥' : /at most|no more/.test(p) ? '≤' : /greater|more/.test(p) ? '>' : '<';
    return (q.answer as string).includes(` ${sym} ${f.c}`);
  }),

  T('g6u5.inequalities.write/situation', (g, d) => {
    const c = lvl(d, g.int(10, 60), g.int(10, 90), g.int(20, 120));
    const v = g.pick(['n', 'h', 'p', 'a']);
    const strict: [string, string][] = [
      [`A ride requires riders to be taller than ${c} inches. Let ${v} be a rider's height in inches.`, '>'],
      [`A bag can hold fewer than ${c} books. Let ${v} be the number of books in the bag.`, '<'],
      [`A team needs more than ${c} points to win. Let ${v} be the team's points.`, '>'],
    ];
    const loose: [string, string][] = [
      [`An elevator can carry at most ${c} people. Let ${v} be the number of people on it.`, '≤'],
      [`To get a prize you need at least ${c} tickets. Let ${v} be the number of tickets.`, '≥'],
      [`A class must read at least ${c} pages. Let ${v} be the number of pages read.`, '≥'],
      [`Maya can spend no more than $${c}. Let ${v} be the dollars she spends.`, '≤'],
      [`The speed limit is ${c} miles per hour, so a car cannot go faster than that. Let ${v} be the car's speed.`, '≤'],
    ];
    const [s, sym] = g.pick(d === 'easy' ? strict : [...strict, ...loose]);
    return W(mc(g, 'ineq-situation', `${s} Which inequality describes the situation?`, `${v} ${sym} ${c}`, SYMS.filter((x) => x !== sym).map((x) => `${v} ${x} ${c}`),
      'Find the key phrase (more than, fewer than, at least, at most) and decide which symbol it needs.',
      'Example with different numbers: "you must be at least 10 years old" means a number a can be 10 or bigger, so a ≥ 10.',
      `The phrase in the problem gives ${sym}, so ${v} ${sym} ${c}.`, true), { c, s });
  }, (q) => {
    const f = fx(q); const s = f.s as string; const sym = /at most|no more|cannot go faster/.test(s) ? '≤' : /at least/.test(s) ? '≥' : /taller|more than/.test(s) ? '>' : '<';
    return (q.answer as string).endsWith(` ${sym} ${f.c}`);
  }),

  T('g6u5.inequalities.write/choose-situation', (g, d) => {
    const c = g.int(5, lvl(d, 20, 40, 90));
    const v = g.pick(['n', 'p', 's']);
    const subj: [string, string][] = [['students on the bus', 'There are'], ['dollars in a wallet', 'There are'], ['pages Zoe read', 'Zoe read']];
    const [what, lead] = g.pick(subj);
    const sym = g.pick(d === 'easy' ? ['>', '<'] : SYMS);
    const text: Record<string, string> = { '>': `more than ${c}`, '<': `fewer than ${c}`, '≥': `at least ${c}`, '≤': `at most ${c}` };
    const mk = (s: string) => `${lead} ${text[s]} ${what.replace('There are ', '')}`;
    const others = SYMS.filter((s) => s !== sym);
    return W(mc(g, 'ineq-choose-situation', `Let ${v} be the number of ${what}. Which statement matches ${v} ${sym} ${c}?`, mk(sym), others.map(mk),
      'Translate the symbol into words first, then compare with the choices.',
      'Example with different numbers: m ≤ 9 means m is at most 9, so "no more than 9".',
      `${sym} means "${text[sym]}", so the statement is "${mk(sym)}".`), { sym, c });
  }, (q) => { const f = fx(q); const a = q.answer as string; const w = f.sym === '>' ? 'more than' : f.sym === '<' ? 'fewer than' : f.sym === '≥' ? 'at least' : 'at most'; return a.includes(`${w} ${f.c} `); }),

  T('g6u5.inequalities.write/with-operation', (g, d) => {
    const v = g.pick(['n', 'x', 'b']);
    const sign = g.pick(['>', '<']);
    const useMul = g.chance(0.5);
    const p = g.int(2, lvl(d, 5, 9, 12));
    const b = g.int(4, lvl(d, 9, 15, 30));
    const q = useMul ? p * b : p + b;
    const word = sign === '>' ? 'greater than' : 'less than';
    const text = useMul ? `${p} times a number ${v} is ${word} ${q}` : `A number ${v} plus ${p} is ${word} ${q}`;
    const fm = useMul ? (s: string) => `${p}${v} ${s} ${q}` : (s: string) => `${v} + ${p} ${s} ${q}`;
    const alt = useMul ? `${v} + ${p} ${sign} ${q}` : `${p}${v} ${sign} ${q}`;
    const sub_ = useMul ? `${v} ÷ ${p} ${sign} ${q}` : `${v} - ${p} ${sign} ${q}`;
    const flipS = sign === '>' ? '<' : '>';
    return W(mc(g, 'ineq-operation', `Which inequality says "${text}"?`, fm(sign), [fm(flipS), alt, sub_],
      'Write the operation first (add or multiply), then use the right comparison symbol.',
      'Example with different numbers: "4 times a number n is less than 20" is 4n < 20.',
      `The words give ${fm(sign)}.`), { sign, q, p, b, useMul: useMul ? 1 : 0, v });
  }, (q) => {
    const f = fx(q);
    // the correct inequality has boundary b: with '>' it is true just above b and false just below; with '<' the reverse
    const cs = q.choices!.filter((c) => (f.sign === '<' ? holds(c, f.b - 1) && !holds(c, f.b + 1) : !holds(c, f.b - 1) && holds(c, f.b + 1)));
    return cs.length === 1 && cs[0] === q.answer;
  }),
];

// ======================================================= inequalities on number lines
const cT = (c10: number) => T10(c10);
const numberLine: GenDef[] = [
  T('g6u5.inequalities.number-line/inequality-to-graph', (g, d) => {
    const c = g.int(2, 20);
    const sym = g.pick(d === 'easy' ? ['>', '<'] : SYMS);
    const closed = sym === '≥' || sym === '≤';
    const right = sym === '>' || sym === '≥';
    const mk = (cl: boolean, rt: boolean, at: number) => `${cl ? 'closed' : 'open'} circle at ${at}, arrow pointing ${rt ? 'right' : 'left'}`;
    const good = mk(closed, right, c);
    return W(mc(g, 'line-from-ineq', `Which description matches the number-line graph of x ${sym} ${c}? (A closed circle means the number itself is included.)`, good, [mk(closed, !right, c), mk(!closed, right, c), mk(closed, right, c + 1)],
      'Use an open circle when the number is not included (> or <) and a closed circle when it is (≥ or ≤). The arrow points to the values that work.',
      'Example with different numbers: x < 4 has an open circle at 4 and an arrow pointing left toward smaller numbers.',
      `${sym} gives a ${closed ? 'closed' : 'open'} circle and values ${right ? 'larger' : 'smaller'} than ${c}: ${good}.`), { sym, c });
  }, (q) => { const f = fx(q); const a = q.answer as string; return a.startsWith(f.sym.includes('=') || f.sym === '≥' || f.sym === '≤' ? 'closed' : 'open') && a.includes(`at ${f.c},`) && a.endsWith(f.sym === '>' || f.sym === '≥' ? 'right' : 'left'); }),

  T('g6u5.inequalities.number-line/graph-to-inequality', (g, d) => {
    const dec = d === 'hard' && g.chance(0.5);
    const c10 = dec ? g.int(1, 9) * 10 + 5 : g.int(2, 20) * 10;
    const sym = g.pick(d === 'easy' ? ['>', '<'] : SYMS);
    const closed = sym === '≥' || sym === '≤', right = sym === '>' || sym === '≥';
    const good = `x ${sym} ${cT(c10)}`;
    return W(mc(g, 'ineq-from-line', `A number line graph has a ${closed ? 'closed' : 'open'} circle at ${cT(c10)} and an arrow pointing ${right ? 'right' : 'left'}. Which inequality does it show?`, good, SYMS.filter((s) => s !== sym).map((s) => `x ${s} ${cT(c10)}`),
      'An arrow to the right means larger numbers; to the left means smaller. A closed circle means "or equal to".',
      'Example with different numbers: an open circle at 6 with an arrow to the left shows x < 6.',
      `The arrow points ${right ? 'right (greater)' : 'left (less)'} and the circle is ${closed ? 'closed (or equal)' : 'open (not equal)'}, so ${good}.`, true), { c10, closed: closed ? 1 : 0, right: right ? 1 : 0 });
  }, (q) => { const f = fx(q); const m = /^x (.) (.+)$/.exec(q.answer as string)!; const s = m[1]; return Number(m[2]) * 10 === f.c10 && ((s === '≥' || s === '≤') === (f.closed === 1)) && ((s === '>' || s === '≥') === (f.right === 1)); }),

  T('g6u5.inequalities.number-line/point-on-graph', (g, d) => {
    const c = g.int(5, 20);
    const sym = g.pick(d === 'easy' ? ['>', '<'] : SYMS);
    const right = sym === '>' || sym === '≥';
    const askNot = d === 'hard' && g.chance(0.6);
    const closed = sym === '≥' || sym === '≤';
    const insideNs = right ? [c + 1, c + 2, c + 4, c + 5] : [c - 1, c - 2, c - 3, c - 4];
    const outsideNs = right ? [c - 1, c - 2, c - 3, c - 4] : [c + 1, c + 2, c + 4, c + 5];
    let good: number, bad: number[];
    if (!askNot) { const inside = closed && g.chance(0.5) ? c : g.pick(insideNs); good = inside; bad = closed && inside === c ? g.shuffle(outsideNs).slice(0, 3) : [...(closed ? [] : [c]), ...g.shuffle(outsideNs)].slice(0, 3); }
    else { const out = !closed && g.chance(0.5) ? c : g.pick(outsideNs); good = out; bad = g.shuffle(insideNs.concat(closed ? [c] : [])).slice(0, 3); if (out === c) bad = g.shuffle(insideNs).slice(0, 3); }
    return W(mc(g, 'line-points', `The graph of x ${sym} ${c} is drawn on a number line (${closed ? 'closed' : 'open'} circle at ${c}, arrow pointing ${right ? 'right' : 'left'}). Which number is ${askNot ? 'NOT ' : ''}on the graph?`, String(good), bad.map(String),
      'Substitute each number into the inequality, or check whether it lies in the direction of the arrow. Remember whether the circle itself counts.',
      'Example with different numbers: for x < 8 (open circle at 8), 7 is on the graph but 8 is not.',
      `${good} ${askNot ? 'does not satisfy' : 'satisfies'} x ${sym} ${c}.`), { sym, c, askNot: askNot ? 1 : 0 });
  }, (q) => { const f = fx(q); const hits = q.choices!.filter((c) => sat(f.sym, Number(c), f.c) === (f.askNot === 0)); return hits.length === 1 && hits[0] === q.answer; }),

  T('g6u5.inequalities.number-line/count-list', (g, d) => {
    const c = g.int(4, 14);
    const sym = g.pick(d === 'easy' ? ['>', '<'] : SYMS);
    const closed = sym === '≥' || sym === '≤', right = sym === '>' || sym === '≥';
    const list = g.shuffle([c - 4, c - 2, c - 1, c, c, c + 1, c + 3, c + 5].filter((v) => v >= 0)).slice(0, lvl(d, 5, 6, 7)).sort((a, b) => a - b);
    const uniq = [...new Set(list)];
    const count = uniq.filter((v) => sat(sym, v, c)).length;
    return W(num('line-count', `A number-line graph has a ${closed ? 'closed' : 'open'} circle at ${c} with an arrow pointing ${right ? 'right' : 'left'}. How many of these numbers are on the graph: ${uniq.join(', ')}?`, R(count),
      'Check each listed number: is it in the direction of the arrow? Does the circle itself count?',
      'Example with different numbers: open circle at 5, arrow right, list 3, 5, 6, 9: only 6 and 9 count, so 2.',
      `Values satisfying x ${sym} ${c}: ${uniq.filter((v) => sat(sym, v, c)).join(', ') || 'none'}. That is ${count}.`), { sym, c, list: uniq });
  }, (q) => { const f = fx(q); let k = 0; for (const v of f.list as number[]) { const isRight = f.sym === '>' || f.sym === '≥'; const inc = f.sym === '≥' || f.sym === '≤'; if (isRight ? (v > f.c || (inc && v === f.c)) : (v < f.c || (inc && v === f.c))) k++; } return eq(R(k), q.answer as Rat); }),

  T('g6u5.inequalities.number-line/context-graph', (g, d) => {
    const c = g.int(8, 60);
    const items: [string, string, string, string][] = [
      [`A sign says children must be at least ${c} inches tall to ride.`, '≥', 'closed', 'right'],
      [`Maya has $${c} and can spend at most that much.`, '≤', 'closed', 'left'],
      [`You need more than ${c} points to earn a badge.`, '>', 'open', 'right'],
      [`A bag holds fewer than ${c} pounds.`, '<', 'open', 'left'],
    ];
    const [s, sym, circ, dir] = g.pick(d === 'easy' ? items.filter((i) => i[1] === '>' || i[1] === '<') : items);
    const mk = (cl: string, dr: string) => `${cl} circle at ${c}, arrow pointing ${dr}`;
    const good = mk(circ, dir);
    const flip = (z: string) => (z === 'open' ? 'closed' : 'open'), flipD = (z: string) => (z === 'right' ? 'left' : 'right');
    return W(mc(g, 'line-context', `${s} Which number-line graph shows the possible values?`, good, [mk(flip(circ), dir), mk(circ, flipD(dir)), mk(flip(circ), flipD(dir))],
      'First write the inequality for the situation, then decide the circle (open or closed) and the arrow direction.',
      'Example with different numbers: "fewer than 12" is x < 12, so an open circle at 12 with an arrow pointing left.',
      `The situation gives x ${sym} ${c}: ${good}.`), { sym, c });
  }, (q) => { const f = fx(q); const a = q.answer as string; return a.startsWith(f.sym === '≥' || f.sym === '≤' ? 'closed' : 'open') && a.endsWith(f.sym === '>' || f.sym === '≥' ? 'right' : 'left') && a.includes(`at ${f.c},`); }),
];

// ======================================================= inequalities: solutions
const solIneq: GenDef[] = [
  T('g6u5.inequalities.solutions/which-value', (g, d) => {
    const sign = g.pick(d === 'hard' ? SYMS : ['>', '<']);
    const t = g.int(5, 25);
    let lhs: string, thresh = t; // thresh = the boundary value of x
    const form = lvl(d, 'bare', g.pick(['add', 'sub']), g.pick(['mul', 'add', 'sub']));
    let p = 0, rhs = t;
    if (form === 'bare') lhs = 'x';
    else if (form === 'add') { p = g.int(2, 15); rhs = t + p; lhs = `x + ${p}`; }
    else if (form === 'sub') { p = g.int(2, 15); rhs = t; thresh = t + p; lhs = `x - ${p}`; }
    else { p = g.int(2, 8); rhs = t * p; lhs = `${p}x`; }
    const e = `${lhs} ${sign} ${rhs}`;
    const right = sign === '>' || sign === '≥';
    const inc = sign === '≥' || sign === '≤';
    const B = thresh;
    const insideC = right ? [B + 1, B + 2, B + 3, ...(inc ? [B] : [])] : [Math.max(0, B - 1), B - 2, B - 3, ...(inc ? [B] : [])];
    const outC = right ? [B, B - 1, B - 2, B - 3].filter((v) => !inc || v !== B) : [B, B + 1, B + 2, B + 3].filter((v) => !inc || v !== B);
    const good = g.pick(insideC.filter((v) => v >= 0));
    const bad = outC.filter((v) => v >= 0).slice(0, 3);
    return W(mc(g, 'ineq-solution-choose', `Which value of x is a solution of ${e}?`, String(good), bad.map(String),
      'Substitute each choice for x and check whether the inequality is true. Be careful when x equals the boundary number.',
      'Example with different numbers: is x = 6 a solution of x + 2 > 8? 6 + 2 = 8, and 8 > 8 is false, so no.',
      `${good} works: ${lhs.replace('x', String(good))} is ${sign} ${rhs}.`), { e });
  }, (q) => { const e = fx(q).e as string; const good = q.choices!.filter((c) => holds(e, Number(c))); return good.length === 1 && good[0] === q.answer; }),

  T('g6u5.inequalities.solutions/count-list', (g, d) => {
    const sign = g.pick(d === 'easy' ? ['>', '<'] : SYMS);
    const p = g.int(2, 9), b = g.int(4, 14);
    const form = d === 'easy' ? 'bare' : g.pick(['add', 'sub', 'mul']);
    const lhs = form === 'bare' ? 'x' : form === 'add' ? `x + ${p}` : form === 'sub' ? `x - ${p}` : `${p}x`;
    const rhs = form === 'bare' ? b : form === 'add' ? b + p : form === 'sub' ? b - p + (b - p < 1 ? p + 2 : 0) : p * b;
    const e = `${lhs} ${sign} ${rhs}`;
    const lst = g.shuffle([...new Set([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 12, 15, 18, 20, 25, 30, b, b - 1, b + 1, p + b])]).slice(0, lvl(d, 5, 6, 7)).sort((x, y) => x - y);
    const cnt = lst.filter((v) => holds(e, v)).length;
    return W(num('ineq-count', `How many of the numbers ${lst.join(', ')} are solutions of ${e}?`, R(cnt),
      'Substitute each number into the inequality and count the ones that make it true.',
      'Example with different numbers: for x + 1 < 6, the numbers 2, 4, 5, 7 give 3, 5, 6, 8: only 2 and 4 are less than 6, so 2 solutions.',
      `Check each number in ${e}: the solutions are ${lst.filter((v) => holds(e, v)).join(', ') || 'none'}, so ${cnt}.`), { e, lst });
  }, (q) => { const f = fx(q); const { e, lst } = f; const m = /^(.+?) (≥|≤|>|<) (\d+)$/.exec(e)!; let k = 0; for (const v of lst as number[]) { const L = m[1] === 'x' ? v : m[1].startsWith('x +') ? v + +m[1].slice(4) : m[1].startsWith('x -') ? v - +m[1].slice(4) : +m[1].slice(0, -1) * v; if (sat(m[2], L, +m[3])) k++; } return eq(R(k), q.answer as Rat); }),

  T('g6u5.inequalities.solutions/extreme-whole', (g, d) => {
    const less = g.chance(0.5);
    const inc = d !== 'easy' && g.chance(0.5);
    const sign = less ? (inc ? '≤' : '<') : inc ? '≥' : '>';
    const mulForm = d === 'hard' || (d === 'medium' && g.chance(0.4));
    const p = mulForm ? g.int(2, 9) : g.int(2, 15);
    const rhs = mulForm ? g.int(p + 3, p * 9 + 3) : g.int(p + 4, p + 40);
    const lhs = mulForm ? `${p}x` : `x + ${p}`;
    const e = `${lhs} ${sign} ${rhs}`;
    // exact nonnegative whole-number answer by integer arithmetic
    let ans: number;
    if (mulForm) ans = less ? (inc ? Math.floor(rhs / p) : Math.ceil(rhs / p) - 1) : inc ? Math.ceil(rhs / p) : Math.floor(rhs / p) + 1;
    else { const t = rhs - p; ans = less ? (inc ? t : t - 1) : inc ? t : t + 1; }
    return W(num('ineq-extreme', `What is the ${less ? 'greatest' : 'least'} whole number x (0, 1, 2, ...) that is a solution of ${e}?`, R(ans),
      `Find the boundary value first (undo the operation as if it were an equation), then decide whether the boundary itself counts as a solution.`,
      `Example with different numbers: the least whole number solution of 3x > 10. The boundary is 10/3, about 3.33, so x must be more than that: 4 works and 3 does not.`,
      `Boundary: ${mulForm ? `${rhs} ÷ ${p}` : `${rhs} - ${p}`}. ${less ? 'Greatest' : 'Least'} whole number satisfying ${e} is ${ans}.`), { e, less: less ? 1 : 0 });
  }, (q) => { const f = fx(q); let best = -1; for (let v = 0; v <= 400; v++) if (holds(f.e, v)) { if (f.less) best = v; else { best = v; break; } } return eq(R(best), q.answer as Rat); }),

  T('g6u5.inequalities.solutions/yes-no-context', (g, d) => {
    const c = g.int(10, 60);
    const items: [string, string, string][] = [
      [`A coaster rider must be taller than ${c} inches (h > ${c}).`, '>', 'h'],
      [`A bus holds at most ${c} riders (r ≤ ${c}).`, '≤', 'r'],
      [`Players need at least ${c} points to advance (p ≥ ${c}).`, '≥', 'p'],
      [`A backpack must weigh less than ${c} pounds (w < ${c}).`, '<', 'w'],
    ];
    const [s, sym, v] = g.pick(items);
    const kinds = d === 'easy' ? [1, 2] : [0, 1, 2];
    const kind = g.pick(kinds);
    const a = kind === 0 ? c : kind === 1 ? (sym === '>' || sym === '≥' ? c + g.int(1, 9) : c - g.int(1, 9)) : (sym === '>' || sym === '≥' ? c - g.int(1, 9) : c + g.int(1, 9));
    const ans = sat(sym, a, c) ? 'Yes' : 'No';
    return W(mc(g, 'ineq-yesno', `${s} Is ${v} = ${a} a solution of this inequality?`, ans, [ans === 'Yes' ? 'No' : 'Yes'],
      'Substitute the number and decide if the inequality is true. Pay attention to whether it is strict (> or <) or includes equal (≥ or ≤).',
      'Example with different numbers: is 9 a solution of n ≥ 9? 9 is equal to 9, so yes. For n > 9 it would be no.',
      `${a} ${sym} ${c} is ${ans === 'Yes' ? 'true' : 'false'}, so the answer is ${ans}.`, true), { sym, c, a });
  }, (q) => { const f = fx(q); const r = f.sym === '>' ? f.a - f.c > 0 : f.sym === '<' ? f.c - f.a > 0 : f.sym === '≥' ? f.a - f.c >= 0 : f.c - f.a >= 0; return (q.answer === 'Yes') === r; }),

  T('g6u5.inequalities.solutions/shopping-limit', (g, d) => {
    const [a] = g.names();
    const p = g.int(2, lvl(d, 5, 9, 14));
    const maxN = g.int(3, lvl(d, 8, 12, 20));
    const slack = g.int(0, p - 1);
    const budget = p * maxN + slack;
    const atLeast = d !== 'easy' && g.chance(0.4);
    if (atLeast) {
      const need = budget;
      return W(num('ineq-shopping', `${a} must raise at least $${need} for a trip. Each ticket sells for $${p}. The inequality ${p}n ≥ ${need} gives n, the number of tickets sold. What is the fewest tickets ${a} can sell? Enter a whole number.`, R(Math.ceil(need / p)),
        'Divide the target by the price to find the boundary, then round to a whole number in the direction that still works.',
        'Example with different numbers: 4n ≥ 18. 18 ÷ 4 = 4.5 tickets, but you cannot sell half a ticket, and 4 tickets is only $16, so you need 5.',
        `${need} ÷ ${p} = ${need / p}, so at least ${Math.ceil(need / p)} tickets.`), { p, budget: need, up: 1 });
    }
    return W(num('ineq-shopping', `${a} has $${budget} to spend on books that cost $${p} each. The inequality ${p}n ≤ ${budget} gives n, the number of books. What is the greatest number of books ${a} can buy?`, R(maxN),
      'Divide the money by the price to find the boundary, then use only whole books.',
      'Example with different numbers: 4n ≤ 18. 18 ÷ 4 = 4.5, so the most whole books is 4.',
      `${budget} ÷ ${p} is between ${maxN} and ${maxN + 1}, so the most is ${maxN} books.`), { p, budget, up: 0 });
  }, (q) => { const f = fx(q); let n = 0; if (f.up) { while (f.p * n < f.budget) n++; } else { while (f.p * (n + 1) <= f.budget) n++; } return eq(R(n), q.answer as Rat); }),
];

// ======================================================= variables
interface Ctx { s: string; ind: string; dep: string; i: string; dv: string; kind: 'mul' | 'add'; k: number; rate: string; whenInd: string }
function ctxs(_g: G, k: number): Ctx[] {
  return [
    { s: `A dog walker earns $${k} for each walk.`, ind: 'the number of walks', dep: 'the total money earned', i: 'w', dv: 'e', kind: 'mul', k, rate: 'the pay per walk', whenInd: 'walks' },
    { s: `A car travels at a steady ${k} miles per hour.`, ind: 'the number of hours driven', dep: 'the distance traveled', i: 't', dv: 'd', kind: 'mul', k, rate: 'the speed of the car', whenInd: 'hours' },
    { s: `A gym charges $${k} per month.`, ind: 'the number of months', dep: 'the total cost', i: 'm', dv: 'c', kind: 'mul', k, rate: 'the monthly fee', whenInd: 'months' },
    { s: `A bakery packs ${k} muffins in each box.`, ind: 'the number of boxes', dep: 'the number of muffins', i: 'b', dv: 'm', kind: 'mul', k, rate: 'the muffins in one box', whenInd: 'boxes' },
    { s: `A hose fills a tub with ${k} liters every minute.`, ind: 'the number of minutes', dep: 'the liters of water', i: 'm', dv: 'w', kind: 'mul', k, rate: 'the liters per minute', whenInd: 'minutes' },
    { s: `Lena is ${k} years older than her brother Sam.`, ind: "Sam's age", dep: "Lena's age", i: 's', dv: 'l', kind: 'add', k, rate: 'the age difference', whenInd: 'years' },
    { s: `A book costs $${k} more in the store than online.`, ind: 'the online price', dep: 'the store price', i: 'o', dv: 'p', kind: 'add', k, rate: 'the price difference', whenInd: 'dollars' },
    { s: `Jamal is ${k} centimeters taller than his cousin.`, ind: "the cousin's height", dep: "Jamal's height", i: 'c', dv: 'j', kind: 'add', k, rate: 'the height difference', whenInd: 'centimeters' },
  ];
}
const rule = (c: Ctx, x: number) => (c.kind === 'mul' ? c.k * x : x + c.k);

const variables: GenDef[] = [
  T('g6u5.relationships.variables/identify', (g, d) => {
    const c = g.pick(ctxs(g, g.int(3, 15)).slice(0, d === 'easy' ? 5 : 8));
    const ask = d === 'easy' ? 'independent' : g.pick(['independent', 'dependent']);
    const good = ask === 'independent' ? c.ind : c.dep;
    const bad = [ask === 'independent' ? c.dep : c.ind, c.rate, 'the color of the objects'];
    return W(mc(g, 'variables-identify', `${c.s} In the relationship between ${c.ind} and ${c.dep}, which quantity is the ${ask} variable? (The independent variable is the one you choose or change; the dependent variable's value depends on it.)`, good, bad,
      'Ask yourself: which quantity do you choose freely, and which one is found from it by a rule?',
      'Example with different numbers: "A taxi costs $3 per mile." You choose how many miles to ride (independent); the fare depends on it (dependent).',
      `The ${ask} variable is ${good}.`), { ind: c.ind, dep: c.dep, ask });
  }, (q) => { const f = fx(q); return q.answer === (f.ask === 'independent' ? f.ind : f.dep); }),

  T('g6u5.relationships.variables/equation-choice', (g, d) => {
    const c = g.pick(ctxs(g, g.int(3, 15)).slice(0, d === 'easy' ? 5 : 8));
    const good = c.kind === 'mul' ? `${c.dv} = ${c.k}${c.i}` : `${c.dv} = ${c.i} + ${c.k}`;
    const bad = c.kind === 'mul' ? [`${c.dv} = ${c.i} + ${c.k}`, `${c.i} = ${c.k}${c.dv}`, `${c.dv} = ${c.i} ÷ ${c.k}`] : [`${c.dv} = ${c.k}${c.i}`, `${c.dv} = ${c.i} - ${c.k}`, `${c.i} = ${c.dv} + ${c.k}`];
    return W(mc(g, 'variables-equation', `${c.s} Let ${c.i} be ${c.ind} and ${c.dv} be ${c.dep}. Which equation shows ${c.dv} in terms of ${c.i}?`, good, bad,
      'Test a small value for the independent variable in your head and see what the dependent variable should be.',
      'Example with different numbers: if a pass costs $5 per month, then after 2 months the cost is 10, so c = 5m fits (5 * 2 = 10).',
      `${c.kind === 'mul' ? `Each ${c.whenInd.slice(0, -1)} multiplies by ${c.k}` : `${c.dv} is always ${c.k} more than ${c.i}`}, so ${good}.`), { kind: c.kind, k: c.k, i: c.i, dv: c.dv });
  }, (q) => {
    const f = fx(q); const a = q.answer as string; const x = 7;
    const m1 = /^(\w) = (\d+)(\w)$/.exec(a); const m2 = /^(\w) = (\w) \+ (\d+)$/.exec(a);
    if (m1) return f.kind === 'mul' && m1[1] === f.dv && m1[3] === f.i && Number(m1[2]) * x === f.k * x;
    if (m2) return f.kind === 'add' && m2[1] === f.dv && m2[2] === f.i && Number(m2[3]) + x === x + f.k;
    return false;
  }),

  T('g6u5.relationships.variables/change-effect', (g, d) => {
    const c = g.pick(ctxs(g, g.int(3, 15)).slice(0, d === 'easy' ? 5 : 8));
    const x0 = g.int(2, 9), n = g.int(2, lvl(d, 4, 6, 9));
    const inc = rule(c, x0 + n) - rule(c, x0);
    return W(num('variables-change', `${c.s} Let ${c.i} be ${c.ind} and ${c.dv} be ${c.dep}. At first ${c.i} = ${x0}. Then ${c.i} goes up by ${n}. By how much does ${c.dv} go up? Enter a number.`, R(inc),
      'Compute the dependent variable before and after the change and subtract, or think about what each extra unit adds.',
      'Example with different numbers: if p = 6t, going from t = 2 to t = 5 changes p from 12 to 30, an increase of 18.',
      `${c.dv} changes from ${rule(c, x0)} to ${rule(c, x0 + n)}, an increase of ${inc}.`), { kind: c.kind, k: c.k, x0, n });
  }, (q) => { const f = fx(q); const r = (x: number) => (f.kind === 'mul' ? f.k * x : x + f.k); return eq(R(r(f.x0 + f.n) - r(f.x0)), q.answer as Rat); }),

  T('g6u5.relationships.variables/axis', (g, d) => {
    const c = g.pick(ctxs(g, g.int(3, 15)).slice(0, d === 'easy' ? 5 : 8));
    const horiz = g.chance(0.5);
    const good = horiz ? c.ind : c.dep;
    return W(mc(g, 'variables-axis', `${c.s} Mia makes a graph. By the usual convention, which quantity goes on the ${horiz ? 'horizontal (x)' : 'vertical (y)'} axis?`, good, [horiz ? c.dep : c.ind, c.rate, 'neither one'],
      'The independent variable goes on the horizontal axis; the dependent variable goes on the vertical axis.',
      'Example with different numbers: for "cost depends on the number of tickets", tickets go on the x-axis and cost on the y-axis.',
      `${horiz ? 'Independent' : 'Dependent'} variable: ${good}.`), { ind: c.ind, dep: c.dep, horiz: horiz ? 1 : 0 });
  }, (q) => { const f = fx(q); return q.answer === (f.horiz ? f.ind : f.dep); }),
];

// ======================================================= tables
const mkTable = (h1: string, h2: string, rows: [number | string, number | string][]) => `${h1} | ${h2}\n` + rows.map(([a, b]) => `${a} | ${b}`).join('\n');
const LABELS: [string, string][] = [['hours', 'miles'], ['boxes', 'muffins'], ['weeks', 'dollars saved'], ['minutes', 'liters']];
const tables: GenDef[] = [
  T('g6u5.relationships.tables/missing-y', (g, d) => {
    const mulRule = d === 'easy' ? true : g.chance(0.6);
    const k = g.int(2, lvl(d, 6, 9, 15));
    const [l1, l2] = mulRule ? g.pick(LABELS) : ['x', 'y'];
    const xs = lvl(d, [1, 2, 3, 4], [1, 2, 3, 5], [2, 3, 5, 8, 10]);
    const f = (x: number) => (mulRule ? k * x : x + k);
    const askX = g.pick(xs.slice(-2));
    const known = xs.filter((x) => x !== askX);
    const rows: [number | string, number | string][] = xs.map((x) => [x, x === askX ? '?' : f(x)]);
    const rowOrd = [...rows];
    void known;
    return W(num('table-missing-y', `The table follows a rule: ${mulRule ? 'y is always the same number times x' : 'y is always the same number more than x'}.\n${mkTable(l1, l2, rowOrd)}\nWhat number replaces the ? in the table?`, R(f(askX)),
      `Use one complete row to find the rule (${mulRule ? 'divide y by x' : 'subtract x from y'}), then apply it to the row with the ?.`,
      mulRule ? 'Example with different numbers: rows (2, 10) and (3, ?). 10 ÷ 2 = 5, so the rule is "times 5", and ? = 5 * 3.' : 'Example with different numbers: rows (4, 9) and (6, ?). 9 - 4 = 5, so the rule is "add 5", and ? = 6 + 5.',
      `Rule: ${mulRule ? `y = ${k}x` : `y = x + ${k}`}. For ${l1} = ${askX}, the missing value is ${f(askX)}.`), { mulRule: mulRule ? 1 : 0, x1: known[0], y1: f(known[0]), xt: askX });
  }, (q) => { const f = fx(q); return eq(f.mulRule ? rat(f.y1 * f.xt, f.x1) : R(f.y1 + (f.xt - f.x1)), q.answer as Rat); }),

  T('g6u5.relationships.tables/choose-equation', (g, d) => {
    const mulRule = g.chance(0.5);
    const k = g.int(2, lvl(d, 6, 9, 15));
    const xs = g.shuffle([1, 2, 3, 4, 5, 6, 7, 8]).slice(0, 4).sort((a, b) => a - b);
    const xs2 = d === 'easy' ? [1, 2, 3, 4] : xs.map((x) => x + (mulRule ? 0 : 3));
    const ys = xs2.map((x) => (mulRule ? k * x : x + k));
    const good = mulRule ? `y = ${k}x` : `y = x + ${k}`;
    const bad = mulRule ? [`y = x + ${k}`, `x = ${k}y`, `y = x ÷ ${k}`] : [`y = ${k}x`, `y = x - ${k}`, `x = ${k}y`];
    return W(mc(g, 'table-equation', `Which equation fits every row of the table?\n${mkTable('x', 'y', xs2.map((x, i) => [x, ys[i]]))}`, good, bad,
      'Test an equation on every row of the table, not just one. Look at how y compares with x in each row.',
      'Example with different numbers: rows (1, 2), (2, 3), (3, 4). y is always 1 more than x, so y = x + 1.',
      `In each row ${mulRule ? `y = ${k} * x` : `y is ${k} more than x`}, so ${good}.`), { xs: xs2, ys });
  }, (q) => {
    const f = fx(q); const xs = f.xs as number[], ys = f.ys as number[];
    const test = (e: string) => xs.every((x, i) => { let m: RegExpExecArray | null;
      if ((m = /^y = (\d+)x$/.exec(e))) return +m[1] * x === ys[i];
      if ((m = /^y = x \+ (\d+)$/.exec(e))) return x + +m[1] === ys[i];
      if ((m = /^y = x - (\d+)$/.exec(e))) return x - +m[1] === ys[i];
      if ((m = /^y = x ÷ (\d+)$/.exec(e))) return x / +m[1] === ys[i];
      if ((m = /^x = (\d+)y$/.exec(e))) return +m[1] * ys[i] === x;
      return false; });
    const good = q.choices!.filter(test); return good.length === 1 && good[0] === q.answer;
  }),

  T('g6u5.relationships.tables/equation-value', (g, d) => {
    const c = g.pick(ctxs(g, g.int(3, lvl(d, 9, 12, 20))).slice(0, d === 'easy' ? 5 : 8));
    const x = g.int(2, lvl(d, 9, 12, 25));
    const y = rule(c, x);
    const rev = d !== 'easy' && g.chance(0.5);
    const eqn = c.kind === 'mul' ? `${c.dv} = ${c.k}${c.i}` : `${c.dv} = ${c.i} + ${c.k}`;
    const txt = rev ? `${c.s} The equation ${eqn} relates ${c.i} (${c.ind}) and ${c.dv} (${c.dep}). If ${c.dv} = ${y}, what is ${c.i}? Enter a number.` : `${c.s} The equation ${eqn} relates ${c.i} (${c.ind}) and ${c.dv} (${c.dep}). What is ${c.dv} when ${c.i} = ${x}? Enter a number.`;
    return W(num('table-equation-value', txt, R(rev ? x : y),
      rev ? 'Put the known value in for the dependent variable, then undo the operation to find the other.' : 'Substitute the given value for the independent variable and compute.',
      rev ? 'Example with different numbers: y = 6x and y = 54. Then 6x = 54, so x = 54 ÷ 6.' : 'Example with different numbers: y = 6x, x = 4 gives y = 6 * 4.',
      rev ? `${y} = ${c.kind === 'mul' ? `${c.k}${c.i}` : `${c.i} + ${c.k}`}, so ${c.i} = ${x}.` : `${c.dv} = ${c.kind === 'mul' ? `${c.k} * ${x}` : `${x} + ${c.k}`} = ${y}.`), { kind: c.kind, k: c.k, x, y, rev: rev ? 1 : 0 });
  }, (q) => {
    const f = fx(q); const table: number[] = []; for (let i = 0; i <= 80; i++) table.push(f.kind === 'mul' ? f.k * i : i + f.k);
    return f.rev ? eq(R(table.indexOf(f.y)), q.answer as Rat) : eq(R(table[f.x]), q.answer as Rat);
  }),

  T('g6u5.relationships.tables/missing-x', (g, d) => {
    const mulRule = d === 'easy' ? true : g.chance(0.6);
    const k = g.int(2, lvl(d, 6, 9, 15));
    const [l1, l2] = mulRule ? g.pick(LABELS) : ['x', 'y'];
    const xs = lvl(d, [1, 2, 3, 4], [2, 3, 5, 6], [2, 4, 7, 9, 12]);
    const f = (x: number) => (mulRule ? k * x : x + k);
    const hidden = xs[xs.length - 1] + g.int(1, 3);
    const rows: [number | string, number | string][] = [...xs.map((x) => [x, f(x)] as [number, number]), ['?', f(hidden)]];
    return W(num('table-missing-x', `A table follows a rule that is the same for every row.\n${mkTable(l1, l2, rows)}\nWhat number replaces the ? in the ${l1} column?`, R(hidden),
      `Find the rule from a complete row (${mulRule ? 'y ÷ x' : 'y - x'}), then work backward from the y value in the last row.`,
      mulRule ? 'Example with different numbers: rows (3, 15) and (?, 40). The rule is times 5 (15 ÷ 3), so ? = 40 ÷ 5.' : 'Example with different numbers: rows (3, 10) and (?, 25). The rule is add 7 (10 - 3), so ? = 25 - 7.',
      `Rule: ${mulRule ? `y = ${k}x` : `y = x + ${k}`}. ${f(hidden)} ${mulRule ? `÷ ${k}` : `- ${k}`} = ${hidden}.`), { mulRule: mulRule ? 1 : 0, x1: xs[0], y1: f(xs[0]), yt: f(hidden) });
  }, (q) => { const f = fx(q); return eq(f.mulRule ? rat(f.yt * f.x1, f.y1) : R(f.x1 + (f.yt - f.y1)), q.answer as Rat); }),
];

export const UNIT5: GenDef[] = [...substitute, ...write, ...addSkill, ...mulSkill, ...rationalSkill, ...writeIneq, ...numberLine, ...solIneq, ...variables, ...tables];
void sub;
