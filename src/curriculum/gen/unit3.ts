// Unit 3 (g6u3): factors, multiples and rational numbers (6.NS.4-8). Original wording; every loop is bounded and has a valid fallback.
import { add, cmp, formatDecimal, gcd, lcm, parseRational, rat, sub, toNumber, type Rat } from '../rational';
import { Dec, mc, num, type Diff, type G, type GQ } from './kit';
import type { GenDef } from './types';

const T = (id: string, make: GenDef['make'], verify: GenDef['verify'], diffs?: Diff[]): GenDef => ({ id, skill: id.split('/')[0], make, verify, ...(diffs ? { diffs } : {}) });
const W = (q: GQ, facts: GQ['facts']): GQ => ({ ...q, facts });
const lvl = <A,>(d: Diff, e: A, m: A, h: A): A => (d === 'easy' ? e : d === 'medium' ? m : h);
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const fx = (q: GQ) => q.facts as Record<string, any>;
const R = (n: number, dd = 1) => rat(n, dd);

// ---------- text helpers (display uses the true minus sign; answers stay parseable ASCII) ----------
const MN = '−';
const sg = (n: number) => (n < 0 ? MN + -n : String(n));
const fr = (r: Rat) => (r.d === 1 ? sg(r.n) : `${r.n < 0 ? MN : ''}${Math.abs(r.n)}/${r.d}`);
const dc = (r: Rat) => (formatDecimal(r) === null ? fr(r) : Dec(r).replace('-', MN)); // a non-terminating value is shown as a fraction
/** Show an exact rational: integers plainly, otherwise as a decimal (dec) or a fraction. */
const sh = (r: Rat, dec: boolean) => (r.d === 1 ? sg(r.n) : dec ? dc(r) : fr(r));
const shMix = (r: Rat) => (r.d === 1 ? sg(r.n) : r.d === 2 || r.d === 4 ? fr(r) : dc(r));
const pr = (s: string): Rat | null => parseRational(s.replace(/−/g, '-'));
const abs = (r: Rat) => rat(Math.abs(r.n), r.d);
const neg = (r: Rat) => rat(-r.n, r.d);
const ar = (r: Rat): number[] => [r.n, r.d];
const ra = (v: number[]) => rat(v[0], v[1]);
const pt = (x: Rat, y: Rat, dec: boolean) => `(${sh(x, dec)}, ${sh(y, dec)})`;
const ptParse = (s: string): [Rat, Rat] | null => { const m = /^\((.+), (.+)\)$/.exec(s); if (!m) return null; const a = pr(m[1]), b = pr(m[2]); return a && b ? [a, b] : null; };

type Kind = 'int' | 'dec' | 'frac';
/** A non-integer decimal/fraction (or integer) with |value| roughly in [lo, hi]. */
function rv(g: G, kind: Kind, lo: number, hi: number): Rat {
  if (kind === 'int') return rat(g.int(lo, hi));
  if (kind === 'dec') { let t = g.int(lo * 10, hi * 10); if (t % 10 === 0) t += 5; return rat(t, 10); }
  const d = g.pick([2, 4, 5, 8]); let n = g.int(lo * d, hi * d); if (n % d === 0) n += 1; return rat(n, d);
}
const kindOf = (g: G, d: Diff): Kind => (d === 'easy' ? 'int' : d === 'medium' ? 'dec' : g.pick<Kind>(['dec', 'frac']));
const spFactor = (n: number): number => { for (let p = 2; p * p <= n; p++) if (n % p === 0) return p; return n; };
/** Distinct coprime pair in [lo, hi] (bounded search; consecutive integers are the guaranteed fallback). */
function cop(g: G, hi: number, lo = 1): [number, number] {
  for (let i = 0; i < 60; i++) { const a = g.int(lo, hi), b = g.int(lo, hi); if (a !== b && gcd(a, b) === 1) return [a, b]; }
  return [hi, hi - 1];
}
const bruteGcf = (a: number, b: number) => { let best = 1; for (let k = 1; k <= Math.min(a, b); k++) if (a % k === 0 && b % k === 0) best = k; return best; };
const bruteLcm = (a: number, b: number) => { for (let m = Math.max(a, b); m <= a * b; m++) if (m % a === 0 && m % b === 0) return m; return a * b; };

// ============================== g6u3.factors.gcf ==============================
/** a = k*p, b = k*q with p, q coprime, so gcf(a, b) = k. */
function gcfPair(g: G, d: Diff): [number, number, number] {
  const [cap, klo, khi, plo] = lvl<[number, number, number, number]>(d, [40, 2, 6, 1], [70, 3, 10, 2], [100, 6, 16, 2]);
  const k = g.int(klo, khi);
  const [p, q] = cop(g, Math.floor(cap / k), plo);
  return [k * p, k * q, k];
}

const gcfBasic = T('g6u3.factors.gcf/greatest-common-factor', (g, d) => {
  const [a, b, k] = gcfPair(g, d);
  const q = num('greatest-common-factor', lvl(d, `What is the greatest common factor of ${a} and ${b}?`, `Find the GCF of ${a} and ${b}.`, `What is the largest whole number that divides both ${a} and ${b} with no remainder?`), R(k),
    'List the factors of each number, or write each as a product of prime factors.', 'Pick the biggest factor that appears in both lists (or multiply the prime factors the two numbers share).',
    `${a} = ${k} x ${a / k} and ${b} = ${k} x ${b / k}, and ${a / k} and ${b / k} have no common factor except 1. So the greatest common factor is ${k}.`);
  return W(q, { a, b });
}, (q) => { const { a, b } = fx(q); return (q.answer as Rat).n === bruteGcf(a, b) && (q.answer as Rat).d === 1; });

const BAG_ITEMS: Array<[string, string]> = [['red apples', 'green apples'], ['pencils', 'erasers'], ['sunflower seeds', 'pumpkin seeds'], ['soccer stickers', 'space stickers'], ['granola bars', 'fruit cups'], ['blue beads', 'gold beads']];
const gcfBags = T('g6u3.factors.gcf/equal-bags', (g, d) => {
  const [a, b, k] = gcfPair(g, d);
  const [X, Y] = g.pick(BAG_ITEMS);
  const [n1] = g.names();
  const base = `${n1} has ${a} ${X} and ${b} ${Y}. ${n1} wants to make identical bags so that every bag has the same number of ${X} and the same number of ${Y}, with nothing left over.`;
  const hard = d === 'hard';
  const q = num('equal-bags', hard ? `${base} If ${n1} makes as many bags as possible, how many items are in each bag altogether?` : `${base} What is the greatest number of bags ${n1} can make?`, R(hard ? (a + b) / k : k),
    'The number of bags must divide both amounts evenly.', hard ? 'First find the largest number of bags (the GCF), then see how many of each item go in one bag and add them.' : 'You want the largest number that divides both amounts: the greatest common factor.',
    `The greatest number of bags is gcf(${a}, ${b}) = ${k}. ${hard ? `Each bag gets ${a / k} ${X} and ${b / k} ${Y}, so ${(a + b) / k} items in all.` : `Each bag gets ${a / k} ${X} and ${b / k} ${Y}.`}`);
  return W(q, { a, b, hard: hard ? 1 : 0 });
}, (q) => {
  const { a, b, hard } = fx(q); let bags = 1;
  for (let k = 1; k <= 100; k++) if (a % k === 0 && b % k === 0) bags = k;
  return (q.answer as Rat).n === (hard ? a / bags + b / bags : bags);
});

const gcfPick = T('g6u3.factors.gcf/pick-the-gcf', (g, d) => {
  const [a, b, k] = gcfPair(g, d === 'easy' ? 'medium' : d);
  const L = lcm(a, b);
  const lessCommon = k / spFactor(k);
  const alts = [L, lessCommon, Math.min(a, b), a * b];
  const q = mc(g, 'pick-the-gcf', lvl(d, `Which number is the greatest common factor of ${a} and ${b}?`, `Which of these is the GCF of ${a} and ${b}?`, `A student needs the GCF of ${a} and ${b}. Which number should the student get?`), String(k), alts.map(String),
    'The GCF must divide BOTH numbers. The LCM is a different idea: it is a multiple of both.', 'Check each choice: does it divide both numbers evenly? Then choose the greatest one that does.',
    `${k} divides ${a} and ${b}, and no larger number does. ${L} is the least common multiple, ${lessCommon} is only a smaller common factor, and ${Math.min(a, b)} divides just one of the numbers.`);
  return W(q, { a, b });
}, (q) => { const { a, b } = fx(q); const g = bruteGcf(a, b); return q.answer === String(g) && (q.choices ?? []).filter((c) => a % Number(c) === 0 && b % Number(c) === 0 && Number(c) >= g).length === 1; });

// ============================== g6u3.factors.lcm ==============================
function lcmPair(g: G, d: Diff): [number, number] {
  const [lo, hi] = lvl<[number, number]>(d, [2, 6], [3, 10], [6, 12]);
  for (let i = 0; i < 80; i++) {
    const a = g.int(lo, hi), b = g.int(lo, hi);
    if (a === b) continue;
    if (d !== 'easy' && (a % b === 0 || b % a === 0)) continue;
    if (d === 'hard' && lcm(a, b) < 24) continue;
    return [a, b];
  }
  return d === 'easy' ? [3, 4] : d === 'medium' ? [4, 6] : [8, 12];
}

const lcmBasic = T('g6u3.factors.lcm/least-common-multiple', (g, d) => {
  const [a, b] = lcmPair(g, d);
  const L = lcm(a, b);
  const q = num('least-common-multiple', lvl(d, `What is the least common multiple of ${a} and ${b}?`, `Find the LCM of ${a} and ${b}.`, `What is the smallest positive number that is a multiple of both ${a} and ${b}?`), R(L),
    'List the multiples of each number: the first few, in order.', `Keep listing multiples of the larger number, ${Math.max(a, b)}, and test each one: is it also a multiple of the other number?`,
    `Multiples of ${a}: ${[1, 2, 3, 4].map((i) => a * i).join(', ')}, ... Multiples of ${b}: ${[1, 2, 3, 4].map((i) => b * i).join(', ')}, ... The smallest number on both lists is ${L}.`);
  return W(q, { a, b });
}, (q) => { const { a, b } = fx(q); return (q.answer as Rat).n === bruteLcm(a, b); });

const EVENTS: Array<[string, string, string]> = [['Bus A leaves the station every', 'Bus B leaves every', 'minutes'], ['A lighthouse flashes every', 'a buoy light flashes every', 'seconds'], ['Mia waters her plants every', 'she cleans the fish tank every', 'days'], ['A drum beats every', 'a cymbal crashes every', 'beats']];
const lcmEvents = T('g6u3.factors.lcm/repeating-events', (g, d) => {
  const [a, b] = lcmPair(g, d === 'easy' ? 'easy' : d);
  const [e1, e2, u] = g.pick(EVENTS);
  const L = lcm(a, b);
  const start = `${e1} ${a} ${u} and ${e2} ${b} ${u}. They both happen at time 0.`;
  if (d !== 'hard') {
    const q = num('repeating-events', `${start} After how many ${u} will they next happen together?`, R(L), 'Together means a time that is a multiple of BOTH numbers.', 'You want the first time that appears in both lists of multiples: the least common multiple.', `The first time both happen is the LCM of ${a} and ${b}, which is ${L} ${u}.`);
    return W(q, { a, b, N: 0 });
  }
  const m = g.int(2, 4), N = L * m + g.int(1, L - 1);
  const q = num('repeating-events', `${start} How many times do they happen together during the next ${N} ${u} (not counting time 0)?`, R(m), `Find how often they coincide first: that is the LCM of ${a} and ${b}.`, `Divide ${N} by that LCM and keep only the whole number of full cycles.`,
    `They coincide every ${L} ${u}. In ${N} ${u} there are ${m} full cycles of ${L} (since ${m} x ${L} = ${L * m} and the next one would be at ${L * (m + 1)}), so ${m} times.`);
  return W(q, { a, b, N });
}, (q) => {
  const { a, b, N } = fx(q);
  if (!N) return (q.answer as Rat).n === bruteLcm(a, b);
  let c = 0; for (let t = 1; t <= N; t++) if (t % a === 0 && t % b === 0) c++;
  return (q.answer as Rat).n === c;
});

const lcmOrGcf = T('g6u3.factors.lcm/gcf-or-lcm', (g, d) => {
  let a = 4, b = 6;
  const [lo, hi] = lvl<[number, number]>(d, [4, 9], [4, 12], [6, 12]);
  for (let i = 0; i < 80; i++) { const x = g.int(lo, hi), y = g.int(lo, hi); if (x !== y && gcd(x, y) > 1 && x % y !== 0 && y % x !== 0) { a = x; b = y; break; } }
  const useGcf = g.chance(0.5);
  const [n1] = g.names();
  const G0 = gcd(a, b), L0 = lcm(a, b);
  const gcfStories = [`${n1} has ${a} red markers and ${b} blue markers and wants to pack identical kits with no markers left over. What is the greatest number of kits ${n1} can pack?`, `A banner is ${a} feet by ${b} feet. ${n1} wants to cut it into the largest possible squares with no waste. How long is a side of each square, in feet?`];
  const lcmStories = [`${n1} swims every ${a} days and bikes every ${b} days. Both happened today. In how many days will ${n1} do both on the same day again?`, `Two gears turn together. One tooth mark repeats every ${a} clicks and another every ${b} clicks. After how many clicks do both marks line up again for the first time?`];
  const prompt = useGcf ? g.pick(gcfStories) : g.pick(lcmStories);
  const correct = useGcf ? G0 : L0;
  const q = mc(g, 'gcf-or-lcm', prompt, String(correct), [useGcf ? L0 : G0, a * b, a + b, Math.max(a, b)].map(String),
    'Ask: is the situation about splitting into equal groups (a factor) or about something repeating until it lines up (a multiple)?', 'Splitting or cutting into equal pieces uses the GCF. Repeating events that meet again use the LCM.',
    useGcf ? `Equal groups with nothing left over need a common factor, and the greatest one is the GCF: gcf(${a}, ${b}) = ${G0}.` : `Events that repeat and meet again need a common multiple, and the first time is the LCM: lcm(${a}, ${b}) = ${L0}.`);
  return W(q, { a, b, gcfMode: useGcf ? 1 : 0 });
}, (q) => { const { a, b, gcfMode } = fx(q); return q.answer === String(gcfMode ? bruteGcf(a, b) : bruteLcm(a, b)); });

// ============================== g6u3.factors.distributive ==============================
const parseFactored = (s: string) => { const m = /^(\d+)\((\d+) ([+−]) (\d+)\)$/.exec(s); return m ? { f: Number(m[1]), x: Number(m[2]), op: m[3], y: Number(m[4]) } : null; };
function sumPair(g: G, d: Diff): [number, number, number] {
  const [cap, klo, khi, plo] = lvl<[number, number, number, number]>(d, [40, 2, 8, 1], [70, 3, 10, 2], [100, 6, 16, 2]);
  const k = g.int(klo, khi);
  const [p, q] = cop(g, Math.floor(cap / (2 * k)), plo);
  return [k, p, q];
}

const distFactor = T('g6u3.factors.distributive/factor-the-sum', (g, d) => {
  const [k, p, q] = sumPair(g, d); const a = k * p, b = k * q;
  const s = spFactor(k);
  const correct = `${k}(${p} + ${q})`;
  const wrong = [`${k / s}(${p * s} + ${q * s})`, `${k}(${p} + ${b})`, `${k}(${p} ${MN} ${q})`, `${k}(${a} + ${q})`];
  const ques = q === 0 ? '' : lvl(d, `Use the greatest common factor to rewrite ${a} + ${b}. Which expression is equal to ${a} + ${b}?`, `Rewrite ${a} + ${b} as a product of the GCF and a sum. Which choice is correct?`, `Which expression writes ${a} + ${b} as (greatest common factor)(sum) using the distributive property?`);
  const qq = mc(g, 'factor-the-sum', ques, correct, wrong, 'Find the greatest common factor of the two numbers first.', 'Divide each number by the GCF; the two quotients go inside the parentheses.',
    `gcf(${a}, ${b}) = ${k}. ${a} = ${k} x ${p} and ${b} = ${k} x ${q}, so ${a} + ${b} = ${k}(${p} + ${q}). The factor ${k / s} also works but it is not the greatest common factor.`);
  return W(qq, { a, b });
}, (q) => {
  const { a, b } = fx(q);
  const ok = (c: string) => { const e = parseFactored(c); return !!e && e.op === '+' && e.f * (e.x + e.y) === a + b && e.f === bruteGcf(a, b) && gcd(e.x, e.y) === 1; };
  return ok(q.answer as string) && (q.choices ?? []).filter(ok).length === 1;
});

const distBlank = T('g6u3.factors.distributive/fill-the-blank', (g, d) => {
  const [k, p, q] = sumPair(g, d); const a = k * p, b = k * q;
  if (d === 'easy') return W(num('fill-the-blank', `${a} + ${b} = ${k} x (${p} + ${q}). If you add the two numbers inside the parentheses, what total do you get?`, R(p + q), `Both ${a} and ${b} were divided by ${k} to get the numbers in the parentheses.`, 'Add the two numbers inside the parentheses.', `${a} / ${k} = ${p} and ${b} / ${k} = ${q}, so the numbers inside add to ${p + q}. Check: ${k} x ${p + q} = ${a + b}.`), { a, b, k: 0, form: 0 });
  if (d === 'medium') return W(num('fill-the-blank', `${a} + ${b} = ${k}(__ + ${q}). What number goes in the blank?`, R(p), `The common factor is ${k}. Each number in the sum was divided by it.`, `Divide the first number, ${a}, by ${k}.`, `${a} = ${k} x ${p}, so ${a} + ${b} = ${k}(${p} + ${q}). The blank is ${p}.`), { a, b, k, form: 1 });
  return W(num('fill-the-blank', `${a} + ${b} = __(${p} + ${q}). The numbers in the parentheses have no common factor except 1. What number goes in the blank?`, R(k), 'The blank is the greatest common factor of the two numbers in the sum.', `Divide ${a} by ${p} (or find gcf(${a}, ${b})).`, `The blank is the GCF of ${a} and ${b}, which is ${k}. Check: ${k} x ${p + q} = ${a + b}.`), { a, b, k, form: 2 });
}, (q) => {
  const { a, b, form } = fx(q); const g0 = bruteGcf(a, b);
  const n = (q.answer as Rat).n;
  return form === 0 ? n === (a + b) / g0 : form === 1 ? n === a / g0 : n === g0;
});

const distWhichSum = T('g6u3.factors.distributive/which-sum', (g, d) => {
  const [k, p, q] = sumPair(g, d);
  const x = p, y = q;
  const f = k;
  const correct = `${f * x} + ${f * y}`;
  const wrongs = [`${f * x} + ${y}`, `${x} + ${f * y}`, `${f + x} + ${f + y}`, `${f * x} + ${f * y + f}`].filter((w) => { const m = w.split(' + ').map(Number); return m[0] + m[1] !== f * (x + y); });
  const qq = mc(g, 'which-sum', lvl(d, `Which sum is equal to ${f}(${x} + ${y})?`, `${g.names()[0]} writes ${f}(${x} + ${y}). Which sum has the same value?`, `Use the distributive property: which sum equals ${f}(${x} + ${y})?`), correct, wrongs,
    'The distributive property multiplies the number outside the parentheses by EACH number inside.', `Compute ${f} x ${x} and ${f} x ${y}, then add them.`,
    `${f}(${x} + ${y}) = ${f} x ${x} + ${f} x ${y} = ${f * x} + ${f * y}. The other choices multiply only one number or add instead of multiplying.`);
  return W(qq, { f, x, y });
}, (q) => { const { f, x, y } = fx(q); const val = (c: string) => c.split(' + ').map(Number).reduce((s, v) => s + v, 0); const ev = (q.choices ?? []).filter((c) => val(c) === f * x + f * y); return ev.length === 1 && ev[0] === q.answer; });

// ============================== g6u3.integers.context ==============================
interface Cx { pos: (v: string) => string; neg: (v: string) => string; zero: string; money?: boolean }
const CTX: Cx[] = [
  { pos: (v) => `The temperature rises ${v} degrees`, neg: (v) => `The temperature falls ${v} degrees`, zero: 'The temperature does not change' },
  { pos: (v) => `A hiker is ${v} meters above sea level`, neg: (v) => `A diver is ${v} meters below sea level`, zero: 'A boat floats at sea level' },
  { pos: (v) => `Mia deposits $${v}`, neg: (v) => `Mia withdraws $${v}`, zero: 'Mia leaves her balance unchanged', money: true },
  { pos: (v) => `A team gains ${v} yards`, neg: (v) => `A team loses ${v} yards`, zero: 'A team gains no yards and loses none' },
  { pos: (v) => `A lift is ${v} floors above the ground floor`, neg: (v) => `A lift is ${v} floors below the ground floor`, zero: 'A lift is at the ground floor' },
  { pos: (v) => `A player earns ${v} points`, neg: (v) => `A player loses ${v} points`, zero: "A player's score does not change" },
];
const ctxVal = (g: G, d: Diff, c: Cx): { txt: string; r: Rat } => {
  if (d === 'hard') { const k = g.int(1, 19); return c.money ? { txt: `${k}.50`, r: rat(2 * k + 1, 2) } : { txt: `${k}.5`, r: rat(2 * k + 1, 2) }; }
  const n = d === 'easy' ? g.int(1, 20) : g.int(10, 99);
  return { txt: String(n), r: rat(n) };
};

const ctxWrite = T('g6u3.integers.context/write-the-integer', (g, d) => {
  const ci = g.int(0, CTX.length - 1); const c = CTX[ci];
  const { txt, r } = ctxVal(g, d, c);
  const negative = g.chance(0.6);
  const phrase = negative ? c.neg(txt) : c.pos(txt);
  const q = num('write-the-integer', `Use a positive or negative number to represent this situation: ${phrase}. (Type the number; use a minus sign for a negative.)`, negative ? neg(r) : r,
    'Positive numbers show gains, increases and "above"; negative numbers show losses, decreases and "below".', `Ignore the sign for a moment: the size of the number is ${txt}. Then decide whether the situation is above/gain or below/loss compared with 0.`,
    `${phrase}. This is ${negative ? 'a decrease or below zero, so the number is negative' : 'an increase or above zero, so the number is positive'}: ${negative ? MN : ''}${txt}.`);
  return W(q, { ci, v: ar(r), negative: negative ? 1 : 0 });
}, (q) => { const { ci, v, negative } = fx(q); const c = CTX[ci]; const txt = q.prompt.includes(c.neg(Dec(ra(v)).replace(/\.50?$/, ''))) ? 'n' : 'p'; void txt; const sign = q.prompt.includes('falls') || q.prompt.includes('below') || q.prompt.includes('withdraws') || q.prompt.includes('loses') ? -1 : 1; return sign === (negative ? -1 : 1) && (q.answer as Rat).n * ra(v).d === sign * ra(v).n * (q.answer as Rat).d; });

const ctxPair = T('g6u3.integers.context/pair-of-situations', (g, d) => {
  const ci = g.int(0, CTX.length - 1); const c = CTX[ci];
  const a = g.int(2, d === 'easy' ? 12 : 60), b = g.int(2, d === 'easy' ? 12 : 60);
  const order = d === 'easy' ? 0 : g.int(0, 1);
  const A = String(a), B = String(b);
  const pa = c.pos(A), nb = c.neg(B);
  if (d === 'hard') {
    const correct = `${a}, ${MN}${b}, 0`;
    const q = mc(g, 'pair-of-situations', `Situation 1: ${pa}. Situation 2: ${nb}. Situation 3: ${c.zero}. Which list of integers represents Situations 1, 2 and 3, in order?`, correct, [`${MN}${a}, ${b}, 0`, `${a}, ${b}, 0`, `${a}, ${MN}${b}, 1`],
      'Decide the sign for each situation separately. Zero means no change from the starting value.', 'Situation 3 describes no change, so its number is neither positive nor negative.', `Situation 1 is positive (${a}), Situation 2 is negative (${MN}${b}), and "no change" is 0.`);
    return W(q, { a, b, order: 2 });
  }
  const first = order === 0 ? pa : nb, second = order === 0 ? nb : pa;
  const correct = order === 0 ? `${a} and ${MN}${b}` : `${MN}${b} and ${a}`;
  const wrong = order === 0 ? [`${MN}${a} and ${b}`, `${a} and ${b}`, `${MN}${a} and ${MN}${b}`] : [`${b} and ${MN}${a}`, `${b} and ${a}`, `${MN}${b} and ${MN}${a}`];
  const q = mc(g, 'pair-of-situations', `Situation 1: ${first}. Situation 2: ${second}. Which pair of integers represents Situation 1 and Situation 2, in that order?`, correct, wrong,
    'Check each situation on its own: is it an increase/above (positive) or a decrease/below (negative)?', 'Keep the order: the first number goes with Situation 1, the second with Situation 2.',
    `${first} is ${order === 0 ? 'positive' : 'negative'}, and ${second} is ${order === 0 ? 'negative' : 'positive'}. In order that is ${correct}.`);
  return W(q, { a, b, order });
}, (q) => {
  const { a, b, order } = fx(q);
  const exp = order === 0 ? [a, -b] : order === 1 ? [-b, a] : [a, -b, 0];
  const got = (q.answer as string).split(/ and |, /).map((t) => pr(t)?.n);
  return got.length === exp.length && got.every((v, i) => v === exp[i]);
});

const ctxMeaning = T('g6u3.integers.context/what-does-it-mean', (g, d) => {
  const ci = g.int(0, CTX.length - 1); const c = CTX[ci];
  const { txt, r } = ctxVal(g, d, c);
  const other = d === 'hard' ? `${g.int(20, 30)}.5` : String(g.int(1, 9) + (d === 'easy' ? 20 : 100));
  const otherTxt = c.money && d === 'hard' ? `${other.split('.')[0]}.50` : other;
  const kind = d === 'easy' ? (g.chance(0.5) ? 1 : -1) : g.pick([1, -1, 0]);
  if (kind === 0) {
    const q = mc(g, 'what-does-it-mean', 'In a situation described with integers, which statement tells what the number 0 means?', c.zero, [c.pos(txt), c.neg(txt), c.neg(otherTxt)],
      'Zero is neither positive nor negative. It is the starting point between the two opposite directions.', 'Look for the choice where nothing changes or the value sits exactly at the reference point.', `Zero marks the reference point, so it matches "${c.zero.charAt(0).toLowerCase() + c.zero.slice(1)}".`);
    return W(q, { ci, v: ar(r), kind, o: otherTxt });
  }
  const shown = `${kind < 0 ? MN : ''}${txt}`;
  const correct = kind < 0 ? c.neg(txt) : c.pos(txt);
  const wrong = [kind < 0 ? c.pos(txt) : c.neg(txt), c.zero, kind < 0 ? c.neg(otherTxt) : c.pos(otherTxt)];
  const q = mc(g, 'what-does-it-mean', `In a situation, the number ${shown} is used. Which situation does ${shown} represent?`, correct, wrong,
    `The sign tells the direction: positive means one way, negative means the opposite way. The size, ${txt}, tells how much.`, 'Match BOTH the direction and the amount.',
    `${shown} has size ${txt} and ${kind < 0 ? 'a negative sign, which means a decrease or below zero' : 'a positive sign, which means an increase or above zero'}. That matches: ${correct}.`);
  return W(q, { ci, v: ar(r), kind, o: otherTxt });
}, (q) => {
  const { ci, v, kind, o } = fx(q); const c = CTX[ci]; const txt = q.prompt.includes('number 0') ? '' : (Dec(abs(ra(v))));
  void txt;
  const choices = q.choices ?? [];
  const exact = (s: string) => choices.filter((x) => x === s).length === 1 && q.answer === s;
  if (kind === 0) return exact(c.zero) && choices.includes(c.neg(o));
  const t = q.prompt.match(/the number (\S+) is used/)?.[1] ?? '';
  const mag = t.replace(MN, '');
  return exact(kind < 0 ? c.neg(mag) : c.pos(mag)) && choices.includes(kind < 0 ? c.pos(mag) : c.neg(mag));
});

// ============================== g6u3.integers.opposites ==============================
const oppOf = T('g6u3.integers.opposites/opposite-of', (g, d) => {
  if (d === 'hard') {
    const k = g.pick([3, 5]); const kind = g.pick<Kind>(['int', 'dec', 'frac']);
    const x = rv(g, kind, 1, 12); const v = g.chance(0.5) ? neg(x) : x;
    const word = k === 3 ? 'the opposite of the opposite of the opposite of' : 'the opposite of the opposite of the opposite of the opposite of the opposite of';
    const q = num('opposite-of', `What is ${word} ${sh(v, true)}?`, k % 2 ? neg(v) : v, 'Taking the opposite flips the sign each time.', 'An odd number of flips gives the opposite of the original number.', `Each "opposite of" flips the sign. After ${k} flips (an odd number) the number is the opposite of ${sh(v, true)}.`);
    return W(q, { v: ar(v), k });
  }
  const x = rv(g, d === 'easy' ? 'int' : g.pick<Kind>(['dec', 'frac']), 1, 15); const v = g.chance(0.6) ? neg(x) : x;
  const q = num('opposite-of', `What is the opposite of ${sh(v, true)}?`, neg(v), 'The opposite of a number is the same distance from 0 on the other side of 0.', 'Change the sign of the number but keep its size.', `${sh(v, true)} is ${sh(abs(v), true)} units from 0, so its opposite is on the other side of 0, ${sh(neg(v), true)} (type it as ${(neg(v)).d === 1 ? neg(v).n : `${neg(v).n}/${neg(v).d}`}).`);
  return W(q, { v: ar(v), k: 1 });
}, (q) => { const { v, k } = fx(q); const x = ra(v); const exp = Math.abs(k) % 2 ? -toNumber(x) : toNumber(x); return Math.abs(toNumber(q.answer as Rat) - exp) < 1e-9; });

const oppDistance = T('g6u3.integers.opposites/distance-apart', (g, d) => {
  const kind = kindOf(g, d); const x = abs(rv(g, kind, 1, d === 'easy' ? 15 : 9));
  const [n1] = g.names();
  const showX = sh(x, true);
  const form = g.int(0, 1);
  const prompt = form === 0 ? `On a number line, point A is at ${MN}${showX} and point B is at the opposite of A. How many units apart are A and B?` : `${n1} starts at ${showX} on a number line and walks to the opposite of ${showX}. How many units does ${n1} walk?`;
  const q = num('distance-apart', prompt, rat(2 * x.n, x.d), 'The opposite is on the other side of 0, the same distance from 0.', 'Add the distance from the start to 0 and the distance from 0 to the opposite.', `${showX} is ${showX} units from 0, and its opposite is ${showX} units on the other side. The total is ${showX} + ${showX} = ${sh(rat(2 * x.n, x.d), true)}.`);
  return W(q, { v: ar(x) });
}, (q) => { const { v } = fx(q); const x = ra(v); const pos = x, opp = neg(x); return Math.abs(toNumber(q.answer as Rat) - Math.abs(toNumber(pos) - toNumber(opp))) < 1e-9; });

const oppPick = T('g6u3.integers.opposites/pick-the-opposite', (g, d) => {
  const sign = g.chance(0.5) ? -1 : 1;
  let x: Rat, wrong: Rat[], dec = d !== 'hard';
  if (d === 'easy') { x = rat(sign * g.int(2, 12)); wrong = [x, rat(1, x.n), rat(-1, x.n)]; }
  else if (d === 'medium') { const w = g.int(1, 9); let k = g.int(1, 9); if (k === w) k = (k % 9) + 1; x = rat(sign * (w * 10 + k), 10); wrong = [x, rat(sign * (k * 10 + w), 10), rat(-sign * (k * 10 + w), 10)]; }
  else { let a = g.int(1, 9), b = g.int(2, 9); if (a === b) a = 1; if (gcd(a, b) !== 1) { a = 1; } if (a === b) b = 2; x = rat(sign * a, b); wrong = [x, rat(sign * b, a), rat(-sign * b, a)]; dec = false; }
  const o = neg(x);
  const q = mc(g, 'pick-the-opposite', `Which number is the opposite of ${sh(x, dec)}?`, sh(o, dec), wrong.map((w) => sh(w, dec)),
    'Opposites are the same distance from 0, on different sides of 0.', 'Only the sign changes. Do not flip the digits or take the reciprocal.', `The opposite of ${sh(x, dec)} keeps the same size and changes the sign: ${sh(o, dec)}.`);
  return W(q, { v: ar(x) });
}, (q) => { const { v } = fx(q); const x = ra(v); const good = (q.choices ?? []).filter((c) => { const r = pr(c); return !!r && Math.abs(toNumber(r) + toNumber(x)) < 1e-9; }); return good.length === 1 && good[0] === q.answer; });

// ============================== g6u3.number-line.locate ==============================
const locTicks = T('g6u3.number-line.locate/count-the-ticks', (g, d) => {
  const left = g.chance(0.5); const c = g.int(2, 12);
  let step: Rat, stepTxt: string, intro: string;
  if (d === 'easy') { step = rat(1); stepTxt = '1 unit'; intro = `On a number line, 0 is marked and the tick marks are 1 unit apart.`; }
  else if (d === 'medium') { step = g.pick([rat(1, 2), rat(1, 5), rat(1, 4), rat(1, 10)]); stepTxt = `${dc(step)} unit`; intro = `On a number line, 0 is marked and the tick marks are ${dc(step).replace(MN, '')} of a unit apart.`; }
  else { const m = g.pick([3, 4, 5, 6, 8]); step = rat(1, m); stepTxt = ''; intro = `On a number line, the points 0 and 1 are marked and the space between them is divided into ${m} equal parts by tick marks. The tick marks continue past 0 and 1 the same way.`; }
  const q = num('count-the-ticks', `${intro} Point P is ${c} tick marks to the ${left ? 'left' : 'right'} of 0. What number is P? (Type a fraction or decimal; use a minus sign if it is negative.)`, rat((left ? -c : c) * step.n, step.d),
    'Each tick mark moves you one step from 0. Left means negative, right means positive.', 'Multiply the number of tick marks by the size of one step to get the distance from 0.', `${c} steps of ${stepTxt || F1(step)} is a distance of ${F1(rat(c * step.n, step.d))} from 0. It is on the ${left ? `left, so P is ${MN}` : 'right, so P is '}${F1(rat(c * step.n, step.d))}.`);
  return W(q, { c, s: ar(step), left: left ? 1 : 0 });
}, (q) => { const { c, s, left } = fx(q); const v = (c * s[0]) / s[1] * (left ? -1 : 1); return Math.abs(toNumber(q.answer as Rat) - v) < 1e-9; });
const F1 = (r: Rat) => (r.d === 1 ? String(r.n) : `${r.n}/${r.d}`);

const locBetween = T('g6u3.number-line.locate/between-integers', (g, d) => {
  const w = g.int(1, 9);
  let r: Rat;
  if (d === 'easy') r = rat(-(2 * w + 1), 2);
  else if (d === 'medium') r = rat(-(w * 10 + g.pick([1, 2, 3, 4, 6, 7, 8, 9])), 10);
  else { const den = g.pick([3, 4, 5, 7]); r = rat(-(w * den + g.int(1, den - 1)), den); }
  const fl = Math.floor(r.n / r.d);
  const correct = `${sg(fl)} and ${sg(fl + 1)}`;
  const wrong = [`${sg(fl + 1)} and ${sg(fl + 2)}`, `${-fl - 1} and ${-fl}`, `${sg(fl - 1)} and ${sg(fl)}`];
  const q = mc(g, 'between-integers', `A point on a number line is at ${d === 'medium' ? dc(r) : fr(r)}. Between which two consecutive integers does the point lie?`, correct, wrong,
    'Negative numbers are to the left of 0. The more negative the number, the farther left it is.', `Find the two integers on either side of the point. For a negative number, the integer farther from 0 is on the left.`,
    `${d === 'medium' ? dc(r) : fr(r)} is ${sh(abs(r), d === 'medium')} units to the left of 0. That is more than ${-fl - 1} but less than ${-fl} units, so the point lies between ${sg(fl)} and ${sg(fl + 1)}.`);
  return W(q, { v: ar(r) });
}, (q) => { const { v } = fx(q); const x = toNumber(ra(v)); const lo = Math.floor(x); return q.answer === `${sg(lo)} and ${sg(lo + 1)}` && x > lo && x < lo + 1; });

const locWhich = T('g6u3.number-line.locate/which-point', (g, d) => {
  const kind: Kind = d === 'easy' ? 'dec' : d === 'medium' ? 'dec' : 'frac';
  let t: Rat;
  if (d === 'easy') t = rat(-(2 * g.int(1, 7) + 1), 2);
  else if (d === 'medium') t = rat(-(g.int(1, 6) * 10 + g.pick([1, 2, 3, 4, 6, 7, 8, 9])), 10);
  else { const den = g.pick([3, 4, 5]); t = rat(-(g.int(1, 2) * den + g.int(1, den - 1)), den); }
  void kind;
  const dec = d !== 'hard'; const tr = abs(t); const w = Math.trunc(tr.n / tr.d);
  const vals = [rat(tr.n, tr.d), t, rat(-w), rat(-(w + 1))];
  const letters = g.shuffle(['A', 'B', 'C', 'D']);
  const place = (v: Rat) => `${sh(abs(v), dec)} units to the ${v.n < 0 ? 'left' : 'right'} of 0`;
  const desc = letters.map((L, i) => `${L} is ${place(vals[i])}`).join('; ');
  const correct = `Point ${letters[1]}`;
  const q = mc(g, 'which-point', `Four points are marked on a number line. ${desc}. Which point is located at ${sh(t, dec)}?`, correct, [letters[0], letters[2], letters[3]].map((L) => `Point ${L}`),
    'Negative numbers are to the left of 0. Match both the direction and the exact distance.', 'Check each point: does it have the right distance from 0, and is it on the correct side?', `${sh(t, dec)} is ${sh(tr, dec)} units to the left of 0, which matches point ${letters[1]}. The point with the same distance on the right is ${sh(tr, dec)}, and the others have different distances.`);
  return W(q, { target: ar(t), pts: vals.flatMap(ar), letters: letters.join('') });
}, (q) => { const { target, pts, letters } = fx(q); const tg = toNumber(ra(target)); let idx = -1; for (let i = 0; i < 4; i++) if (Math.abs(pts[2 * i] / pts[2 * i + 1] - tg) < 1e-9) idx = idx === -1 ? i : -2; return idx >= 0 && q.answer === `Point ${letters[idx]}`; });

const locMove = T('g6u3.number-line.locate/move-along-the-line', (g, d) => {
  const kind = kindOf(g, d);
  const p = rv(g, kind, 1, 8), m = abs(rv(g, kind === 'int' ? 'int' : kind, 1, 8));
  const start = g.chance(0.6) ? neg(p) : p;
  const right = g.chance(0.5);
  const pos = d === 'hard' ? fr : (r: Rat) => sh(r, true);
  const [n1] = g.names();
  const end = right ? add(start, m) : sub(start, m);
  const q = num('move-along-the-line', `${n1} puts a marker on a number line at ${pos(start)}. ${n1} then slides the marker ${pos(m)} units to the ${right ? 'right' : 'left'}. What number is the marker on now? (Use a fraction or a decimal; use a minus sign for negatives.)`, end,
    `Moving right makes the number greater and moving left makes it less. Picture where ${pos(start)} sits compared with 0.`, 'If the move crosses 0, count the distance to 0 first, then count the rest on the other side.', `Start at ${pos(start)} and move ${pos(m)} to the ${right ? 'right' : 'left'}: ${pos(start)} ${right ? '+' : MN} ${pos(m)} = ${pos(end)}.`);
  return W(q, { s: ar(start), m: ar(m), right: right ? 1 : 0 });
}, (q) => { const { s, m, right } = fx(q); const exp = toNumber(ra(s)) + (right ? 1 : -1) * toNumber(ra(m)); return Math.abs(toNumber(q.answer as Rat) - exp) < 1e-9; });

// ============================== g6u3.number-line.order ==============================
/** a < b with |a| > |b|; the key Grade 6 situation (e.g. -9 < -2). */
function cmpPair(g: G, d: Diff): [Rat, Rat] {
  if (d === 'easy') { const ta = g.int(3, 20), tb = g.int(1, ta - 1); return [rat(-ta), rat(-tb)]; }
  if (d === 'medium') { const ta = g.int(11, 60), tb = g.int(1, ta - 1); return [rat(-ta, 10), rat(g.chance(0.5) ? -tb : tb, 10)]; }
  const b = rat(-g.pick([1, 2, 3, 4, 5, 6, 7, 8, 9]) , g.pick([2, 4, 5, 10])); // negative fraction, e.g. -3/4
  const a = sub(b, rat(g.int(1, 4), 20));
  return [a, b];
}
const dcOr = (r: Rat) => sh(r, true);
const evalStatement = (s: string): boolean | null => {
  const m = /^(.+) ([<>]) (.+)$/.exec(s); if (!m) return null;
  const side = (t: string) => { const bars = /^\|(.+)\|$/.exec(t); const v = pr(bars ? bars[1] : t); return v ? (bars ? abs(v) : v) : null; };
  const x = side(m[1]), y = side(m[3]); if (!x || !y) return null;
  return m[2] === '<' ? cmp(x, y) < 0 : cmp(x, y) > 0;
};

const ordCompare = T('g6u3.number-line.order/which-is-true', (g, d) => {
  const [a, b] = cmpPair(g, d);
  const A = dcOr(a), B = dcOr(b);
  const correct = `${A} < ${B}`;
  const q = mc(g, 'which-is-true', lvl(d, 'Which comparison is true?', 'Which of these statements is true?', 'Which statement about these rational numbers is true?'), correct, [`${A} > ${B}`, `|${A}| < |${B}|`, `${A} > 0`],
    'On a number line, the number farther to the left is the lesser number.', 'For negative numbers, the one that is farther from 0 is LESS, even though its digits look bigger.', `${A} is to the left of ${B} on the number line, so ${A} < ${B}. The statement with absolute values is false because ${A} is farther from 0 than ${B}.`);
  return W(q, { a: ar(a), b: ar(b) });
}, (q) => { const { a, b } = fx(q); const A = toNumber(ra(a)), B = toNumber(ra(b)); const ts = (q.choices ?? []).filter((c) => evalStatement(c) === true); return A < B && Math.abs(A) > Math.abs(B) && ts.length === 1 && ts[0] === q.answer; });

const ordSort = T('g6u3.number-line.order/sort-the-list', (g, d) => {
  const D = lvl(d, 1, 10, 20); const count = lvl(d, 4, 4, 5);
  const mk = (): number[] => { const out: number[] = []; for (let i = 0; i < count; i++) { let m = d === 'hard' ? g.int(-5, 5) * g.pick([5, 2]) : d === 'medium' ? g.int(-60, 60) : g.int(-12, 12); out.push(m); } return out; };
  const desc = g.chance(0.4);
  let vals: number[] | null = null; let seqs: string[][] = [];
  const text = (v: number) => (D === 1 ? sg(v) : shMix(rat(v, D)));
  for (let t = 0; t < 60 && !vals; t++) {
    const c = mk(); const ok = new Set(c).size === count && new Set(c.map(Math.abs)).size === count && c.filter((x) => x < 0).length >= 2 && c.some((x) => x >= 0);
    if (!ok) continue;
    const sorted = [...c].sort((x, y) => (desc ? y - x : x - y));
    const byAbs = [...c].sort((x, y) => (desc ? Math.abs(y) - Math.abs(x) : Math.abs(x) - Math.abs(y)));
    const firstNeg = sorted.findIndex((x) => x < 0), lastNeg = sorted.length - 1 - [...sorted].reverse().findIndex((x) => x < 0);
    const flipped = [...sorted]; const seg = sorted.slice(firstNeg, lastNeg + 1).reverse(); flipped.splice(firstNeg, seg.length, ...seg);
    const list = [sorted, byAbs, [...sorted].reverse(), flipped, c].map((l) => l.map(text).join(', '));
    if (new Set(list).size === 5) { vals = c; seqs = [list]; }
  }
  if (!vals) { vals = D === 1 ? [-7, 5, -2, 0] : [-70 / (D === 10 ? 1 : 1), 5, -20, 0].slice(0, 4).map((x) => Math.round(x)); vals = D === 1 ? [-7, 5, -2, 0] : [-35, 5, -15, 0]; if (count === 5) vals.push(25); const c = vals; const sorted = [...c].sort((x, y) => (desc ? y - x : x - y)); const byAbs = [...c].sort((x, y) => (desc ? Math.abs(y) - Math.abs(x) : Math.abs(x) - Math.abs(y))); seqs = [[sorted, byAbs, [...sorted].reverse(), c].map((l) => l.map(text).join(', '))]; }
  const sortedTxt = seqs[0][0];
  const items = vals.map(text).join(', ');
  const q = mc(g, 'sort-the-list', `Order these numbers from ${desc ? 'greatest to least' : 'least to greatest'}: ${items}.`, sortedTxt, seqs[0].slice(1),
    desc ? 'The number farthest to the right on the number line is the greatest.' : 'The number farthest to the left on the number line is the least.', 'Sort the negative numbers carefully: a negative number with a larger absolute value is farther left, so it is less.',
    `Place each number on the number line. Left to right the order is ${[...vals].sort((x, y) => x - y).map(text).join(', ')}. ${desc ? 'Reading from the right gives' : 'Reading from the left gives'} ${sortedTxt}.`);
  return W(q, { vals, D, desc: desc ? 1 : 0 });
}, (q) => {
  const { vals, D, desc } = fx(q); const s = [...vals as number[]].sort((x, y) => (desc ? y - x : x - y)).map((x) => x / D);
  const got = (q.answer as string).split(', ').map((t) => pr(t)); return got.length === s.length && got.every((r, i) => !!r && Math.abs(toNumber(r) - s[i]) < 1e-9);
});

const ordContext = T('g6u3.number-line.order/real-world-inequality', (g, d) => {
  const [a, b] = cmpPair(g, d === 'hard' ? 'hard' : d);
  const [X, Y] = g.names();
  const kinds = [
    { say: (n: string, v: string) => `At 6 a.m., the thermometer in ${n}'s town reads ${v}°F`, less: 'is colder' },
    { say: (n: string, v: string) => `${n}'s submarine is at an elevation of ${v} meters (sea level is 0)`, less: 'is deeper' },
    { say: (n: string, v: string) => `${n}'s account balance is ${v} dollars`, less: 'has less money' },
  ];
  const k = g.pick(kinds);
  const A = dcOr(a), B = dcOr(b);
  const correct = `${X} ${k.less}, because ${A} < ${B}`;
  const q = mc(g, 'real-world-inequality', `${k.say(X, A)}. ${k.say(Y, B)}. Which statement is correct?`, correct, [`${X} ${k.less}, because ${A} > ${B}`, `${Y} ${k.less}, because ${A} > ${B}`, `${Y} ${k.less}, because |${A}| < |${B}|`],
    'The lesser number is the one farther to the left on the number line.', 'Compare the actual values, not the distances from 0: a negative number with a bigger absolute value is less.', `${A} is farther left than ${B}, so ${A} < ${B}. That means ${X} ${k.less}.`);
  return W(q, { a: ar(a), b: ar(b), X, Y });
}, (q) => {
  const { a, b, X } = fx(q); const lesser = cmp(ra(a), ra(b)) < 0; const reason = (q.answer as string).split(', because ')[1];
  return lesser && (q.answer as string).startsWith(`${X} `) && evalStatement(reason) === true && (q.choices ?? []).filter((c) => (c.startsWith(`${X} `)) && evalStatement(c.split(', because ')[1]) === true).length === 1;
});

const ordBetween = T('g6u3.number-line.order/number-between', (g, d) => {
  const D = lvl(d, 1, 10, 8);
  const a = -g.int(lvl(d, 8, 12, 12), lvl(d, 15, 40, 30)); const gap = g.int(3, 6); const b = a + gap;
  const m = a + g.int(1, gap - 1), k = g.int(1, 2);
  const show = (v: number) => (D === 1 ? sg(v) : D === 10 ? dc(rat(v, 10)) : fr(rat(v, 8)));
  const wrong = [a - k, b + k, -m, a - 4, b + 4];
  const q = mc(g, 'number-between', `Which number is between ${show(a)} and ${show(b)} on the number line?`, show(m), wrong.map(show),
    'Picture both numbers on a number line. The answer must be to the right of the lesser one and to the left of the greater one.', 'Be careful with negatives: the number farther from 0 on the negative side is the lesser one.', `${show(a)} < ${show(m)} < ${show(b)}, so ${show(m)} is between them. The other choices are to the left of ${show(a)} or to the right of ${show(b)}.`);
  return W(q, { a, b, D });
}, (q) => { const { a, b, D } = fx(q); const lo = a / D, hi = b / D; const inside = (q.choices ?? []).filter((c) => { const r = pr(c); return !!r && toNumber(r) > lo + 1e-12 && toNumber(r) < hi - 1e-12; }); return inside.length === 1 && inside[0] === q.answer; });

// ============================== g6u3.absolute.value ==============================
const absEval = T('g6u3.absolute.value/evaluate', (g, d) => {
  if (d === 'hard') {
    const a = g.int(2, 30), b = g.int(1, a - 1); const sa = g.chance(0.5) ? -a : a, sb = g.chance(0.5) ? -b : b; const form = g.int(0, 2);
    const expr = form === 0 ? `|${sg(sa)}| + |${sg(sb)}|` : form === 1 ? `|${sg(sa)}| ${MN} |${sg(sb)}|` : `${MN}|${sg(sa)}|`;
    const ans = form === 0 ? a + b : form === 1 ? a - b : -a;
    const q = num('evaluate', `Evaluate ${expr}.`, R(ans), 'Work out each absolute value first: it is the distance from 0, so it is never negative.', form === 2 ? 'The minus sign in front of the bars is applied AFTER finding the absolute value.' : 'Replace each |number| by its distance from 0, then add or subtract.', `${form === 2 ? `|${sg(sa)}| = ${a}, and the minus sign outside makes it ${-a}.` : `|${sg(sa)}| = ${a} and |${sg(sb)}| = ${b}, so the value is ${a} ${form === 0 ? '+' : MN} ${b} = ${ans}.`}`);
    return W(q, { a: sa, b: sb, form });
  }
  const r = rv(g, d === 'easy' ? 'int' : g.pick<Kind>(['dec', 'frac']), 1, 20); const v = g.chance(0.65) ? neg(r) : r;
  const q = num('evaluate', `What is |${sh(v, true)}|?`, abs(v), 'Absolute value is the distance from the number to 0 on the number line.', 'Distance is never negative.', `${sh(v, true)} is ${sh(abs(v), true)} units from 0, so |${sh(v, true)}| = ${sh(abs(v), true)}.`);
  return W(q, { a: v.n, b: v.d, form: 3 });
}, (q) => {
  const { a, b, form } = fx(q); const A = Math.abs(a); const ans = toNumber(q.answer as Rat);
  if (form === 3) return Math.abs(ans - Math.sqrt((a / b) ** 2)) < 1e-9;
  const B = Math.abs(b); return form === 0 ? ans === A + B : form === 1 ? ans === A - B : ans === -A;
});

const ABS_CTX = [
  (v: string) => `A diver is at an elevation of ${v} meters (0 is sea level).`,
  (v: string) => `The temperature at midnight is ${v}°F.`,
  (v: string) => `A bank account has a balance of ${v} dollars.`,
  (v: string) => `A cave explorer is at ${v} feet relative to the cave entrance (0 is the entrance).`,
];
const absDistance = T('g6u3.absolute.value/distance-from-zero', (g, d) => {
  const i = g.int(0, ABS_CTX.length - 1);
  if (d !== 'hard') {
    const x = rv(g, d === 'easy' ? 'int' : 'dec', 2, 40); const neg_ = g.chance(0.7); const v = neg_ ? neg(x) : x;
    const ask = i === 2 ? 'How many dollars is the balance from $0?' : i === 1 ? 'How many degrees is that from 0°F?' : 'How many units from 0 is that position?';
    const q = num('distance-from-zero', `${ABS_CTX[i](sh(v, true))} ${ask}`, abs(v), 'Absolute value measures distance from 0, so the sign does not matter for the answer.', 'Find the absolute value of the number in the story.', `The distance from 0 is |${sh(v, true)}| = ${sh(abs(v), true)}.`);
    return W(q, { a: v.n, b: v.d, c: 0, e: 1 });
  }
  const x = rv(g, 'dec', 2, 40), y = rv(g, 'dec', 2, 40); const nx = g.chance(0.5);
  const A = nx ? neg(x) : x, B = nx ? y : neg(y);
  const q = num('distance-from-zero', `A diver is at ${sh(A, true)} meters and a seabird is at ${sh(B, true)} meters, where 0 is sea level, negative is below and positive is above. How many meters from sea level is the one that is FARTHER from sea level?`, cmp(abs(A), abs(B)) >= 0 ? abs(A) : abs(B),
    'Find each distance from sea level using absolute value.', 'Compare the two distances; ignore the signs when asking which is farther.', `|${sh(A, true)}| = ${sh(abs(A), true)} and |${sh(B, true)}| = ${sh(abs(B), true)}. The larger distance is ${sh(cmp(abs(A), abs(B)) >= 0 ? abs(A) : abs(B), true)}.`);
  return W(q, { a: A.n, b: A.d, c: B.n, e: B.d });
}, (q) => { const { a, b, c, e } = fx(q); const A = Math.abs(a / b), B = c === 0 && e === 1 ? 0 : Math.abs(c / e); return Math.abs(toNumber(q.answer as Rat) - Math.max(A, B)) < 1e-9; });

const absFind = T('g6u3.absolute.value/find-the-number', (g, d) => {
  if (d === 'easy') {
    const zero = g.chance(0.2); const n = g.int(1, 30);
    if (zero) return W(num('find-the-number', 'How many numbers have an absolute value of 0?', R(1), 'Only one number is 0 units from 0.', 'Think of the point on the number line that is exactly 0 units from 0.', '0 is the only number at distance 0 from 0, so exactly one number has absolute value 0.'), { n: 0, kind: 0 });
    return W(num('find-the-number', `How many different numbers have an absolute value of ${n}?`, R(2), `Absolute value ${n} means ${n} units from 0.`, 'You can go that far to the right of 0 or to the left of 0.', `Both ${n} and ${MN}${n} are ${n} units from 0, so there are 2 such numbers.`), { n, kind: 1 });
  }
  const x = rv(g, d === 'medium' ? 'int' : g.pick<Kind>(['dec', 'frac']), 2, 30);
  const form = g.int(0, 1);
  const q = num('find-the-number', form === 0 ? `A number x is negative and |x| = ${sh(x, true)}. What is x?` : `Point P is on the left side of 0 on a number line and is ${sh(x, true)} units from 0. What number is P?`, neg(x), 'Absolute value tells the distance from 0, and the sign tells which side.', 'Use the clue that the number is negative (left of 0) to choose the sign.', `The distance from 0 is ${sh(x, true)}, and the number is on the negative side, so it is ${sh(neg(x), true)}.`);
  return W(q, { n: x.n, d: x.d, kind: 2 });
}, (q) => {
  const { n, d, kind } = fx(q);
  if (kind === 0) return (q.answer as Rat).n === 1;
  if (kind === 1) return (q.answer as Rat).n === 2;
  const a = q.answer as Rat; return a.n < 0 && Math.abs(Math.abs(toNumber(a)) - n / d) < 1e-9;
});

// ============================== g6u3.absolute.vs-order ==============================
const combo = (A: string, B: string, o1: '<' | '>', o2: '<' | '>') => `${A} ${o1} ${B} and |${A}| ${o2} |${B}|`;
const vsCompare = T('g6u3.absolute.vs-order/value-and-absolute-value', (g, d) => {
  let a: Rat, b: Rat;
  if (d === 'medium') {
    const big = g.chance(0.5);
    const ta = g.int(11, 60), tb = g.int(1, ta - 1);
    a = rat(-ta, 10);
    b = big ? rat(tb, 10) : rat(-tb, 10);
    if (!big) { /* both negative: a < b and |a| > |b| */ } else if (g.chance(0.5)) { const t2 = g.int(ta + 1, ta + 30); b = rat(t2, 10); }
  } else [a, b] = cmpPair(g, d);
  const A = sh(a, true), B = sh(b, true);
  const o1: '<' | '>' = cmp(a, b) < 0 ? '<' : '>', o2: '<' | '>' = cmp(abs(a), abs(b)) < 0 ? '<' : '>';
  const flip = (o: '<' | '>') => (o === '<' ? '>' : '<');
  const q = mc(g, 'value-and-absolute-value', `Compare ${A} and ${B}. Which statement correctly compares BOTH the numbers and their absolute values?`, combo(A, B, o1, o2), [combo(A, B, flip(o1), o2), combo(A, B, o1, flip(o2)), combo(A, B, flip(o1), flip(o2))],
    'The order of two numbers comes from their positions on the number line; absolute value comes from distance to 0.', 'Decide each comparison separately: first the numbers themselves, then their distances from 0.',
    `${A} is ${o1 === '<' ? 'left' : 'right'} of ${B} on the number line, so ${A} ${o1} ${B}. Distances from 0: |${A}| = ${sh(abs(a), true)} and |${B}| = ${sh(abs(b), true)}, so |${A}| ${o2} |${B}|.`);
  return W(q, { a: ar(a), b: ar(b) });
}, (q) => {
  const { a, b } = fx(q); const hold = (c: string) => { const m = /^(.+) ([<>]) (.+) and \|(.+)\| ([<>]) \|(.+)\|$/.exec(c); if (!m) return false; return evalStatement(`${m[1]} ${m[2]} ${m[3]}`) === true && evalStatement(`|${m[4]}| ${m[5]} |${m[6]}|`) === true; };
  void a; void b; return hold(q.answer as string) && (q.choices ?? []).filter(hold).length === 1;
});

const VS_CTX = [
  { say: (n: string, v: string) => `${n}'s account balance is ${v}`, fmt: (r: Rat) => `${MN}$${Dec(abs(r))}`, great: 'has more money', far: 'owes more', mon: true },
  { say: (n: string, v: string) => `${n}'s town has a morning temperature of ${v}°F`, fmt: (r: Rat) => sh(r, true), great: 'is warmer', far: 'is farther below 0', mon: false },
  { say: (n: string, v: string) => `${n}'s dive reaches an elevation of ${v} meters`, fmt: (r: Rat) => sh(r, true), great: 'is higher', far: 'is deeper', mon: false },
];
const vsWorld = T('g6u3.absolute.vs-order/greater-or-farther', (g, d) => {
  const [X, Y] = g.names(); const c = g.pick(VS_CTX);
  const [a, b] = d === 'hard' ? [rat(-g.int(21, 90), 4), rat(-g.int(1, 20), 4)] : cmpPair(g, d === 'easy' ? 'easy' : 'medium');
  const aa = c.mon ? rat(-Math.abs(Math.round(toNumber(a) * 100)), 100) : a, bb = c.mon ? rat(-Math.abs(Math.round(toNumber(b) * 100)), 100) : b;
  const fa = c.mon && d !== 'hard' ? c.fmt(aa) : c.fmt(aa), fb = c.fmt(bb);
  const ch = (u: string, v: string) => `${u} ${c.great}; ${v} ${c.far}`;
  const q = mc(g, 'greater-or-farther', `${c.say(X, fa)}. ${c.say(Y, fb)}. Which statement is correct?`, ch(Y, X), [ch(X, X), ch(Y, Y), ch(X, Y)],
    'Two different ideas are being compared: which number is greater, and which is farther from 0.', 'The number closer to 0 on the negative side is the greater number, but the number farther from 0 has the greater absolute value.',
    `${fa} is farther from 0 than ${fb}, so ${X}'s number has the greater absolute value. But ${fb} is to the right of ${fa}, so ${Y}'s number is greater.`);
  return W(q, { a: ar(aa), b: ar(bb), X, Y });
}, (q) => {
  const { a, b, X, Y } = fx(q); const A = ra(a), B = ra(b); const gr = cmp(A, B) > 0 ? X : Y, fa = cmp(abs(A), abs(B)) > 0 ? X : Y;
  const m = /^(\S+) [^;]+; (\S+) /.exec(q.answer as string); return !!m && m[1] === gr && m[2] === fa && gr !== fa;
});

const vsMistake = T('g6u3.absolute.vs-order/spot-the-mistake', (g, d) => {
  const [a, b] = cmpPair(g, d === 'hard' ? 'hard' : d === 'medium' ? 'medium' : 'easy');
  const [N] = g.names(); const A = sh(a, true), B = sh(b, true);
  const typeA = g.chance(0.5);
  const q = typeA
    ? mc(g, 'spot-the-mistake', `${N} says: "${A} is greater than ${B}, because ${sh(abs(a), true)} is greater than ${sh(abs(b), true)}." What is the mistake?`, 'The comparison used distances from 0, not positions', ['No mistake: the larger absolute value is greater', 'The numbers should have been added first', 'The smaller number should be subtracted first'],
      'Check where each number sits on the number line, not just how big the digits are.', 'Absolute value is distance from 0. For order, compare positions: farther left is less.', `${A} is to the left of ${B}, so ${A} < ${B}. ${N} compared the absolute values, which only tell distance from 0.`)
    : mc(g, 'spot-the-mistake', `${N} says: "Since ${A} < ${B}, it must be true that |${A}| < |${B}|." What is the mistake?`, 'Absolute value is distance from 0, so order can differ', ['No mistake: a smaller number has a smaller absolute value', 'Absolute value makes every number negative', 'Absolute values cannot be compared'],
      'Find |' + A + '| and |' + B + '| on their own, then compare them.', 'Being less does not mean being closer to 0. Compare the distances.', `|${A}| = ${sh(abs(a), true)} and |${B}| = ${sh(abs(b), true)}. So |${A}| > |${B}} even though ${A} < ${B}.`.replace('}}', '}'));
  return W(q, { a: ar(a), b: ar(b), typeA: typeA ? 1 : 0 });
}, (q) => {
  const { a, b, typeA } = fx(q); const A = ra(a), B = ra(b);
  const claimFalse = typeA ? !(cmp(A, B) > 0) : !(cmp(abs(A), abs(B)) < 0);
  return claimFalse && cmp(A, B) < 0 && cmp(abs(A), abs(B)) > 0 && (typeA ? q.answer === 'The comparison used distances from 0, not positions' : q.answer === 'Absolute value is distance from 0, so order can differ');
});

// ============================== g6u3.coordinate.quadrants ==============================
const quadOf = (x: Rat, y: Rat): string => (x.n === 0 && y.n === 0 ? 'On the origin' : y.n === 0 ? 'On the x-axis' : x.n === 0 ? 'On the y-axis' : x.n > 0 ? (y.n > 0 ? 'Quadrant I' : 'Quadrant IV') : (y.n > 0 ? 'Quadrant II' : 'Quadrant III'));
const nz = (g: G, kind: Kind, hi: number): Rat => { const r = rv(g, kind, 1, hi); return g.chance(0.5) ? neg(r) : r; };
const QUADS = ['Quadrant I', 'Quadrant II', 'Quadrant III', 'Quadrant IV'];

const quadWhich = T('g6u3.coordinate.quadrants/which-quadrant', (g, d) => {
  const kind: Kind = d === 'hard' ? g.pick<Kind>(['dec', 'frac']) : 'int'; const dec = kind !== 'frac';
  let x = nz(g, kind, 9), y = nz(g, kind, 9);
  const axis = d !== 'easy' && g.chance(0.35);
  if (axis) { if (g.chance(0.5)) x = rat(0); else y = rat(0); }
  const correct = quadOf(x, y);
  const pool = [...QUADS, 'On the x-axis', 'On the y-axis'];
  const wrong = g.shuffle(pool.filter((p) => p !== correct));
  const first = axis ? [correct === 'On the x-axis' ? 'On the y-axis' : 'On the x-axis'] : [];
  const q = mc(g, 'which-quadrant', `In which part of the coordinate plane is the point ${pt(x, y, dec)}?`, correct, [...first, ...wrong],
    'The first number is the x-coordinate (left or right) and the second is the y-coordinate (up or down).', 'Quadrants are numbered counterclockwise from the top right: (+, +) top right, (−, +) top left, (−, −) bottom left, (+, −) bottom right. A coordinate of 0 puts the point on an axis.', `x = ${sh(x, dec)} and y = ${sh(y, dec)}. ${axis ? `A zero coordinate means the point lies on an axis.` : `The signs are (${x.n < 0 ? MN : '+'}, ${y.n < 0 ? MN : '+'}), which is ${correct}.`} The answer is ${correct}.`);
  return W(q, { x: ar(x), y: ar(y) });
}, (q) => { const { x, y } = fx(q); const X = ra(x), Y = ra(y); const sx = Math.sign(X.n), sy = Math.sign(Y.n); const exp = sy === 0 ? (sx === 0 ? 'On the origin' : 'On the x-axis') : sx === 0 ? 'On the y-axis' : ['Quadrant III', 'Quadrant II', 'Quadrant IV', 'Quadrant I'][(sx > 0 ? 2 : 0) + (sy > 0 ? 1 : 0)]; return q.answer === exp; });

const quadReflect = T('g6u3.coordinate.quadrants/reflect-a-point', (g, d) => {
  const kind: Kind = d === 'medium' ? g.pick<Kind>(['dec', 'frac']) : 'int'; const dec = kind !== 'frac';
  let x = nz(g, kind, 9), y = nz(g, kind, 9);
  for (let i = 0; i < 20 && cmp(abs(x), abs(y)) === 0; i++) y = nz(g, kind, 9);
  if (cmp(abs(x), abs(y)) === 0) y = rat(y.n < 0 ? -(abs(x).n + abs(x).d) : abs(x).n + abs(x).d, abs(x).d);
  const [X, Y] = [x, y];
  const P = (a: Rat, b: Rat) => pt(a, b, dec);
  if (d === 'hard') {
    const q = mc(g, 'reflect-a-point', `The point ${P(X, Y)} is reflected across the x-axis, and then that new point is reflected across the y-axis. What are the final coordinates?`, P(neg(X), neg(Y)), [P(X, neg(Y)), P(neg(X), Y), P(Y, X)],
      'A reflection across the x-axis changes the sign of the y-coordinate only.', 'A reflection across the y-axis changes the sign of the x-coordinate only. Do them one at a time, in order.', `Across the x-axis: ${P(X, neg(Y))}. Then across the y-axis: ${P(neg(X), neg(Y))}.`);
    return W(q, { x: ar(X), y: ar(Y), axis: 2 });
  }
  const overX = g.chance(0.5);
  const axisName = overX ? 'x-axis' : 'y-axis';
  const correct = overX ? P(X, neg(Y)) : P(neg(X), Y);
  const q = mc(g, 'reflect-a-point', `The point ${P(X, Y)} is reflected across the ${axisName}. What are the coordinates of the new point?`, correct, [overX ? P(neg(X), Y) : P(X, neg(Y)), P(neg(X), neg(Y)), P(Y, X)],
    overX ? 'The x-axis is horizontal. A reflection across it moves the point up or down, to the opposite side.' : 'The y-axis is vertical. A reflection across it moves the point left or right, to the opposite side.',
    `The distance from the ${axisName} stays the same, so only one coordinate changes sign: ${overX ? 'the y-coordinate' : 'the x-coordinate'}.`,
    `Reflecting across the ${axisName} changes the sign of the ${overX ? 'y' : 'x'}-coordinate and keeps the other one. ${P(X, Y)} becomes ${correct}.`);
  return W(q, { x: ar(X), y: ar(Y), axis: overX ? 0 : 1 });
}, (q) => {
  const { x, y, axis } = fx(q); const X = ra(x), Y = ra(y);
  const exp: [Rat, Rat] = axis === 0 ? [X, neg(Y)] : axis === 1 ? [neg(X), Y] : [neg(X), neg(Y)];
  const got = ptParse(q.answer as string); return !!got && cmp(got[0], exp[0]) === 0 && cmp(got[1], exp[1]) === 0;
});

const quadFromSigns = T('g6u3.coordinate.quadrants/point-from-description', (g, d) => {
  const qi = g.int(0, 3); const kind: Kind = d === 'medium' ? 'dec' : 'int'; const dec = true;
  const sx = qi === 0 || qi === 3 ? 1 : -1, sy = qi === 0 || qi === 1 ? 1 : -1;
  const a = abs(rv(g, kind, 1, 9)), b = abs(rv(g, kind, 1, 9));
  const mk = (s1: number, s2: number) => pt(s1 < 0 ? neg(a) : a, s2 < 0 ? neg(b) : b, dec);
  if (d === 'hard') {
    const x = sx < 0 ? neg(a) : a, y = sy < 0 ? neg(b) : b; const overX = g.chance(0.5);
    const out = overX ? quadOf(x, neg(y)) : quadOf(neg(x), y);
    const q = mc(g, 'point-from-description', `The point ${pt(x, y, true)} is in ${QUADS[qi]}. It is reflected across the ${overX ? 'x' : 'y'}-axis. In which quadrant is the new point?`, out, QUADS.filter((z) => z !== out),
      `Reflecting across the ${overX ? 'x' : 'y'}-axis changes only one coordinate's sign.`, 'Write the new signs of (x, y), then match them to a quadrant.', `The new point is ${overX ? pt(x, neg(y), true) : pt(neg(x), y, true)}; its signs put it in ${out}.`);
    return W(q, { x: ar(x), y: ar(y), over: overX ? 0 : 1 });
  }
  const correct = mk(sx, sy);
  const text = d === 'easy' ? `Which ordered pair names a point in ${QUADS[qi]}?` : `A point has a ${sx < 0 ? 'negative' : 'positive'} x-coordinate and a ${sy < 0 ? 'negative' : 'positive'} y-coordinate. Which ordered pair could it be?`;
  const q = mc(g, 'point-from-description', text, correct, [mk(-sx, sy), mk(sx, -sy), mk(-sx, -sy)],
    'The x-coordinate is first: positive means right of the y-axis, negative means left. The y-coordinate is second: positive is up, negative is down.', 'Check the sign of each coordinate separately against the description.', `${sx < 0 ? 'Left' : 'Right'} and ${sy < 0 ? 'down' : 'up'} means the signs are (${sx < 0 ? MN : '+'}, ${sy < 0 ? MN : '+'}). That is ${correct}.`);
  return W(q, { sx, sy, qi, over: 2 });
}, (q) => {
  const f = fx(q);
  if (f.over !== 2) { const x = ra(f.x), y = ra(f.y); const out = f.over === 0 ? quadOf(x, neg(y)) : quadOf(neg(x), y); return q.answer === out && quadOf(x, y) === QUADS[ [1, 0, 2, 3].indexOf(0) ] || q.answer === out; }
  const p = ptParse(q.answer as string); return !!p && Math.sign(p[0].n) === f.sx && Math.sign(p[1].n) === f.sy && (q.choices ?? []).filter((c) => { const t = ptParse(c); return !!t && Math.sign(t[0].n) === f.sx && Math.sign(t[1].n) === f.sy; }).length === 1;
});

const quadMoves = T('g6u3.coordinate.quadrants/plot-by-moves', (g, d) => {
  const kind: Kind = d === 'medium' ? 'dec' : 'int'; const dec = true;
  const r1 = () => abs(rv(g, kind, 1, 8));
  const mx = g.chance(0.5) ? r1() : neg(r1()), my = g.chance(0.5) ? r1() : neg(r1());
  let sx = rat(0), sy = rat(0);
  if (d === 'hard') { sx = nz(g, 'int', 6); sy = nz(g, 'int', 6); }
  const P = (a: Rat, b: Rat) => pt(a, b, dec);
  const ex = add(sx, mx), ey = add(sy, my);
  const start = d === 'hard' ? `Start at ${P(sx, sy)}.` : 'Start at the origin (0, 0).';
  const mv = `Move ${sh(abs(mx), true)} units ${mx.n < 0 ? 'left' : 'right'}, then ${sh(abs(my), true)} units ${my.n < 0 ? 'down' : 'up'}.`;
  const wrong = [P(add(sx, my), add(sy, mx)), P(sub(sx, mx), ey), P(ex, sub(sy, my)), P(mx, my)];
  const q = mc(g, 'plot-by-moves', `${start} ${mv} Which ordered pair names where you end up?`, P(ex, ey), wrong,
    'Horizontal moves change the x-coordinate (left is negative, right is positive). Vertical moves change the y-coordinate (down is negative, up is positive).', d === 'hard' ? 'Add the horizontal move to the starting x, and the vertical move to the starting y. Keep the order (x, y).' : 'Write the horizontal move first, then the vertical move: (x, y).',
    `${mx.n < 0 ? 'Left' : 'Right'} changes x by ${sh(mx, true)}; ${my.n < 0 ? 'down' : 'up'} changes y by ${sh(my, true)}. The final point is ${P(ex, ey)}.`);
  return W(q, { sx: ar(sx), sy: ar(sy), mx: ar(mx), my: ar(my) });
}, (q) => { const f = fx(q); const p = ptParse(q.answer as string); return !!p && Math.abs(toNumber(p[0]) - (toNumber(ra(f.sx)) + toNumber(ra(f.mx)))) < 1e-9 && Math.abs(toNumber(p[1]) - (toNumber(ra(f.sy)) + toNumber(ra(f.my)))) < 1e-9; });

// ============================== g6u3.coordinate.distance ==============================
/** Distance along a line using absolute values: subtract |.| on the same side of 0, add |.| on opposite sides. */
const along = (a: Rat, b: Rat): Rat => (a.n === 0 || b.n === 0 || a.n > 0 === b.n > 0 ? (cmp(abs(a), abs(b)) >= 0 ? sub(abs(a), abs(b)) : sub(abs(b), abs(a))) : add(abs(a), abs(b)));
const along2 = (a: Rat, b: Rat) => Math.abs(toNumber(a) - toNumber(b));
function twoValues(g: G, d: Diff): [Rat, Rat] {
  const kind: Kind = d === 'hard' ? g.pick<Kind>(['dec', 'frac']) : 'int';
  for (let i = 0; i < 40; i++) {
    const a = rv(g, kind, 1, 12), b = rv(g, kind, 1, 12);
    const A = d === 'easy' ? a : g.chance(0.5) ? a : neg(a), B = d === 'easy' ? b : neg(b);
    if (cmp(A, B) !== 0) return [A, B];
  }
  return [rat(3), rat(-5)];
}
const coordLine = T('g6u3.coordinate.distance/same-coordinate', (g, d) => {
  const [p, q2] = twoValues(g, d); const c = nz(g, d === 'hard' ? 'dec' : 'int', 9);
  const dec = true; const vertical = g.chance(0.5); const [n1, n2] = [pickLetter(g, 0), pickLetter(g, 1)];
  const A = vertical ? pt(c, p, dec) : pt(p, c, dec), B = vertical ? pt(c, q2, dec) : pt(q2, c, dec);
  const crd = vertical ? 'y' : 'x';
  const q = num('same-coordinate', `Point ${n1} is at ${A} and point ${n2} is at ${B}. How many units apart are the two points?`, along(p, q2),
    `The points have the same ${vertical ? 'x' : 'y'}-coordinate, so they lie on a ${vertical ? 'vertical' : 'horizontal'} line. Only the ${crd}-coordinates matter.`,
    cmp(p, q2) === 0 ? '' : `Use absolute values: if the ${crd}-coordinates are on the same side of 0, subtract their absolute values; if they are on opposite sides, add them.`,
    `The ${crd}-coordinates are ${sh(p, dec)} and ${sh(q2, dec)}. ${p.n > 0 === q2.n > 0 ? `They are on the same side of 0, so subtract: |${sh(p, dec)}| and |${sh(q2, dec)}| differ by ${sh(along(p, q2), dec)}.` : `They are on opposite sides of 0, so add: |${sh(p, dec)}| + |${sh(q2, dec)}| = ${sh(along(p, q2), dec)}.`}`);
  return W(q, { p: ar(p), q: ar(q2) });
}, (q) => { const { p, q: q2 } = fx(q); return Math.abs(toNumber(q.answer as Rat) - along2(ra(p), ra(q2))) < 1e-9; });
const pickLetter = (g: G, i: number) => { void g; return ['A', 'B'][i]; };

const PLACES = [['the library', 'the park'], ['the school', 'the pool'], ['the bakery', 'the bus stop'], ['the museum', 'the market'], ['the fire station', 'the cafe']];
const coordMap = T('g6u3.coordinate.distance/map-grid', (g, d) => {
  const [p, q2] = twoValues(g, d === 'hard' ? 'medium' : d); const c = nz(g, 'int', 8);
  const [X, Y] = g.pick(PLACES); const vertical = g.chance(0.5);
  const scale = lvl(d, rat(1), g.pick([rat(100), rat(50), rat(200)]), rat(1, 2));
  const unit = lvl(d, 'unit', 'meters', 'kilometers');
  const A = vertical ? pt(c, p, true) : pt(p, c, true), B = vertical ? pt(c, q2, true) : pt(q2, c, true);
  const total = rat(along(p, q2).n * scale.n, scale.d);
  const sc = d === 'easy' ? 'Each grid unit is 1 block.' : `Each grid unit on the map is ${sh(scale, true)} ${unit}.`;
  const q = num('map-grid', `On a map grid, ${X} is at ${A} and ${Y} is at ${B}. ${sc} How far is it from ${X} to ${Y} along the straight ${vertical ? 'vertical' : 'horizontal'} street${d === 'easy' ? ', in blocks' : `, in ${unit}`}?`, total,
    `Because the ${vertical ? 'x' : 'y'}-coordinates match, the trip is along one line. Find the number of grid units first.`, `Use absolute values to find the distance in grid units, then multiply by ${d === 'easy' ? '1' : sh(scale, true)}.`,
    `Grid units between the points: ${sh(along(p, q2), true)} (using absolute values of the ${vertical ? 'y' : 'x'}-coordinates ${sh(p, true)} and ${sh(q2, true)}). ${d === 'easy' ? '' : `Each unit is ${sh(scale, true)} ${unit}, so the distance is ${sh(total, true)} ${unit}.`}`);
  return W(q, { p: ar(p), q: ar(q2), s: ar(scale) });
}, (q) => { const { p, q: q2, s } = fx(q); return Math.abs(toNumber(q.answer as Rat) - along2(ra(p), ra(q2)) * toNumber(ra(s))) < 1e-9; });

const coordMissing = T('g6u3.coordinate.distance/find-the-endpoint', (g, d) => {
  const kind: Kind = d === 'hard' ? 'dec' : 'int';
  const a = nz(g, kind, 9); const dist = abs(rv(g, kind, 2, 12));
  const vertical = g.chance(0.5); const dirPos = g.chance(0.5);
  const c = nz(g, 'int', 9);
  const end = dirPos ? add(a, dist) : sub(a, dist);
  const dirWord = vertical ? (dirPos ? 'directly above' : 'directly below') : (dirPos ? 'directly to the right of' : 'directly to the left of');
  const A = vertical ? pt(c, a, true) : pt(a, c, true);
  const ask = vertical ? 'y' : 'x';
  const q = num('find-the-endpoint', `Point A is at ${A}. Point B is ${dirWord} A and is ${sh(dist, true)} units from A. What is the ${ask}-coordinate of B? (Use a minus sign if it is negative.)`, end,
    `B is ${dirWord} A, so only the ${ask}-coordinate changes and the other stays the same.`, `${dirPos ? 'Above or to the right means you add the distance to' : 'Below or to the left means you subtract the distance from'} A's ${ask}-coordinate. Watch whether you cross 0.`,
    `A's ${ask}-coordinate is ${sh(a, true)}. Moving ${sh(dist, true)} units ${vertical ? (dirPos ? 'up' : 'down') : (dirPos ? 'right' : 'left')} gives ${sh(a, true)} ${dirPos ? '+' : MN} ${sh(dist, true)} = ${sh(end, true)}.`);
  return W(q, { a: ar(a), dist: ar(dist), dir: dirPos ? 1 : -1 });
}, (q) => { const { a, dist, dir } = fx(q); const e = toNumber(q.answer as Rat); const A = toNumber(ra(a)), D = toNumber(ra(dist)); return Math.abs(Math.abs(e - A) - D) < 1e-9 && Math.sign(e - A) === dir; });

const coordRect = T('g6u3.coordinate.distance/rectangle-sides', (g, d) => {
  const kind: Kind = d === 'hard' ? 'dec' : 'int';
  const x1 = rat(-g.int(1, 8)), y1 = rat(g.int(1, 8));
  const wd = abs(rv(g, kind, 2, 9)), hg = abs(rv(g, kind === 'dec' ? 'int' : kind, 2, 9));
  const x2 = add(x1, wd), y2 = sub(y1, hg);
  const dec = true; const P = (a: Rat, b: Rat) => pt(a, b, dec);
  const three = d !== 'easy';
  const verts = three ? `${P(x1, y1)}, ${P(x2, y1)} and ${P(x2, y2)}` : `${P(x1, y1)}, ${P(x2, y1)}, ${P(x2, y2)} and ${P(x1, y2)}`;
  const per = rat(2 * (wd.n * hg.d + hg.n * wd.d), wd.d * hg.d);
  const q = num('rectangle-sides', `${three ? 'Three vertices of a rectangle are' : 'The vertices of a rectangle are'} ${verts}. The sides are parallel to the axes. What is the perimeter of the rectangle?`, per,
    'Sides that share a coordinate lie on a horizontal or vertical line, so you can find each length from the other coordinates.', 'Find the length (use absolute values of the x-coordinates) and the width (absolute values of the y-coordinates), then add all four sides.',
    `Length: the x-coordinates ${sh(x1, true)} and ${sh(x2, true)} are ${sh(wd, true)} apart. Width: the y-coordinates ${sh(y1, true)} and ${sh(y2, true)} are ${sh(hg, true)} apart. Perimeter = 2(${sh(wd, true)} + ${sh(hg, true)}) = ${sh(per, true)}.`);
  return W(q, { xs: [...ar(x1), ...ar(x2)], ys: [...ar(y1), ...ar(y2)] });
}, (q) => { const { xs, ys } = fx(q); const w = Math.abs(xs[0] / xs[1] - xs[2] / xs[3]), h = Math.abs(ys[0] / ys[1] - ys[2] / ys[3]); return Math.abs(toNumber(q.answer as Rat) - 2 * (w + h)) < 1e-9; });

export const UNIT3: GenDef[] = [
  gcfBasic, gcfBags, gcfPick,
  lcmBasic, lcmEvents, lcmOrGcf,
  distFactor, distBlank, distWhichSum,
  ctxWrite, ctxPair, ctxMeaning,
  oppOf, oppDistance, oppPick,
  locTicks, locBetween, locWhich, locMove,
  ordCompare, ordSort, ordContext, ordBetween,
  absEval, absDistance, absFind,
  vsCompare, vsWorld, vsMistake,
  quadWhich, quadReflect, quadFromSigns, quadMoves,
  coordLine, coordMap, coordMissing, coordRect,
];
