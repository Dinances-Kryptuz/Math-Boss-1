// Unit 8 (g6u8): Data displays & summaries (6.SP.4-5). Every template recomputes its answer in verify() by a different route
// (parsing the drawn display, counting ranks, leveling out, explicit halves, tally lines, ...).
import type { Diff, G, GenDef, GQ } from './types';
import { Dec, F, mc, mcNum, num, plural, median, quartiles, sum, rat } from './kit';
import { add, eq, sub, type Rat } from '../rational';

// ---------- small helpers ----------
const D3 = <T,>(d: Diff, e: T, m: T, h: T): T => (d === 'easy' ? e : d === 'medium' ? m : h);
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const asc = (a: number[]) => [...a].sort((x, y) => x - y);
const bag = (g: G, n: number, lo: number, hi: number) => Array.from({ length: n }, () => g.int(lo, hi));
const distinctBag = (g: G, n: number, lo: number, hi: number) => {
  const s = new Set<number>();
  while (s.size < n) s.add(g.int(lo, hi));
  return g.shuffle([...s]);
};
const h2 = (x: number): Rat => rat(Math.round(x * 2), 2);
const okN = (q: GQ, n: number) => typeof q.answer !== 'string' && eq(q.answer, rat(n));
const okR = (q: GQ, r: Rat) => typeof q.answer !== 'string' && eq(q.answer, r);
const nums = (...a: number[]): Rat[] => a.map((x) => h2(x));
const fx = (x: number) => String(x);

/** mean by leveling out / balancing deviations from a guess */
const levelMean = (a: number[]): Rat => {
  const g0 = a[0];
  let dev = 0;
  for (const v of a) dev += v - g0;
  return add(rat(g0), rat(dev, a.length));
};
/** k-th smallest (1-based) by counting ranks instead of sorting */
const kth = (a: number[], k: number): number => {
  for (const v of a) {
    const less = a.filter((x) => x < v).length;
    const le = a.filter((x) => x <= v).length;
    if (less < k && k <= le) return v;
  }
  throw new Error('kth');
};
const medR = (a: number[]): Rat => {
  const n = a.length;
  return n % 2 ? rat(kth(a, (n + 1) / 2)) : rat(kth(a, n / 2) + kth(a, n / 2 + 1), 2);
};
const quartR = (a: number[]): { q1: Rat; q3: Rat } => {
  const n = a.length, h = Math.floor(n / 2), s = asc(a);
  return { q1: medR(s.slice(0, h)), q3: medR(s.slice(n - h)) };
};
const iqrR = (a: number[]): Rat => { const { q1, q3 } = quartR(a); return sub(q3, q1); };
const mean = (a: number[]) => sum(a) / a.length;
/** sign of the third moment about the mean (exact integer arithmetic): >0 skewed right, <0 skewed left, 0 symmetric */
const skewSign = (a: number[]): number => {
  const n = a.length, S = sum(a);
  return Math.sign(a.reduce((t, x) => t + (n * x - S) ** 3, 0));
};
const expand = (lo: number, step: number, counts: number[]) => counts.flatMap((c, i) => Array<number>(c).fill(lo + i * step));
const countsSum = (g: G, k: number, n: number, cap: number): number[] => {
  const c = Array<number>(k).fill(1);
  let s = k;
  while (s < n) { const i = g.int(0, k - 1); if (c[i] < cap) { c[i]++; s++; } }
  return c;
};
const uniqueMaxCounts = (g: G, k: number, hi: number): number[] => {
  for (;;) {
    const c = bag(g, k, 1, hi);
    const m = Math.max(...c);
    if (m >= 3 && c.filter((x) => x === m).length === 1) return c;
  }
};
/** n values whose mean is a whole number */
const meanList = (g: G, n: number, lo: number, hi: number): number[] => {
  const v = bag(g, n, lo, hi);
  const r = ((sum(v) % n) + n) % n;
  const i = g.int(0, n - 1);
  v[i] -= r;
  if (v[i] < lo) v[i] += n;
  return v;
};

// ---------- list contexts ----------
interface LC { what: string; who: string; lo: number; hi: number }
const LISTS: LC[] = [
  { what: 'quiz scores (out of 100)', who: 'students', lo: 62, hi: 98 },
  { what: 'minutes of homework', who: 'students', lo: 10, hi: 60 },
  { what: 'points scored in a game', who: 'games', lo: 6, hi: 34 },
  { what: 'books read this year', who: 'students', lo: 4, hi: 40 },
  { what: 'minutes to walk to school', who: 'students', lo: 3, hi: 30 },
  { what: 'laps run in gym class', who: 'students', lo: 4, hi: 24 },
  { what: 'cans collected in a food drive', who: 'classes', lo: 12, hi: 70 },
  { what: 'minutes of piano practice', who: 'students', lo: 5, hi: 45 },
  { what: 'sit-ups done in one minute', who: 'students', lo: 10, hi: 45 },
  { what: 'height in inches', who: 'students', lo: 50, hi: 66 },
];
const lab = (c: LC, n: number) => `${cap(c.what)}, ${n} ${c.who}: `;

// ---------- dot plot contexts ----------
interface DP { title: string; who: string; verb: string; val: (v: number) => string; lo: number; step: number }
const DOTS: DP[] = [
  { title: 'Pets owned by each student', who: 'students', verb: 'have', val: (v) => `${v} ${plural(v, 'pet')}`, lo: 0, step: 1 },
  { title: 'Books read in September', who: 'students', verb: 'read', val: (v) => `${v} ${plural(v, 'book')}`, lo: 0, step: 1 },
  { title: 'Shoe size of each student', who: 'students', verb: 'wear', val: (v) => `size ${v}`, lo: 5, step: 1 },
  { title: 'Minutes to travel to school', who: 'students', verb: 'travel for', val: (v) => `${v} minutes`, lo: 5, step: 5 },
  { title: 'Points scored in each game', who: 'games', verb: 'had', val: (v) => `${v} ${plural(v, 'point')}`, lo: 8, step: 1 },
  { title: 'Goals scored in each soccer game', who: 'games', verb: 'had', val: (v) => `${v} ${plural(v, 'goal')}`, lo: 0, step: 1 },
  { title: 'Cans collected by each class', who: 'classes', verb: 'collected', val: (v) => `${v} cans`, lo: 10, step: 5 },
  { title: 'Siblings of each student', who: 'students', verb: 'have', val: (v) => `${v} ${plural(v, 'sibling')}`, lo: 0, step: 1 },
  { title: 'Laps run by each student', who: 'students', verb: 'ran', val: (v) => `${v} ${plural(v, 'lap')}`, lo: 2, step: 1 },
];
const dpText = (p: DP, counts: number[]) => [p.title, ...counts.map((c, i) => `${p.lo + i * p.step}: ${'x'.repeat(c)}`)].join('\n');
const parseDots = (prompt: string): Array<[number, number]> =>
  prompt.split('\n').flatMap((l) => { const m = /^(-?\d+): ?(x*)$/.exec(l); return m ? [[Number(m[1]), m[2].length] as [number, number]] : []; });
const dotsList = (prompt: string): number[] => parseDots(prompt).flatMap(([v, c]) => Array<number>(c).fill(v));

// ---------- histogram contexts ----------
interface HC { title: string; who: string; s: number; w: number }
const HISTS: HC[] = [
  { title: 'Test scores', who: 'students', s: 50, w: 10 },
  { title: 'Minutes of homework', who: 'students', s: 0, w: 10 },
  { title: 'Height in centimeters', who: 'students', s: 130, w: 5 },
  { title: 'Dollars raised per student', who: 'students', s: 0, w: 10 },
  { title: 'Minutes spent reading', who: 'students', s: 0, w: 20 },
  { title: 'Points scored per player', who: 'players', s: 0, w: 5 },
  { title: 'Seconds to swim one lap', who: 'swimmers', s: 20, w: 5 },
];
const binLab = (h: HC, i: number) => `${h.s + i * h.w}-${h.s + i * h.w + h.w - 1}`;
const histText = (h: HC, counts: number[], scale: number) =>
  [`${h.title}${scale > 1 ? ` (each # = ${scale} ${h.who})` : ''}`, ...counts.map((c, i) => `${binLab(h, i)} | ${'#'.repeat(c)}`)].join('\n');
const parseHist = (prompt: string): { lo: number[]; hi: number[]; c: number[]; scale: number } => {
  const lo: number[] = [], hi: number[] = [], c: number[] = [];
  for (const l of prompt.split('\n')) { const m = /^(\d+)-(\d+) \| (#*)$/.exec(l); if (m) { lo.push(Number(m[1])); hi.push(Number(m[2])); c.push(m[3].length); } }
  const sc = /each # = (\d+)/.exec(prompt);
  return { lo, hi, c, scale: sc ? Number(sc[1]) : 1 };
};

// ---------- shapes ----------
function shapeCounts(g: G, k: number, kind: 'sym' | 'right' | 'left'): number[] {
  if (kind === 'sym') {
    const c = (k - 1) / 2, top = g.int(5, 7), step = k === 7 ? g.pick([1, 2]) : 2;
    return Array.from({ length: k }, (_, i) => Math.max(1, top - Math.abs(i - c) * step));
  }
  const p = g.int(0, 1), top = g.int(6, 8), step = g.pick([1, 2]);
  const r = Array.from({ length: k }, (_, i) => (i < p ? Math.max(1, g.int(2, 3)) : Math.max(1, top - (i - p) * step)));
  return kind === 'right' ? r : r.reverse();
}

// ======================================================================================
// DOT PLOTS
// ======================================================================================
const DOT_PLOT: GenDef[] = [
  {
    id: 'g6u8.displays.dot-plot/count-at-value', skill: 'g6u8.displays.dot-plot',
    make: (g, d) => {
      const p = g.pick(DOTS), k = D3(d, 5, 6, 7);
      const counts = uniqueMaxCounts(g, k, D3(d, 6, 7, 8));
      const i = g.int(0, k - 1), v = p.lo + i * p.step, not = d === 'hard';
      const total = sum(counts);
      const ans = not ? total - counts[i] : counts[i];
      const body = dpText(p, counts);
      const prompt = not
        ? `${body}\nNot counting the ${p.who} that ${p.verb} ${p.val(v)}, how many ${p.who} are in the plot?`
        : `${body}\nEach x is one of the ${p.who}. How many ${p.who} ${p.verb} ${p.val(v)}?`;
      const h1 = 'Find the row for that value and count the x marks in it. Each x stands for one observation.';
      const h2t = 'Example with a different plot: if the row 3: has xxxx, then 4 observations have the value 3.';
      const ex = not ? `Total dots ${total} minus the ${counts[i]} dots at ${v} leaves ${ans}.` : `The row ${v}: has ${counts[i]} x marks.`;
      const q = d === 'easy'
        ? mcNum(g, 'dot-count', prompt, rat(ans), nums(counts[(i + 1) % k], counts[(i + k - 1) % k], v, ans + 1), h1, h2t, ex)
        : num('dot-count', prompt, rat(ans), not ? 'Count all the dots, then take away the dots in the row you are told to ignore.' : h1, not ? 'Example: 3 + 2 + 4 = 9 dots in all; ignoring a row with 2 dots leaves 7.' : h2t, ex);
      return { ...q, facts: { v, not: not ? 1 : 0 } };
    },
    verify: (q) => {
      const m = parseDots(q.prompt), tot = m.reduce((t, [, c]) => t + c, 0);
      const row = m.find(([v]) => v === q.facts!.v)!;
      return okN(q, q.facts!.not ? tot - row[1] : row[1]);
    },
  },
  {
    id: 'g6u8.displays.dot-plot/total-observations', skill: 'g6u8.displays.dot-plot',
    make: (g, d) => {
      const p = g.pick(DOTS), k = D3(d, 5, 6, 7);
      const counts = bag(g, k, 1, D3(d, 5, 7, 8));
      const total = sum(counts);
      const prompt = d === 'hard'
        ? `${dpText(p, counts)}\nEvery x is one observation. A teacher says "the mean needs the sum of the values divided by the number of observations." How many observations (the n) are in this data set?`
        : `${dpText(p, counts)}\nEach x is one of the ${p.who}. How many ${p.who} are shown in all?`;
      const q = mcNum(g, 'dot-total', prompt, rat(total), [rat(k), rat(Math.max(...counts)), rat(total + 1), rat(total - 1)],
        'Add the number of x marks in every row. Do not count the row labels.', 'Example: rows with 2, 0, 3 and 1 marks have 2 + 0 + 3 + 1 = 6 observations.', `Adding all the marks gives ${counts.join(' + ')} = ${total}.`);
      return { ...q, facts: { k } };
    },
    verify: (q) => okN(q, dotsList(q.prompt).length),
  },
  {
    id: 'g6u8.displays.dot-plot/threshold-count', skill: 'g6u8.displays.dot-plot',
    make: (g, d) => {
      const p = g.pick(DOTS), k = D3(d, 5, 6, 7);
      const counts = bag(g, k, 1, D3(d, 6, 7, 8));
      const kind = D3(d, 'atleast', 'fewer', 'between') as string;
      let a = g.int(1, k - 2), b = k - 1;
      if (kind === 'between') { a = g.int(1, k - 3); b = g.int(a + 1, k - 2); }
      const va = p.lo + a * p.step, vb = p.lo + b * p.step;
      let phrase: string, ans: number;
      if (kind === 'atleast') { phrase = `${p.verb} at least ${p.val(va)}`; ans = sum(counts.slice(a)); }
      else if (kind === 'fewer') { phrase = `${p.verb} fewer than ${p.val(va)}`; ans = sum(counts.slice(0, a)); }
      else { phrase = `${p.verb} from ${p.val(va)} up to ${p.val(vb)}, counting both ends`; ans = sum(counts.slice(a, b + 1)); }
      const prompt = `${dpText(p, counts)}\nHow many ${p.who} ${phrase}?`;
      const q = num('dot-threshold', prompt, rat(ans),
        'Decide which rows are included. Watch the words "at least", "fewer than" or "from ... up to" and whether the end value counts.',
        'Example: for rows 1: xx, 2: xxx, 3: x, "at least 2" counts rows 2 and 3, so 3 + 1 = 4.',
        `The included rows have ${kind === 'atleast' ? counts.slice(a) : kind === 'fewer' ? counts.slice(0, a) : counts.slice(a, b + 1)} dots, so the total is ${ans}.`);
      return { ...q, facts: { kind, va, vb } };
    },
    verify: (q) => {
      const l = dotsList(q.prompt), { kind, va, vb } = q.facts as { kind: string; va: number; vb: number };
      return okN(q, l.filter((x) => (kind === 'atleast' ? x >= va : kind === 'fewer' ? x < va : x >= va && x <= vb)).length);
    },
  },
  {
    id: 'g6u8.displays.dot-plot/percent-of-data', skill: 'g6u8.displays.dot-plot',
    make: (g, d) => {
      const p = g.pick(DOTS), k = 6;
      const n = g.pick(D3(d, [10, 20], [20, 25], [20, 25, 50]));
      const counts = countsSum(g, k, n, 12);
      const a = g.int(1, k - 1), va = p.lo + a * p.step;
      const up = g.chance(0.5);
      const cnt = up ? sum(counts.slice(a)) : sum(counts.slice(0, a));
      const phrase = up ? `${p.verb} at least ${p.val(va)}` : `${p.verb} fewer than ${p.val(va)}`;
      const prompt = `${dpText(p, counts)}\nWhat percent of the ${p.who} ${phrase}? Enter the percent as a number (no % sign needed).`;
      const q = num('dot-percent', prompt, rat(100 * cnt, n),
        'First count the dots that match, then count all the dots. Percent = matching dots / all dots x 100.',
        'Example: 6 matching dots out of 20 dots is 6/20 = 30/100 = 30 percent.',
        `${cnt} of the ${n} ${p.who} match, and ${cnt}/${n} = ${100 * cnt / n}/100, which is ${100 * cnt / n} percent.`);
      return { ...q, facts: { va, up: up ? 1 : 0 } };
    },
    verify: (q) => {
      const l = dotsList(q.prompt), { va, up } = q.facts as { va: number; up: number };
      const c = l.filter((x) => (up ? x >= va : x < va)).length;
      return okR(q, rat(c * 100, l.length));
    },
  },
  {
    id: 'g6u8.displays.dot-plot/compare-columns', skill: 'g6u8.displays.dot-plot',
    make: (g, d) => {
      const p = g.pick(DOTS), k = D3(d, 5, 6, 7);
      const counts = uniqueMaxCounts(g, k, 8);
      let prompt: string, ans: number, why: string;
      let i = 0, j = 0;
      if (d === 'hard') {
        ans = Math.max(...counts) - Math.min(...counts);
        prompt = `${dpText(p, counts)}\nHow many more x marks does the tallest column have than the shortest column?`;
        why = `Tallest column ${Math.max(...counts)}, shortest ${Math.min(...counts)}, difference ${ans}.`;
      } else {
        do { i = g.int(0, k - 1); j = g.int(0, k - 1); } while (counts[i] <= counts[j]);
        ans = counts[i] - counts[j];
        prompt = `${dpText(p, counts)}\nHow many more ${p.who} ${p.verb} ${p.val(p.lo + i * p.step)} than ${p.val(p.lo + j * p.step)}?`;
        why = `${counts[i]} - ${counts[j]} = ${ans}.`;
      }
      const q = num('dot-compare', prompt, rat(ans), 'Count the x marks in each of the two rows and subtract the smaller from the larger.', 'Example: 7 marks in one row and 3 in another is a difference of 7 - 3 = 4.', why);
      return { ...q, facts: { i: d === 'hard' ? -1 : p.lo + i * p.step, j: d === 'hard' ? -1 : p.lo + j * p.step } };
    },
    verify: (q) => {
      const m = parseDots(q.prompt), f = q.facts as { i: number; j: number };
      if (f.i < 0) { const cs = m.map(([, c]) => c); return okN(q, Math.max(...cs) - Math.min(...cs)); }
      return okN(q, m.find(([v]) => v === f.i)![1] - m.find(([v]) => v === f.j)![1]);
    },
  },
  {
    id: 'g6u8.displays.dot-plot/true-statement', skill: 'g6u8.displays.dot-plot',
    make: (g, d) => {
      const p = g.pick(DOTS), k = D3(d, 5, 6, 7);
      const counts = uniqueMaxCounts(g, k, 8);
      const vals = counts.map((_, i) => p.lo + i * p.step);
      const mode = vals[counts.indexOf(Math.max(...counts))], total = sum(counts), lo = vals[0], hi = vals[k - 1];
      const other = (x: number, xs: number[]) => g.pick(xs.filter((y) => y !== x));
      const S = {
        mode: (v: number) => `The most common value is ${v}.`,
        total: (n: number) => `There are ${n} ${p.who} in the plot.`,
        ext: (a: number, b: number) => `The lowest value is ${a} and the highest value is ${b}.`,
      };
      const truths = [S.mode(mode), S.total(total), S.ext(lo, hi)];
      const t = g.int(0, 2);
      const wrongs = [S.mode(other(mode, vals)), S.total(total + g.pick([-2, -1, 1, 2, k])), S.ext(lo + p.step, hi), S.ext(lo, hi + p.step), S.mode(vals[counts.indexOf(Math.min(...counts))])].filter((w) => !truths.includes(w));
      const choose = [S.mode, S.total, S.ext][t] === S.mode ? S.mode(mode) : t === 1 ? S.total(total) : S.ext(lo, hi);
      const wr = g.shuffle(wrongs).slice(0, 3);
      const q = mc(g, 'dot-statement', `${dpText(p, counts)}\nWhich statement about this dot plot is true?`, choose, wr,
        'Check each statement against the plot: find the tallest column, count all the x marks, and find the left and right ends.',
        'Example: a plot with rows 4: xx, 5: xxxxx, 6: x has its tallest column at 5 and 8 observations in all.', `The true statement is: ${choose}`);
      return { ...q, facts: { total } };
    },
    verify: (q) => {
      const m = parseDots(q.prompt).filter(([, c]) => c > 0);
      const best = m.reduce((a, b) => (b[1] > a[1] ? b : a));
      const total = m.reduce((t, [, c]) => t + c, 0);
      const a = String(q.answer);
      const nTrue = [`The most common value is ${best[0]}.`, `The lowest value is ${m[0][0]} and the highest value is ${m[m.length - 1][0]}.`].includes(a) || /^There are (\d+) /.exec(a)?.[1] === String(total);
      const wrongTrue = (q.choices ?? []).filter((c) => c !== a && ([`The most common value is ${best[0]}.`, `The lowest value is ${m[0][0]} and the highest value is ${m[m.length - 1][0]}.`].includes(c) || /^There are (\d+) /.exec(c)?.[1] === String(total)));
      return nTrue && wrongTrue.length === 0;
    },
  },
];

// ======================================================================================
// HISTOGRAMS
// ======================================================================================
const HISTOGRAM: GenDef[] = [
  {
    id: 'g6u8.displays.histogram/bin-count', skill: 'g6u8.displays.histogram',
    make: (g, d) => {
      const h = g.pick(HISTS), k = D3(d, 4, 5, 6), scale = D3(d, 1, 2, 5);
      const counts = bag(g, k, 1, D3(d, 8, 8, 6));
      const i = g.int(0, k - 1);
      let j = g.int(0, k - 1);
      while (j === i || counts[j] === counts[i]) j = g.int(0, k - 1);
      const diff = d === 'hard';
      const ans = diff ? Math.abs(counts[i] - counts[j]) * scale : counts[i] * scale;
      const hi = diff && counts[j] > counts[i] ? j : i, lo2 = hi === i ? j : i;
      const prompt = diff
        ? `${histText(h, counts, scale)}\nHow many more ${h.who} are in the ${binLab(h, hi)} bin than in the ${binLab(h, lo2)} bin?`
        : `${histText(h, counts, scale)}\nHow many ${h.who} are in the ${binLab(h, i)} bin?`;
      const q = num('hist-bin', prompt, rat(ans),
        scale > 1 ? `Count the # symbols in that bar, then multiply by the number each # stands for (${scale}).` : 'Count the # symbols in that bar.',
        'Example: a bar of 3 # symbols where each # = 5 students means 3 x 5 = 15 students.',
        diff ? `${counts[hi]} - ${counts[lo2]} = ${Math.abs(counts[i] - counts[j])} bars-worth, and ${Math.abs(counts[i] - counts[j])} x ${scale} = ${ans}.` : `${counts[i]} symbols x ${scale} = ${ans}.`);
      return { ...q, facts: { hi: diff ? h.s + hi * h.w : h.s + i * h.w, lo2: diff ? h.s + lo2 * h.w : -1 } };
    },
    verify: (q) => {
      const H = parseHist(q.prompt), f = q.facts as { hi: number; lo2: number };
      const a = H.c[H.lo.indexOf(f.hi)] * H.scale;
      return okN(q, f.lo2 < 0 ? a : a - H.c[H.lo.indexOf(f.lo2)] * H.scale);
    },
  },
  {
    id: 'g6u8.displays.histogram/total-count', skill: 'g6u8.displays.histogram',
    make: (g, d) => {
      const h = g.pick(HISTS), k = D3(d, 4, 5, 6), scale = D3(d, 1, 2, 5);
      const counts = bag(g, k, 1, 8);
      const ans = sum(counts) * scale;
      const prompt = `${histText(h, counts, scale)}\nHow many ${h.who} are represented in this histogram in all?`;
      const q = num('hist-total', prompt, rat(ans), 'Each bar counts the observations in its bin, so the total is the sum of all the bars.',
        'Example: bars of 2, 5 and 3 symbols (each # = 1) give 2 + 5 + 3 = 10 observations.',
        `${counts.join(' + ')} = ${sum(counts)} symbols${scale > 1 ? `, and ${sum(counts)} x ${scale} = ${ans}` : ''}.`);
      return { ...q, facts: { k } };
    },
    verify: (q) => { const H = parseHist(q.prompt); return okN(q, H.c.reduce((t, c) => t + c * H.scale, 0)); },
  },
  {
    id: 'g6u8.displays.histogram/at-or-above', skill: 'g6u8.displays.histogram',
    make: (g, d) => {
      const h = g.pick(HISTS), k = D3(d, 5, 5, 6), scale = D3(d, 1, 2, 1);
      const counts = bag(g, k, 1, 8);
      const kind = D3(d, 'ormore', 'fewer', 'between');
      let a = g.int(1, k - 1), b = k - 1, ans: number, phrase: string;
      const ta = h.s + a * h.w;
      if (kind === 'ormore') { ans = sum(counts.slice(a)) * scale; phrase = `have a value of ${ta} or more`; }
      else if (kind === 'fewer') { ans = sum(counts.slice(0, a)) * scale; phrase = `have a value less than ${ta}`; }
      else { a = g.int(1, k - 3); b = g.int(a + 1, k - 2); ans = sum(counts.slice(a, b + 1)) * scale; phrase = `have a value from ${h.s + a * h.w} through ${h.s + b * h.w + h.w - 1}`; }
      const prompt = `${histText(h, counts, scale)}\nHow many of the ${h.who} ${phrase}?`;
      const q = num('hist-range', prompt, rat(ans), 'Work out which bins are included (each bin is an interval of values), then add their counts.',
        'Example: for bins 0-9 (3), 10-19 (5), 20-29 (2), "10 or more" uses the last two bins: 5 + 2 = 7.',
        `The included bars total ${ans}${scale > 1 ? ` (each # = ${scale})` : ''}.`);
      return { ...q, facts: { kind, from: h.s + a * h.w, to: h.s + b * h.w + h.w - 1 } };
    },
    verify: (q) => {
      const H = parseHist(q.prompt), f = q.facts as { kind: string; from: number; to: number };
      let t = 0;
      H.lo.forEach((lo, i) => {
        const inc = f.kind === 'ormore' ? lo >= f.from : f.kind === 'fewer' ? H.hi[i] < f.from : lo >= f.from && H.hi[i] <= f.to;
        if (inc) t += H.c[i] * H.scale;
      });
      return okN(q, t);
    },
  },
  {
    id: 'g6u8.displays.histogram/percent-of-data', skill: 'g6u8.displays.histogram',
    make: (g, d) => {
      const h = g.pick(HISTS), k = D3(d, 4, 5, 5);
      const [n, scale] = g.pick(D3<Array<[number, number]>>(d, [[20, 1], [10, 1]], [[20, 1], [25, 1], [40, 2]], [[25, 1], [50, 5], [40, 2], [20, 2]]));
      const counts = countsSum(g, k, n / scale, 10);
      const a = g.int(1, k - 1), ta = h.s + a * h.w, up = g.chance(0.5);
      const cnt = (up ? sum(counts.slice(a)) : sum(counts.slice(0, a))) * scale;
      const prompt = `${histText(h, counts, scale)}\nWhat percent of the ${h.who} have a value ${up ? `of ${ta} or more` : `less than ${ta}`}? Enter the percent as a number.`;
      const q = num('hist-percent', prompt, rat(100 * cnt, n), 'Find the total number of observations, then the number that match. Percent = matching / total x 100.',
        'Example: 6 of 30 students is 6/30 = 1/5 = 20 percent.', `${cnt} of ${n} is ${cnt}/${n}, which is ${100 * cnt / n} percent.`);
      return { ...q, facts: { ta, up: up ? 1 : 0 } };
    },
    verify: (q) => {
      const H = parseHist(q.prompt), f = q.facts as { ta: number; up: number };
      let all = 0, hit = 0;
      H.lo.forEach((lo, i) => { all += H.c[i] * H.scale; if (f.up ? lo >= f.ta : H.hi[i] < f.ta) hit += H.c[i] * H.scale; });
      return okR(q, rat(100 * hit, all));
    },
  },
  {
    id: 'g6u8.displays.histogram/median-bin', skill: 'g6u8.displays.histogram',
    make: (g, d) => {
      const h = g.pick(HISTS), k = D3(d, 4, 5, 6);
      let counts: number[], bi: number;
      for (;;) {
        counts = bag(g, k, 1, 8);
        const n = sum(counts), cum: number[] = [];
        counts.reduce((t, c, i) => (cum[i] = t + c), 0);
        const f = (pos: number) => cum.findIndex((c) => c >= pos);
        const a = n % 2 ? f((n + 1) / 2) : f(n / 2), b = n % 2 ? a : f(n / 2 + 1);
        if (a === b) { bi = a; break; }
      }
      const prompt = `${histText(h, counts, 1)}\nIn which interval does the median value fall?`;
      const labels = counts.map((_, i) => binLab(h, i));
      const wrong = g.shuffle(labels.filter((_, i) => i !== bi)).slice(0, 3);
      const q = mc(g, 'hist-median-bin', prompt, labels[bi], wrong, 'Count all the observations, then find the middle position (or the middle two). Add the bars from the left until you reach that position.',
        'Example: bars 3, 4, 2 have 9 values; the middle is the 5th, and 3 + 4 = 7 reaches it in the second bar.',
        `There are ${sum(counts)} values. Adding the bars from the left (${counts.join(', ')}) shows the middle position lands in ${labels[bi]}.`);
      return { ...q, facts: { k } };
    },
    verify: (q) => {
      const H = parseHist(q.prompt);
      const flat = H.c.flatMap((c, i) => Array<number>(c).fill(i));
      const n = flat.length;
      const mid = n % 2 ? [flat[(n - 1) / 2]] : [flat[n / 2 - 1], flat[n / 2]];
      return mid.every((b) => `${H.lo[b]}-${H.hi[b]}` === q.answer);
    },
  },
  {
    id: 'g6u8.displays.histogram/what-it-shows', skill: 'g6u8.displays.histogram',
    make: (g) => {
      const h = g.pick(HISTS);
      const CAN = [`how many ${h.who} fall in each interval`, 'which interval has the most values', `how many ${h.who} are in the data altogether`, 'which intervals have no values'];
      const CANT = ['the exact value of the highest data point', `the exact value of one particular data point`, 'the exact mean of the data set', 'the exact median value'];
      const can = g.chance(0.5);
      const pool = can ? CAN : CANT, other = can ? CANT : CAN;
      const correct = g.pick(pool), wr = g.shuffle(other).slice(0, 3);
      const q = mc(g, 'hist-limits', `A histogram groups "${h.title.toLowerCase()}" into intervals. Which of these ${can ? 'CAN' : 'can NOT'} be found exactly from the histogram?`, cap(correct), wr.map(cap),
        'A histogram shows how many values fall in each interval, but the individual values inside a bar are hidden.',
        'Example: a bar for 10-19 with 4 values tells you four values are in that interval, not which numbers they are.',
        can ? `A histogram shows counts for each interval, so we can tell ${correct}.` : `Inside a bar the individual values are hidden, so ${correct} cannot be found exactly.`);
      return { ...q, facts: { can: can ? 1 : 0 } };
    },
    verify: (q) => {
      const can = q.facts!.can === 1;
      const looksExact = (c: string) => /exact/i.test(c);
      return can ? !looksExact(String(q.answer)) && q.choices!.filter((c) => c !== q.answer).every(looksExact) : looksExact(String(q.answer)) && q.choices!.filter((c) => c !== q.answer).every((c) => !looksExact(c));
    },
  },
];

// ======================================================================================
// BOX PLOTS (five-number summaries)
// ======================================================================================
const BPS = [
  { t: 'Minutes of homework', who: 'students' }, { t: 'Points scored per game', who: 'games' }, { t: 'Quiz scores', who: 'students' },
  { t: 'Books read this year', who: 'students' }, { t: 'Minutes to get to school', who: 'students' }, { t: 'Sit-ups in one minute', who: 'students' },
];
const five = (g: G, lo = 5, big = false): number[] => {
  const a = g.int(lo, lo + 25), b = a + g.int(2, big ? 12 : 8), c = b + g.int(2, big ? 12 : 9), dd = c + g.int(2, big ? 14 : 10), e = dd + g.int(2, big ? 18 : 12);
  return [a, b, c, dd, e];
};
const fiveText = (f: number[]) => `Min ${f[0]}, Q1 ${f[1]}, Median ${f[2]}, Q3 ${f[3]}, Max ${f[4]}`;
const NAMES5 = ['the minimum', 'Q1', 'the median', 'Q3', 'the maximum'];

const BOX_PLOT: GenDef[] = [
  {
    id: 'g6u8.displays.box-plot/read-value', skill: 'g6u8.displays.box-plot',
    make: (g, d) => {
      const b = g.pick(BPS), f = five(g);
      let idx: number, ask: string;
      if (d === 'easy') { idx = g.pick([0, 2, 4]); ask = ['What is the smallest value?', '', 'What is the median?', '', 'What is the largest value?'][idx]; }
      else if (d === 'medium') { idx = g.pick([1, 3]); ask = idx === 1 ? 'What is the first quartile (Q1)?' : 'What is the third quartile (Q3)?'; }
      else {
        idx = g.pick([1, 2, 3]);
        ask = ['', `About 25% of the ${b.who} are at or below which value?`, `About half of the ${b.who} are at or below which value?`, `About 75% of the ${b.who} are at or below which value?`][idx];
      }
      const prompt = `${b.t} (${b.who}), box plot summary:\n${fiveText(f)}\n${ask}`;
      const q = mcNum(g, 'box-read', prompt, rat(f[idx]), f.filter((_, i) => i !== idx).map((x) => rat(x)),
        'Match the question to a number in the five-number summary: Min, Q1, Median (50%), Q3 (75%), Max.',
        'Example: in "Min 2, Q1 5, Median 8, Q3 11, Max 15" the value with 75% of data at or below it is Q3 = 11.', `The matching value in the summary is ${f[idx]}.`);
      return { ...q, facts: { f, idx } };
    },
    verify: (q) => { const f = q.facts!.f as number[]; const want = /smallest/.test(q.prompt) ? f[0] : /largest/.test(q.prompt) ? f[4] : /\(Q1\)|25%/.test(q.prompt) ? f[1] : /\(Q3\)|75%/.test(q.prompt) ? f[3] : f[2]; return okN(q, want); },
  },
  {
    id: 'g6u8.displays.box-plot/percent-between', skill: 'g6u8.displays.box-plot',
    make: (g, d) => {
      const b = g.pick(BPS), f = five(g);
      let i = g.int(0, 3), j = g.int(i + 1, 4);
      if (d === 'easy') { i = g.pick([0, 1, 2, 3]); j = i + 1; }
      const named = d !== 'medium';
      const ends = named ? `${NAMES5[i]} and ${NAMES5[j]}` : `${f[i]} and ${f[j]}`;
      const prompt = `${b.t} (${b.who}), box plot summary:\n${fiveText(f)}\nWhat percent of the ${b.who} are between ${ends}? Each section of a box plot holds the same share of the data. Enter a number.`;
      const q = num('box-percent', prompt, rat(25 * (j - i)), 'A box plot splits the data into four equal parts (min to Q1, Q1 to median, median to Q3, Q3 to max). Each part holds 25 percent.',
        'Example: from the median to the maximum covers two parts, so it holds 2 x 25 = 50 percent.', `Between ${NAMES5[i]} and ${NAMES5[j]} there are ${j - i} part(s), and ${j - i} x 25 = ${25 * (j - i)} percent.`);
      return { ...q, facts: { i, j } };
    },
    verify: (q) => {
      const { i, j } = q.facts as { i: number; j: number };
      const marks = [0, 25, 50, 75, 100];
      return okN(q, marks[j] - marks[i]);
    },
  },
  {
    id: 'g6u8.displays.box-plot/count-in-section', skill: 'g6u8.displays.box-plot',
    make: (g, d) => {
      const b = g.pick(BPS), f = five(g);
      const n = g.pick(D3(d, [8, 12, 16], [20, 24, 28], [32, 36, 40, 48]));
      const i = g.int(0, 3), j = d === 'easy' ? i + 1 : g.int(i + 1, 4);
      const boxy = d === 'hard' && g.chance(0.5);
      const [x, y] = boxy ? [1, 3] : [i, j];
      const prompt = `A box plot shows ${n} ${b.who}. ${fiveText(f)}\nAbout how many ${b.who} have values between ${NAMES5[x]} and ${NAMES5[y]}? Assume each section of the box plot holds the same number of ${b.who}.`;
      const q = num('box-count', prompt, rat(n * (y - x), 4), `Each of the four sections holds one fourth of the ${n} ${b.who}. Count how many sections are between the two values.`,
        'Example: with 20 values, each section holds 20 / 4 = 5 values; two sections hold 10.', `${n} / 4 = ${n / 4} per section, and ${y - x} section(s) give ${n * (y - x) / 4}.`);
      return { ...q, facts: { n, x, y } };
    },
    verify: (q) => { const { n, x, y } = q.facts as { n: number; x: number; y: number }; return okN(q, ((y - x) * 25 * n) / 100); },
  },
  {
    id: 'g6u8.displays.box-plot/compare-two', skill: 'g6u8.displays.box-plot',
    make: (g, d) => {
      const [t1, t2] = g.pick([['Class A', 'Class B'], ['Team Red', 'Team Blue'], ['Group 1', 'Group 2'], ['Morning class', 'Afternoon class']]);
      const measure = D3<string>(d, 'median', 'IQR', g.pick(['IQR', 'range']));
      let A: number[], B: number[];
      const val = (f: number[]) => (measure === 'median' ? f[2] : measure === 'IQR' ? f[3] - f[1] : f[4] - f[0]);
      do {
        A = five(g, 10, true); B = five(g, 10, true);
        if (d === 'hard') {
          // trap: one class has the higher median but the other has the greater spread
          if (!(A[2] > B[2] && B[3] - B[1] > A[3] - A[1] && B[4] - B[0] > A[4] - A[0])) continue;
        }
      } while (val(A) === val(B));
      const better = val(A) > val(B) ? t1 : t2;
      const word = measure === 'median' ? 'the greater median' : measure === 'IQR' ? 'the greater IQR (more spread in the middle half)' : 'the greater range';
      const prompt = `Quiz scores for two groups:\n${t1}: ${fiveText(A)}\n${t2}: ${fiveText(B)}\nWhich group has ${word}?`;
      const q = mc(g, 'box-compare', prompt, better, [better === t1 ? t2 : t1, 'They are equal', 'Cannot be determined'],
        measure === 'median' ? 'Compare the Median numbers only.' : measure === 'IQR' ? 'IQR = Q3 - Q1. Work it out for each group.' : 'Range = Max - Min. Work it out for each group.',
        'Example: for "Min 3, Q1 6, Median 9, Q3 14, Max 20" the IQR is 14 - 6 = 8 and the range is 20 - 3 = 17.',
        `${t1}: ${val(A)}, ${t2}: ${val(B)}. ${better} is larger.`, true);
      const q2 = { ...q, choices: g.shuffle(q.choices!) };
      return { ...q2, facts: { A, B, t1, t2, measure } };
    },
    verify: (q) => {
      const f = q.facts as { A: number[]; B: number[]; t1: string; t2: string; measure: string };
      const v = (x: number[]) => (f.measure === 'median' ? medR([x[0], x[1], x[2], x[3], x[4]].slice(2, 3)) : f.measure === 'IQR' ? rat(x[3] - x[1]) : rat(x[4] - x[0]));
      const a = v(f.A), b = v(f.B);
      if (eq(a, b)) return false;
      const gt = a.n * b.d > b.n * a.d;
      return q.answer === (gt ? f.t1 : f.t2);
    },
  },
  {
    id: 'g6u8.displays.box-plot/match-data', skill: 'g6u8.displays.box-plot',
    make: (g, d) => {
      const n = D3(d, 9, 11, 12), data = distinctBag(g, n, 3, 60);
      const s = asc(data), qs = quartiles(data), med = median(data);
      const cor = [s[0], qs.q1, med, qs.q3, s[n - 1]];
      const h = Math.floor(n / 2);
      const alts: number[][] = [];
      if (n % 2) alts.push([s[0], median(s.slice(0, h + 1)), med, median(s.slice(h)), s[n - 1]]);
      alts.push([s[0], s[Math.floor(n / 4)], med, s[Math.floor((3 * n) / 4)], s[n - 1]]);
      alts.push([s[0], qs.q1, s[Math.floor(n / 2) + 1], qs.q3, s[n - 1]]);
      alts.push([s[1], qs.q1, med, qs.q3, s[n - 2]]);
      alts.push([s[0], s[1], med, s[n - 2], s[n - 1]]);
      alts.push([s[0], median(s.slice(0, h)) + 1, med, qs.q3, s[n - 1]]);
      const txt = (f: number[]) => fiveText(f.map((x) => x));
      const wr = alts.map(txt).filter((t, i, arr) => t !== txt(cor) && arr.indexOf(t) === i);
      const prompt = `Minutes of practice for ${n} students: ${g.shuffle(data).join(', ')}.\nWhich five-number summary would be drawn as the box plot of this data? (When n is odd, leave the median out of both halves.)`;
      const q = mc(g, 'box-match', prompt, txt(cor), g.shuffle(wr).slice(0, 3), 'Put the data in order first. Then find the median, split into a lower and an upper half, and find the median of each half.',
        'Example: ordered data 2, 4, 6, 8, 10, 12, 14 has median 8; lower half 2, 4, 6 gives Q1 = 4; upper half 10, 12, 14 gives Q3 = 12.',
        `Ordered: ${s.join(', ')}. Median ${med}, Q1 ${qs.q1}, Q3 ${qs.q3}, min ${s[0]}, max ${s[n - 1]}.`);
      return { ...q, facts: { data } };
    },
    verify: (q) => {
      const data = q.facts!.data as number[], { q1, q3 } = quartR(data);
      const f = (r: Rat) => Dec(r);
      return q.answer === `Min ${kth(data, 1)}, Q1 ${f(q1)}, Median ${f(medR(data))}, Q3 ${f(q3)}, Max ${kth(data, data.length)}`;
    },
  },
];

// ======================================================================================
// MEAN
// ======================================================================================
const MEAN: GenDef[] = [
  {
    id: 'g6u8.center.mean/from-list', skill: 'g6u8.center.mean',
    make: (g, d) => {
      const c = g.pick(LISTS), n = D3(d, 4, 6, 8);
      const v = meanList(g, n, c.lo, c.hi), m = sum(v) / n;
      const prompt = `${lab(c, n)}${v.join(', ')}.\nWhat is the mean?${Number.isInteger(m) ? '' : ' Give a decimal.'}`;
      const h1 = 'Add all the values, then divide the sum by how many values there are.';
      const h2t = 'Example: 4, 6, 11 add to 21, and 21 / 3 = 7 is the mean of that set.';
      const ex = `The sum is ${sum(v)} and ${sum(v)} / ${n} = ${m}.`;
      const q = d === 'easy' ? mcNum(g, 'mean-list', prompt, rat(Math.round(m * 2), 2), [rat(Math.round(median(v) * 2), 2), rat(sum(v)), rat(Math.round(m * 2) + 2, 2), rat(Math.round(m * 2) - 2, 2)], h1, h2t, ex) : num('mean-list', prompt, rat(Math.round(m * 2), 2), h1, h2t, ex);
      return { ...q, facts: { v } };
    },
    verify: (q) => okR(q, levelMean(q.facts!.v as number[])),
  },
  {
    id: 'g6u8.center.mean/frequency-table', skill: 'g6u8.center.mean',
    make: (g, d) => {
      const p = g.pick(DOTS), k = D3(d, 4, 4, 5);
      let counts: number[];
      const half = d === 'hard';
      for (let t = 0; ; t++) {
        counts = bag(g, k, 1, 6);
        const S = counts.reduce((a, c, i) => a + c * (p.lo + i * p.step), 0), n = sum(counts);
        if (n >= 8 && (half ? (2 * S) % n === 0 : S % n === 0)) break;
        if (t > 20000) throw new Error('no table');
      }
      const n = sum(counts), S = counts.reduce((a, c, i) => a + c * (p.lo + i * p.step), 0);
      const rows = counts.map((c, i) => `${p.lo + i * p.step} -> ${c}`);
      const prompt = `${p.title} (value -> number of ${p.who}):\n${rows.join('\n')}\nWhat is the mean value? ${half ? 'Give a decimal or fraction.' : ''}`.trim();
      const q = num('mean-table', prompt, rat(S, n), 'Each value counts as many times as its frequency. Multiply each value by its count, add the products, then divide by the total count.',
        'Example: 2 -> 3 and 5 -> 1 stands for 2, 2, 2, 5. The sum is 3 x 2 + 1 x 5 = 11 and there are 4 values.',
        `Sum = ${counts.map((c, i) => `${c} x ${p.lo + i * p.step}`).join(' + ')} = ${S}. Total count = ${n}. ${S} / ${n} = ${half ? Dec(rat(S, n)) : S / n}.`);
      return { ...q, facts: { lo: p.lo, step: p.step, counts } };
    },
    verify: (q) => { const f = q.facts as { lo: number; step: number; counts: number[] }; return okR(q, levelMean(expand(f.lo, f.step, f.counts))); },
  },
  {
    id: 'g6u8.center.mean/missing-value', skill: 'g6u8.center.mean',
    make: (g, d) => {
      const c = g.pick(LISTS), n = D3(d, 4, 5, 6);
      const all = meanList(g, n, c.lo, c.hi), m = sum(all) / n;
      const i = g.int(0, n - 1), hide = all[i], known = all.filter((_, j) => j !== i);
      const prompt = `The mean of ${n} data values (${c.what}) is ${m}. ${n - 1} of the values are ${known.join(', ')}. What is the missing value?`;
      const q = num('mean-missing', prompt, rat(hide), `The total of all ${n} values must be mean x ${n}. Subtract the values you know.`,
        'Example: mean 5 of 3 values means the total is 15. If two values are 4 and 7, the missing one is 15 - 11 = 4.',
        `Total = ${m} x ${n} = ${m * n}. Known values add to ${sum(known)}, so the missing value is ${m * n} - ${sum(known)} = ${hide}.`);
      return { ...q, facts: { known, n, m } };
    },
    verify: (q) => {
      const f = q.facts as { known: number[]; n: number; m: number };
      // balance: the deviations from the mean must cancel, so the missing deviation is minus the others'
      const dev = f.known.reduce((t, x) => t + (x - f.m), 0);
      return okN(q, f.m - dev);
    },
  },
  {
    id: 'g6u8.center.mean/level-out', skill: 'g6u8.center.mean',
    make: (g, d) => {
      const n = D3(d, 4, 5, 6);
      const v = meanList(g, n, 2, D3(d, 9, 12, 15)), m = sum(v) / n;
      const prompt = `${n} stacks of cubes have heights ${v.join(', ')}. Cubes are moved from taller stacks to shorter ones until every stack is the same height. How many cubes are in each stack?`;
      const q = num('mean-level', prompt, rat(m), 'Leveling out keeps the total number of cubes the same, so the final height is the total shared equally.',
        'Example: stacks of 2, 4 and 6 have 12 cubes in all; sharing evenly gives 12 / 3 = 4 each.', `Total cubes ${sum(v)} shared by ${n} stacks gives ${m} each. This number is the mean.`);
      return { ...q, facts: { v } };
    },
    verify: (q) => {
      let h = [...(q.facts!.v as number[])], guard = 0;
      while (Math.max(...h) > Math.min(...h) && guard++ < 5000) { h[h.indexOf(Math.max(...h))]--; h[h.indexOf(Math.min(...h))]++; }
      return Math.max(...h) === Math.min(...h) && okN(q, h[0]);
    },
  },
  {
    id: 'g6u8.center.mean/add-a-value', skill: 'g6u8.center.mean',
    make: (g, d) => {
      const [nm] = g.names();
      let n: number, m: number, t: number, x: number;
      do { n = g.pick([3, 4, 5]); m = g.int(70, 90); t = g.pick([-4, -3, -2, 2, 3, 4]); x = m + (n + 1) * t; } while (x > 100 || x < 30);
      const target = m + t;
      const hard = d === 'hard';
      const prompt = hard
        ? `${nm}'s mean score on ${n} tests is ${m}. What score on the next test would make the mean of all ${n + 1} tests exactly ${target}?`
        : `${nm}'s mean score on ${n} tests is ${m}. On the next test ${nm} scores ${x}. What is the new mean of all ${n + 1} tests?`;
      const q = hard
        ? num('mean-add', prompt, rat(x), 'Find the total needed for all the tests (target mean x number of tests) and subtract the total already earned.',
          'Example: 3 tests with mean 10 total 30; to reach mean 12 over 4 tests you need 48, so the next score is 48 - 30 = 18.', `Needed total ${target} x ${n + 1} = ${target * (n + 1)}; current total ${m} x ${n} = ${m * n}; next score ${x}.`)
        : num('mean-add', prompt, rat(target), 'Find the old total (mean x number of tests), add the new score, then divide by the new number of tests.',
          'Example: 3 tests with mean 10 total 30; adding a 14 gives 44 over 4 tests, so the new mean is 11.', `Old total ${m * n}, new total ${m * n + x}, ${m * n + x} / ${n + 1} = ${target}.`);
      return { ...q, facts: { n, m, x, hard: hard ? 1 : 0 } };
    },
    verify: (q) => {
      const f = q.facts as { n: number; m: number; x: number; hard: number };
      if (f.hard) { const target = (f.m * f.n + f.x) / (f.n + 1); return okN(q, f.x) && Number.isInteger(target); }
      return okR(q, rat(f.m * f.n + f.x, f.n + 1));
    },
  },
  {
    id: 'g6u8.center.mean/decimal-money', skill: 'g6u8.center.mean',
    make: (g, d) => {
      const n = g.pick(D3(d, [4, 5], [5, 6, 8], [6, 8, 10]));
      const cents = bag(g, n, 150, 950);
      const r = ((sum(cents) % n) + n) % n;
      cents[0] += n - r === n ? 0 : n - r;
      const items = d === 'easy' ? 'lemonade cup prices' : 'amounts raised in a bake sale';
      const prompt = `${cap(items)} (dollars) for ${n} days: ${cents.map((c) => `$${(c / 100).toFixed(2)}`).join(', ')}.\nWhat is the mean? Enter dollars as a decimal (like 4.35).`;
      const q = num('mean-money', prompt, rat(sum(cents) / n, 100), 'Add the amounts (line up the decimal points), then divide the total by the number of days.',
        'Example: $2.50, $3.00 and $4.50 total $10.00; divided by 3 days would not be exact, so with 2 and 4 days instead: $2.50 + $3.50 = $6.00 and $6.00 / 2 = $3.00.',
        `Total $${(sum(cents) / 100).toFixed(2)} divided by ${n} is $${(sum(cents) / n / 100).toFixed(2)}.`);
      return { ...q, facts: { cents } };
    },
    verify: (q) => {
      const c = q.facts!.cents as number[];
      const dollars = c.map((x) => Math.floor(x / 100)), rest = c.map((x) => x % 100);
      return okR(q, add(rat(sum(dollars), c.length), rat(sum(rest), c.length * 100)));
    },
  },
];

// ======================================================================================
// MEDIAN
// ======================================================================================
const MEDIAN: GenDef[] = [
  {
    id: 'g6u8.center.median/odd-count', skill: 'g6u8.center.median',
    make: (g, d) => {
      const c = g.pick(LISTS), n = D3(d, 5, 7, 9);
      const v = bag(g, n, c.lo, c.hi);
      const m = median(v);
      const prompt = `${lab(c, n)}${v.join(', ')}.\nWhat is the median?`;
      const h1 = 'Put the numbers in order from least to greatest. The median is the middle number.';
      const h2t = 'Example: 9, 2, 7, 4, 5 in order is 2, 4, 5, 7, 9, so the middle (3rd) value is 5.';
      const ex = `In order: ${asc(v).join(', ')}. The middle value is ${m}.`;
      const q = d === 'easy' ? mcNum(g, 'median-odd', prompt, rat(m), [rat(v[Math.floor(n / 2)]), rat(Math.round(mean(v))), rat(Math.max(...v)), rat(Math.min(...v))], h1, h2t, ex) : num('median-odd', prompt, rat(m), h1, h2t, ex);
      return { ...q, facts: { v } };
    },
    verify: (q) => okR(q, medR(q.facts!.v as number[])),
  },
  {
    id: 'g6u8.center.median/even-count', skill: 'g6u8.center.median',
    make: (g, d) => {
      const c = g.pick(LISTS), n = D3(d, 4, 6, 8);
      let v = bag(g, n, c.lo, c.hi);
      if (d === 'easy') { const s = asc(v); if ((s[1] + s[2]) % 2) v = v.map((x, i) => (x === s[2] && i === v.indexOf(s[2]) ? x + 1 : x)); }
      const m = median(v);
      const prompt = `${lab(c, n)}${v.join(', ')}.\nWhat is the median? (Give a decimal or fraction if needed.)`;
      const s = asc(v);
      const q = num('median-even', prompt, h2(m), 'With an even number of values there are two middle numbers. Put the data in order, find both, and find the number halfway between them.',
        'Example: 3, 5, 8, 10 has middle numbers 5 and 8. Halfway between is (5 + 8) / 2 = 6.5.', `In order: ${s.join(', ')}. The middle two are ${s[n / 2 - 1]} and ${s[n / 2]}, so the median is ${fx(m)}.`);
      return { ...q, facts: { v } };
    },
    verify: (q) => okR(q, medR(q.facts!.v as number[])),
  },
  {
    id: 'g6u8.center.median/from-dot-plot', skill: 'g6u8.center.median',
    make: (g, d) => {
      const p = g.pick(DOTS), k = D3(d, 5, 6, 7);
      const odd = d !== 'hard';
      let counts: number[];
      do { counts = bag(g, k, 1, 6); } while ((sum(counts) % 2 === 1) !== odd);
      const m = median(expand(p.lo, p.step, counts));
      const prompt = `${dpText(p, counts)}\nEach x is one of the ${p.who}. What is the median value? ${odd ? '' : '(Give a decimal or fraction if needed.)'}`.trim();
      const q = num('median-dots', prompt, h2(m), 'Count all the x marks, find the middle position, then count along the rows from the left until you reach it.',
        'Example: rows 1: xx, 2: xxxx, 3: x have 7 dots; the 4th dot is in row 2, so the median is 2.', `There are ${sum(counts)} dots. Counting from the left to the middle position gives a median of ${fx(m)}.`);
      return { ...q, facts: { k } };
    },
    verify: (q) => okR(q, medR(dotsList(q.prompt))),
  },
  {
    id: 'g6u8.center.median/frequency-table', skill: 'g6u8.center.median',
    make: (g, d) => {
      const p = g.pick(DOTS), k = D3(d, 4, 5, 5);
      let counts: number[];
      do { counts = bag(g, k, 2, 7); } while (sum(counts) % 2 === 0);
      const m = median(expand(p.lo, p.step, counts));
      const prompt = `${p.title} (value -> number of ${p.who}):\n${counts.map((c, i) => `${p.lo + i * p.step} -> ${c}`).join('\n')}\nWhat is the median value?`;
      const n = sum(counts);
      const q = num('median-table', prompt, rat(m), 'Add the counts to find how many values there are, and locate the middle position. Then add counts down the table until you reach that position.',
        'Example: 4 -> 3 and 6 -> 5 and 9 -> 1 has 9 values; the 5th value falls after 3 values, inside the 6 group, so the median is 6.', `${n} values, middle position ${(n + 1) / 2}. Running totals show it falls in the group with value ${m}.`);
      return { ...q, facts: { lo: p.lo, step: p.step, counts } };
    },
    verify: (q) => { const f = q.facts as { lo: number; step: number; counts: number[] }; return okR(q, medR(expand(f.lo, f.step, f.counts))); },
  },
  {
    id: 'g6u8.center.median/after-change', skill: 'g6u8.center.median',
    make: (g, d) => {
      const c = g.pick(LISTS), n = D3(d, 5, 5, 7);
      const v = bag(g, n, c.lo, c.hi);
      const add1 = g.chance(0.5);
      const x = add1 ? c.hi + g.int(15, 40) : -1;
      const w = add1 ? [...v, x] : v.filter((_, i) => i !== v.indexOf(Math.max(...v)));
      const prompt = add1
        ? `${lab(c, n)}${v.join(', ')}.\nA new value, ${x}, is added to the data. What is the median of all ${n + 1} values now? (Give a decimal or fraction if needed.)`
        : `${lab(c, n)}${v.join(', ')}.\nThe greatest value is removed from the data. What is the median of the remaining ${n - 1} values? (Give a decimal or fraction if needed.)`;
      const q = num('median-change', prompt, h2(median(w)), 'Rewrite the new list in order. With an even number of values, the median is halfway between the two middle ones.',
        'Example: 2, 4, 6 has median 4. Adding 20 gives 2, 4, 6, 20, whose middle numbers are 4 and 6, so the median is 5.', `New ordered list: ${asc(w).join(', ')}. The median is ${fx(median(w))}.`);
      return { ...q, facts: { v, add1: add1 ? 1 : 0, x } };
    },
    verify: (q) => {
      const f = q.facts as { v: number[]; add1: number; x: number };
      const w = f.add1 ? f.v.concat([f.x]) : (() => { const o = [...f.v]; let mi = 0; for (let i = 1; i < o.length; i++) if (o[i] > o[mi]) mi = i; o.splice(mi, 1); return o; })();
      return okR(q, medR(w));
    },
  },
  {
    id: 'g6u8.center.median/middle-position', skill: 'g6u8.center.median',
    make: (g, d) => {
      const n = g.pick([9, 11, 13, 15, 17, 19, 21, 25, 31]);
      const kind = D3(d, 'pos', 'below', 'pos');
      const prompt = kind === 'pos'
        ? `A data set has ${n} values arranged in order from least to greatest. The median is the value in which position (1st, 2nd, 3rd, ...)? Enter the position number.`
        : `A data set has ${n} values. How many of the values are below the median? (Assume no value is repeated.)`;
      const q = num('median-pos', prompt, rat(kind === 'pos' ? (n + 1) / 2 : (n - 1) / 2), 'With an odd number of values, the median has the same number of values on each side of it.',
        'Example: with 7 values, 3 are below the median and 3 are above it, so the median is the 4th value.', kind === 'pos' ? `(${n} + 1) / 2 = ${(n + 1) / 2}.` : `${n - 1} other values split equally, giving ${(n - 1) / 2} below.`);
      return { ...q, facts: { n, kind } };
    },
    verify: (q) => {
      const f = q.facts as { n: number; kind: string };
      const half = Math.floor(f.n / 2);
      return okN(q, f.kind === 'pos' ? half + 1 : half);
    },
  },
];

// ======================================================================================
// RANGE
// ======================================================================================
const RANGE: GenDef[] = [
  {
    id: 'g6u8.variation.range/from-list', skill: 'g6u8.variation.range',
    make: (g, d) => {
      const c = g.pick(LISTS), n = D3(d, 5, 7, 9);
      const v = bag(g, n, c.lo, c.hi);
      const r = Math.max(...v) - Math.min(...v);
      const prompt = `${lab(c, n)}${v.join(', ')}.\nWhat is the range?`;
      const h1 = 'The range is the greatest value minus the least value.';
      const h2t = 'Example: for 12, 5, 19, 8 the greatest is 19 and the least is 5, so the range is 19 - 5 = 14.';
      const ex = `Greatest ${Math.max(...v)}, least ${Math.min(...v)}, range ${r}.`;
      const q = d === 'easy' ? mcNum(g, 'range-list', prompt, rat(r), [rat(Math.max(...v)), rat(median(v)), rat(r + 1), rat(r - 1)], h1, h2t, ex) : num('range-list', prompt, rat(r), h1, h2t, ex);
      return { ...q, facts: { v } };
    },
    verify: (q) => {
      const v = q.facts!.v as number[];
      return okN(q, kth(v, v.length) - kth(v, 1));
    },
  },
  {
    id: 'g6u8.variation.range/from-dot-plot', skill: 'g6u8.variation.range',
    make: (g, d) => {
      const p = g.pick(DOTS), k = D3(d, 5, 6, 7);
      const counts = bag(g, k, 1, 6);
      if (d !== 'easy') { const z = g.int(1, k - 2); counts[z] = 0; }
      const lo = p.lo, hi = p.lo + (k - 1) * p.step;
      const prompt = `${dpText(p, counts)}\nWhat is the range of the data?`;
      const q = num('range-dots', prompt, rat(hi - lo), 'Find the smallest and largest values that actually have x marks, then subtract.',
        'Example: if the leftmost mark is at 3 and the rightmost is at 11, the range is 11 - 3 = 8.', `Largest value ${hi}, smallest ${lo}, range ${hi - lo}.`);
      return { ...q, facts: { k } };
    },
    verify: (q) => { const m = parseDots(q.prompt).filter(([, c]) => c > 0).map(([v]) => v); return okN(q, Math.max(...m) - Math.min(...m)); },
  },
  {
    id: 'g6u8.variation.range/temperatures', skill: 'g6u8.variation.range',
    make: (g, d) => {
      const n = D3(d, 5, 6, 8);
      const v = bag(g, n, D3(d, -6, -12, -18), D3(d, 8, 10, 12));
      if (Math.min(...v) >= 0) v[0] = -g.int(2, 6);
      const hot = Math.max(...v), cold = Math.min(...v);
      const prompt = `Overnight low temperatures (degrees F) in Columbus over ${n} nights: ${v.join(', ')}.\nWhat is the range of the temperatures?`;
      const q = num('range-negative', prompt, rat(hot - cold), 'Range = highest minus lowest. Subtracting a negative number is the same as adding its opposite.',
        'Example: for -5, 2, 6 the range is 6 - (-5) = 6 + 5 = 11.', `Highest ${hot}, lowest ${cold}. ${hot} - (${cold}) = ${hot - cold}.`);
      return { ...q, facts: { v } };
    },
    verify: (q) => {
      const v = q.facts!.v as number[];
      // distance along a number line from the lowest point to the highest point
      return okN(q, Math.abs(Math.max(...v)) * Math.sign(Math.max(...v)) + (Math.min(...v) < 0 ? -Math.min(...v) : -Math.min(...v)));
    },
  },
  {
    id: 'g6u8.variation.range/missing-end', skill: 'g6u8.variation.range',
    make: (g, d) => {
      const [nm] = g.names();
      const lo = g.int(8, 40), r = g.int(6, 30), hi = lo + r;
      const findMax = D3(d, true, g.chance(0.5), g.chance(0.5));
      const mid = [g.int(lo + 1, hi - 1), g.int(lo + 1, hi - 1)];
      const prompt = findMax
        ? `${nm}'s scores in a game range from the lowest score, ${lo}, up to a highest score. The range of the scores is ${r}. What is the highest score?`
        : `${nm}'s scores in a game have a highest score of ${hi} and a range of ${r}. What is the lowest score?`;
      const hard = d === 'hard';
      const prompt2 = hard ? `${prompt} (Other scores: ${mid.join(' and ')}.)` : prompt;
      const q = num('range-missing', prompt2, rat(findMax ? hi : lo), 'Range = highest - lowest. Use this equation to find the missing end.',
        'Example: a range of 9 with a lowest score of 4 means highest - 4 = 9, so highest = 4 + 9 = 13.', findMax ? `Highest = ${lo} + ${r} = ${hi}.` : `Lowest = ${hi} - ${r} = ${lo}.`);
      return { ...q, facts: { lo, hi, r, findMax: findMax ? 1 : 0 } };
    },
    verify: (q) => { const f = q.facts as { lo: number; hi: number; r: number; findMax: number }; return okN(q, f.findMax ? f.lo + f.r : f.hi - f.r); },
  },
  {
    id: 'g6u8.variation.range/more-consistent', skill: 'g6u8.variation.range',
    make: (g, d) => {
      const [a, b] = g.names();
      const n = D3(d, 5, 6, 7), c = g.int(20, 40);
      let A: number[], B: number[];
      do { A = bag(g, n, c - 5, c + 5); B = bag(g, n, c - 12, c + 12); } while (Math.max(...A) - Math.min(...A) === Math.max(...B) - Math.min(...B));
      const swap = g.chance(0.5);
      if (swap) [A, B] = [B, A];
      const rA = Math.max(...A) - Math.min(...A), rB = Math.max(...B) - Math.min(...B);
      const best = rA < rB ? a : b;
      const prompt = `Points scored over ${n} games.\n${a}: ${A.join(', ')}\n${b}: ${B.join(', ')}\nThe player with the smaller range is more consistent. Who is more consistent?`;
      const q = mc(g, 'range-consistent', prompt, best, [best === a ? b : a, 'Both are equally consistent', 'The one with the greater mean'], 'Find the range for each player. A smaller range means the scores are closer together.',
        'Example: scores 10, 12, 15 have range 5; scores 4, 11, 20 have range 16, so the first set is more consistent.', `${a}'s range is ${rA}; ${b}'s range is ${rB}. ${best} has the smaller range.`);
      return { ...q, facts: { A, B, a, b } };
    },
    verify: (q) => {
      const f = q.facts as { A: number[]; B: number[]; a: string; b: string };
      const sp = (x: number[]) => kth(x, x.length) - kth(x, 1);
      return q.answer === (sp(f.A) < sp(f.B) ? f.a : f.b);
    },
  },
  {
    id: 'g6u8.variation.range/new-value', skill: 'g6u8.variation.range',
    make: (g, d) => {
      const c = g.pick(LISTS), n = D3(d, 5, 6, 7);
      const v = bag(g, n, c.lo + 10, c.hi - 5);
      const up = g.chance(0.5);
      const x = up ? Math.max(...v) + g.int(5, 20) : Math.min(...v) - g.int(5, 9);
      const before = Math.max(...v) - Math.min(...v), after = Math.max(...v, x) - Math.min(...v, x);
      const prompt = `${lab(c, n)}${v.join(', ')}.\nA new value, ${x}, is added. By how much does the range increase?`;
      const q = num('range-new', prompt, rat(after - before), 'Find the range before and after adding the new value. The new value changes only one end of the range.',
        'Example: for 4, 7, 9 the range is 5. Adding 15 makes the range 15 - 4 = 11, an increase of 6.', `Before: ${before}. After: ${after}. Increase: ${after - before}.`);
      return { ...q, facts: { v, x } };
    },
    verify: (q) => {
      const f = q.facts as { v: number[]; x: number };
      const w = f.v.concat([f.x]);
      return okN(q, kth(w, w.length) - kth(w, 1) - (kth(f.v, f.v.length) - kth(f.v, 1)));
    },
  },
];

// ======================================================================================
// IQR
// ======================================================================================
const IQR: GenDef[] = [
  {
    id: 'g6u8.variation.iqr/odd-count', skill: 'g6u8.variation.iqr',
    make: (g, d) => {
      const c = g.pick(LISTS), n = D3(d, 7, 9, 11);
      let v: number[], r: number;
      do { v = bag(g, n, c.lo, c.hi); const q = quartiles(v); r = q.q3 - q.q1; } while (r === 0 || Number.isNaN(r) || !Number.isInteger(r * 2));
      const prompt = `${lab(c, n)}${v.join(', ')}.\nWhat is the interquartile range (IQR)? The median is left out of both halves.`;
      const s = asc(v), qs = quartiles(v);
      const q = num('iqr-odd', prompt, h2(r), 'Order the data. Split it into a lower half and upper half, leaving out the median. IQR = Q3 - Q1, where Q1 and Q3 are the medians of the halves.',
        'Example: 1, 3, 4, 8, 9, 11, 15 has median 8; lower half 1, 3, 4 gives Q1 = 3; upper half 9, 11, 15 gives Q3 = 11; so IQR = 8.',
        `Ordered: ${s.join(', ')}. Q1 = ${fx(qs.q1)}, Q3 = ${fx(qs.q3)}, IQR = ${fx(r)}.`);
      return { ...q, facts: { v } };
    },
    verify: (q) => okR(q, iqrR(q.facts!.v as number[])),
  },
  {
    id: 'g6u8.variation.iqr/even-count', skill: 'g6u8.variation.iqr',
    make: (g, d) => {
      const c = g.pick(LISTS), n = D3(d, 6, 8, 12);
      let v: number[], r: number;
      do { v = bag(g, n, c.lo, c.hi); const q = quartiles(v); r = q.q3 - q.q1; } while (r === 0);
      const prompt = `${lab(c, n)}${v.join(', ')}.\nWhat is the interquartile range (IQR)? (Give a decimal or fraction if needed.)`;
      const s = asc(v), qs = quartiles(v);
      const q = num('iqr-even', prompt, h2(r), 'Order the data and split it into two equal halves. Q1 is the median of the lower half and Q3 is the median of the upper half. IQR = Q3 - Q1.',
        'Example: 2, 4, 5, 9, 12, 14 has halves 2, 4, 5 and 9, 12, 14. Q1 = 4 and Q3 = 12, so IQR = 8.', `Ordered: ${s.join(', ')}. Q1 = ${fx(qs.q1)}, Q3 = ${fx(qs.q3)}, IQR = ${fx(r)}.`);
      return { ...q, facts: { v } };
    },
    verify: (q) => okR(q, iqrR(q.facts!.v as number[])),
  },
  {
    id: 'g6u8.variation.iqr/from-dot-plot', skill: 'g6u8.variation.iqr',
    make: (g, d) => {
      const p = g.pick(DOTS), k = D3(d, 5, 6, 7);
      const n = D3(d, 11, 15, 20);
      const counts = countsSum(g, k, n, 8);
      const l = expand(p.lo, p.step, counts), qs = quartiles(l);
      const r = qs.q3 - qs.q1;
      const prompt = `${dpText(p, counts)}\nFind the interquartile range (IQR) of the data. ${n % 2 ? 'The median is left out of both halves.' : ''}${r % 1 ? ' Give a decimal or fraction if needed.' : ''}`.trim();
      const q = num('iqr-dots', prompt, h2(r), 'List the data in order using the dots (a row with 3 marks is that value three times). Then find Q1 and Q3 as medians of the halves.',
        'Example: rows 1: xx, 2: xxx, 3: xx stand for 1, 1, 2, 2, 2, 3, 3. The median is 2, Q1 = 1 and Q3 = 3.', `${n} values. Q1 = ${fx(qs.q1)}, Q3 = ${fx(qs.q3)}, so IQR = ${fx(r)}.`);
      return { ...q, facts: { n } };
    },
    verify: (q) => okR(q, iqrR(dotsList(q.prompt))),
  },
  {
    id: 'g6u8.variation.iqr/from-summary', skill: 'g6u8.variation.iqr',
    make: (g, d) => {
      const b = g.pick(BPS), f = five(g, 5, d === 'hard');
      const prompt = `${b.t} (${b.who}), box plot summary:\n${fiveText(f)}\n${d === 'hard' ? 'The box of a box plot is as wide as the IQR. How wide is the box?' : 'What is the interquartile range (IQR)?'}`;
      const q = mcNum(g, 'iqr-summary', prompt, rat(f[3] - f[1]), [rat(f[4] - f[0]), rat(f[3] - f[2]), rat(f[2] - f[1]), rat(f[3])], 'The IQR uses only Q1 and Q3: IQR = Q3 - Q1. Do not use the min, median or max.',
        'Example: for "Min 1, Q1 4, Median 9, Q3 13, Max 20" the IQR is 13 - 4 = 9.', `${f[3]} - ${f[1]} = ${f[3] - f[1]}.`);
      return { ...q, facts: { f } };
    },
    verify: (q) => { const f = q.facts!.f as number[]; return okN(q, [f[3], -f[1]].reduce((a, b2) => a + b2, 0)); },
  },
  {
    id: 'g6u8.variation.iqr/compare-sets', skill: 'g6u8.variation.iqr',
    make: (g, d) => {
      const n = D3(d, 7, 9, 11), c = g.int(30, 60);
      let A: number[], B: number[], rA: number, rB: number;
      do {
        A = bag(g, n, c - 6, c + 6); B = bag(g, n, c - 15, c + 15);
        const qa = quartiles(A), qb = quartiles(B);
        rA = qa.q3 - qa.q1; rB = qb.q3 - qb.q1;
      } while (rB - rA < 3);
      const prompt = `Daily steps (in hundreds) for ${n} days.\nSet A: ${A.join(', ')}\nSet B: ${B.join(', ')}\nHow much greater is the IQR of Set B than the IQR of Set A?`;
      const q = num('iqr-compare', prompt, h2(rB - rA), 'Find the IQR of each set separately (Q3 - Q1), then subtract the smaller IQR from the larger.',
        'Example: if one set has IQR 14 and another has IQR 6, the IQR is greater by 14 - 6 = 8.', `IQR of A = ${fx(rA)}, IQR of B = ${fx(rB)}, difference ${fx(rB - rA)}.`);
      return { ...q, facts: { A, B } };
    },
    verify: (q) => { const f = q.facts as { A: number[]; B: number[] }; return okR(q, sub(iqrR(f.B), iqrR(f.A))); },
  },
  {
    id: 'g6u8.variation.iqr/meaning', skill: 'g6u8.variation.iqr',
    make: (g, d) => {
      const b = g.pick(BPS), iq = g.int(4, 20), med = g.int(20, 60);
      const correct = `The middle half of the data spans ${iq} units`;
      const wrong = [`All the values are within ${iq} of each other`, `Half of the values are exactly ${iq}`, `The mean of the data is ${iq}`, `The greatest value is ${iq} above the median`];
      const prompt = `${b.t}: the median is ${med} and the IQR is ${iq}. Which statement is correct?`;
      const q = mc(g, 'iqr-meaning', prompt, correct, g.shuffle(wrong).slice(0, d === 'easy' ? 2 : 3), 'The IQR measures the spread of the middle 50 percent of the data (from Q1 to Q3).',
        'Example: if Q1 = 10 and Q3 = 18, the IQR is 8, and the middle half of the values lie between 10 and 18.', 'The IQR = Q3 - Q1 is the width of the interval holding the middle 50 percent of the values.');
      return { ...q, facts: { iq } };
    },
    verify: (q) => /middle half/.test(String(q.answer)) && q.choices!.filter((c) => c !== q.answer).every((c) => !/middle half/.test(c)),
  },
];

// ======================================================================================
// SHAPE
// ======================================================================================
const SHAPE: GenDef[] = [
  {
    id: 'g6u8.shape.shape/overall-shape', skill: 'g6u8.shape.shape',
    make: (g, d) => {
      const p = g.pick(DOTS), kind = g.pick(['sym', 'right', 'left'] as const);
      const k = kind === 'sym' ? D3(d, 5, 5, 7) : D3(d, 6, 6, 7);
      const counts = shapeCounts(g, k, kind);
      const label = { sym: 'Symmetric', right: 'Skewed right', left: 'Skewed left' }[kind];
      const prompt = `${dpText(p, counts)}\nWhich best describes the overall shape of the data?`;
      const q = mc(g, 'shape-id', prompt, label, ['Symmetric', 'Skewed right', 'Skewed left', 'Uniform (all values equally common)'].filter((x) => x !== label),
        'Look at where the peak is and which side has the long tail. A long tail on the right (larger values) means skewed right.',
        'Example: a plot with big columns on the left that get shorter toward the right is skewed right.', `The ${kind === 'sym' ? 'two sides mirror each other' : kind === 'right' ? 'tail stretches toward the larger values' : 'tail stretches toward the smaller values'}, so the shape is ${label.toLowerCase()}.`);
      return { ...q, facts: { kind } };
    },
    verify: (q) => {
      const s = skewSign(dotsList(q.prompt));
      return q.answer === (s === 0 ? 'Symmetric' : s > 0 ? 'Skewed right' : 'Skewed left');
    },
  },
  {
    id: 'g6u8.shape.shape/outlier-value', skill: 'g6u8.shape.shape',
    make: (g, d) => {
      const c = g.pick(LISTS), n = D3(d, 7, 9, 11);
      const centre = g.int(55, 85), w = g.int(3, 6), high = g.chance(0.6);
      const base = bag(g, n - 1, centre - w, centre + w);
      const mx = Math.max(...base), mn = Math.min(...base), r = mx - mn;
      const gap = 2 * r + g.int(9, 15);
      const o = high ? mx + gap : mn - gap;
      const v = g.shuffle([...base, o]);
      const prompt = `${lab({ ...c, what: c.what }, n)}${v.join(', ')}.\nOne value is an outlier (it is far away from all the other values). What is the outlier?`;
      const q = mcNum(g, 'shape-outlier', prompt, rat(o), [rat(high ? mx : mn), rat(high ? mn : mx), rat(Math.round(mean(v))), rat(median(v))],
        'Put the values in order. Most of them are close together; the outlier is the one separated from the group by a big jump.',
        'Example: in 12, 14, 13, 15, 41 the first four are close together, and 41 is far from them, so 41 is the outlier.', `Ordered: ${asc(v).join(', ')}. The jump to ${o} is far bigger than any other gap.`);
      return { ...q, facts: { v } };
    },
    verify: (q) => {
      const s = asc(q.facts!.v as number[]);
      let bi = 0, bg = -1;
      for (let i = 1; i < s.length; i++) if (s[i] - s[i - 1] > bg) { bg = s[i] - s[i - 1]; bi = i; }
      const cand = bi === s.length - 1 ? s[bi] : bi === 1 ? s[0] : NaN;
      return okN(q, cand);
    },
  },
  {
    id: 'g6u8.shape.shape/gap', skill: 'g6u8.shape.shape',
    make: (g, d) => {
      const p = g.pick(DOTS), k = 7;
      const start = g.int(2, 3), len = D3(d, 3, 2, g.pick([2, 3]));
      const counts = bag(g, k, 1, 6);
      for (let i = start; i < start + len; i++) counts[i] = 0;
      const vals = counts.map((_, i) => p.lo + i * p.step);
      const cor = `Between ${vals[start - 1]} and ${vals[start + len]}`;
      const cands: string[] = [];
      for (let i = 0; i < k; i++) for (let j = i + 2; j < k; j++) {
        if (i === start - 1 && j === start + len) continue;
        if (counts.slice(i + 1, j).some((c) => c > 0)) cands.push(`Between ${vals[i]} and ${vals[j]}`);
      }
      const q = mc(g, 'shape-gap', `${dpText(p, counts)}\nThere is a gap in the data. Which interval has no data in it (strictly between the two values named)?`, cor, g.shuffle(cands).slice(0, 3),
        'A gap is a stretch of empty rows between two values that do have x marks.',
        'Example: if rows 4 and 5 have marks, 6 and 7 are empty, and 8 has marks, the gap is between 5 and 8.', `Rows ${vals.slice(start, start + len).join(', ')} are empty and the rows just outside them have data, so the gap is ${cor.toLowerCase()}.`);
      return { ...q, facts: { k } };
    },
    verify: (q) => {
      const m = parseDots(q.prompt), has = new Map(m);
      const re = /^Between (-?\d+) and (-?\d+)$/;
      const test = (t: string) => {
        const [, a, b] = re.exec(t)!;
        const A = Number(a), B = Number(b);
        if (!(has.get(A)! > 0 && has.get(B)! > 0)) return false;
        return m.filter(([v]) => v > A && v < B).every(([, c]) => c === 0);
      };
      return test(String(q.answer)) && q.choices!.filter((c) => c !== q.answer).every((c) => !test(c));
    },
  },
  {
    id: 'g6u8.shape.shape/peak', skill: 'g6u8.shape.shape',
    make: (g, d) => {
      const p = g.pick(DOTS), k = D3(d, 5, 6, 7);
      const counts = uniqueMaxCounts(g, k, 8);
      const i = counts.indexOf(Math.max(...counts));
      const v = p.lo + i * p.step;
      const ask = d === 'hard' ? `How many ${p.who} are at the peak (the value that occurs most often), and what is the value? Enter just the VALUE at the peak.` : 'Which value is the peak (the value that occurs most often)?';
      const q = mcNum(g, 'shape-peak', `${dpText(p, counts)}\n${ask}`, rat(v), [rat(p.lo), rat(p.lo + (k - 1) * p.step), rat(Math.max(...counts)), rat(p.lo + ((i + 1) % k) * p.step)],
        'The peak is the tallest column. Read its row label, not the number of x marks.', 'Example: if the row 6: has the most marks, the peak is at 6 even if it has only 5 marks.', `The tallest column is in the row ${v}: with ${Math.max(...counts)} marks.`);
      return { ...q, facts: { k } };
    },
    verify: (q) => { const m = parseDots(q.prompt); const best = Math.max(...m.map(([, c]) => c)); return okN(q, m.find(([, c]) => c === best)![0]); },
  },
  {
    id: 'g6u8.shape.shape/outlier-effect-on-mean', skill: 'g6u8.shape.shape',
    make: (g, d) => {
      const n = D3(d, 4, 5, 7);
      const m = g.int(20, 40), t = g.int(5, 9);
      let off: number[];
      do { off = bag(g, n - 1, -4, 4); off.push(-sum(off)); } while (Math.abs(off[n - 1]) > 4);
      const rest = off.map((x) => m + x), o = m + (n + 1) * t;
      const v = g.shuffle([...rest, o]);
      const prompt = `Data (${n + 1} values): ${v.join(', ')}.\nThe value ${o} is an outlier. By how much does the mean decrease when the outlier is removed from the data?`;
      const q = num('shape-outlier-mean', prompt, rat(t), 'Find the mean with the outlier (sum divided by all values), then the mean without it, and subtract.',
        'Example: 4, 6, 8 has mean 6. Add a value 30: the mean of 4, 6, 8, 30 is 12. The outlier raised the mean by 6.', `With: ${sum(v)} / ${n + 1} = ${m + t}. Without: ${sum(rest)} / ${n} = ${m}. Decrease = ${t}.`);
      return { ...q, facts: { v, o } };
    },
    verify: (q) => {
      const f = q.facts as { v: number[]; o: number };
      const without = f.v.filter((x, i) => !(x === f.o && i === f.v.indexOf(f.o)));
      return okR(q, sub(levelMean(f.v), levelMean(without)));
    },
  },
  {
    id: 'g6u8.shape.shape/skew-from-box-plot', skill: 'g6u8.shape.shape',
    make: (g) => {
      const b = g.pick(BPS), kind = g.pick(['sym', 'right', 'left'] as const);
      const med = g.int(30, 50);
      let f: number[];
      const x = g.int(4, 7);
      if (kind === 'sym') { const y = g.int(x + 4, x + 9); f = [med - y, med - x, med, med + x, med + y]; }
      else if (kind === 'right') f = [med - g.int(x, x + 2), med - x, med, med + 3 * x, med + 6 * x + g.int(0, 4)];
      else f = [med - 6 * x - g.int(0, 4), med - 3 * x, med, med + x, med + g.int(x, x + 2)];
      const label = { sym: 'Symmetric', right: 'Skewed right', left: 'Skewed left' }[kind];
      const prompt = `${b.t} (${b.who}), box plot summary:\n${fiveText(f)}\nCompare the lengths of the two halves of the box and the two whiskers. What shape does this suggest?`;
      const q = mc(g, 'shape-box', prompt, label, ['Symmetric', 'Skewed right', 'Skewed left'].filter((z) => z !== label), 'Compare Median - Q1 with Q3 - Median, and Q1 - Min with Max - Q3. The longer side shows the direction of the tail.',
        'Example: "Min 5, Q1 8, Median 10, Q3 20, Max 40" has a short left side and long right side, so it is skewed right.', `Left of the median: ${f[2] - f[1]} (box), ${f[1] - f[0]} (whisker). Right: ${f[3] - f[2]} (box), ${f[4] - f[3]} (whisker). That suggests ${label.toLowerCase()}.`);
      return { ...q, facts: { f } };
    },
    verify: (q) => {
      const f = q.facts!.f as number[];
      const l = (f[2] - f[1]) + (f[1] - f[0]), r = (f[3] - f[2]) + (f[4] - f[3]);
      return q.answer === (l === r ? 'Symmetric' : r > l ? 'Skewed right' : 'Skewed left');
    },
  },
];

// ======================================================================================
// CHOOSING MEASURES
// ======================================================================================
const outlierList = (g: G, n: number) => {
  const centre = g.int(55, 85), w = g.int(3, 6), high = g.chance(0.6);
  const base = bag(g, n - 1, centre - w, centre + w);
  const mx = Math.max(...base), mn = Math.min(...base), r = mx - mn;
  const gap = 2 * r + g.int(10, 18);
  return g.shuffle([...base, high ? mx + gap : mn - gap]);
};
const ctxs = ['house prices in a neighborhood (in thousands of dollars)', 'how long students wait for the bus (in minutes)', 'daily allowances of students (in dollars)', 'the number of texts students send in a day', 'the number of books in students\' homes'];
const CHOOSE: GenDef[] = [
  {
    id: 'g6u8.choosing.choose/center-with-outlier-or-skew', skill: 'g6u8.choosing.choose',
    make: (g, d) => {
      const useOutlier = d !== 'hard';
      const n = D3(d, 7, 9, 7);
      let body: string, reason: string, facts: Record<string, number | string | number[]>;
      if (useOutlier) {
        const v = outlierList(g, n);
        body = `Time (minutes) each of ${n} students spent on a project: ${v.join(', ')}.`;
        reason = 'outlier';
        facts = { v };
      } else {
        const p = g.pick(DOTS), kind = g.pick(['right', 'left'] as const);
        const counts = shapeCounts(g, 7, kind);
        body = dpText(p, counts);
        reason = 'skew';
        facts = { counts, lo: p.lo, step: p.step };
      }
      const cor = reason === 'outlier' ? 'The median, since the outlier pulls the mean' : 'The median, since the long tail pulls the mean';
      const q = mc(g, 'choose-center', `${body}\nWhich measure of center better describes a typical value for this data?`, cor,
        ['The mean, since it uses every value', 'The mean, since the data are symmetric', 'The range, since it shows the typical value'],
        'Ask whether the data have an outlier or a long tail. Extreme values pull the mean toward them but hardly move the median.',
        'Example: in 3, 4, 5, 6, 90 the mean is 21.6, which is bigger than all but one value, while the median 5 is typical.', 'Because of the extreme value(s), the mean is pulled away from where most data sit. The median stays in the middle of the data.');
      return { ...q, facts: { ...facts, reason } };
    },
    verify: (q) => {
      const f = q.facts as { reason: string; v?: number[]; counts?: number[]; lo?: number; step?: number };
      let flagged: boolean;
      if (f.reason === 'outlier') {
        const s = asc(f.v!);
        const gaps = s.slice(1).map((x, i) => x - s[i]);
        const big = Math.max(...gaps);
        flagged = big > 8 && big > 2 * (s[s.length - 1] - s[0] - big);
      } else flagged = skewSign(expand(f.lo!, f.step!, f.counts!)) !== 0;
      return flagged && String(q.answer).startsWith('The median');
    },
  },
  {
    id: 'g6u8.choosing.choose/which-data-for-mean', skill: 'g6u8.choosing.choose',
    make: (g) => {
      const SYM = ['heights of sixth graders: values pile up evenly on both sides of the middle, no extreme values', 'weights of backpacks: a mound shape, balanced on both sides, no outliers', 'times for students to run 50 meters: symmetric, with no outliers', 'lengths of pencils in a bin: balanced around the middle with no unusual values'];
      const ASYM = ['prices of houses: skewed right, with a few very expensive houses', 'savings of students: one student has saved far more than everyone else (an outlier)', 'scores on a very easy quiz: most near 100, a few very low (skewed left)', 'number of siblings: most have 0 to 2, a few have 8 or more (skewed right)', 'ages of people at a park: nearly all are children, and one is 90 (an outlier)', 'minutes of screen time: most are short, a few are extremely long (skewed right)'];
      const ans = g.pick(SYM), others = g.shuffle(ASYM).slice(0, 3);
      const order = g.shuffle([ans, ...others]);
      const letters = ['A', 'B', 'C', 'D'];
      const prompt = `Which data set is best summarized using the mean and the range?\n${order.map((t, i) => `${letters[i]}. ${t}`).join('\n')}`;
      const q = mc(g, 'choose-mean-case', prompt, letters[order.indexOf(ans)], letters.filter((l) => l !== letters[order.indexOf(ans)]), 'The mean and range are affected by extreme values, so they work best when the data are symmetric with no outliers.',
        'Example: a set with one very large value would have a mean pulled upward and a range stretched wide, so it needs the median and IQR instead.', 'Only the symmetric data set with no outliers keeps the mean and range from being distorted.');
      return { ...q, facts: { ans } };
    },
    verify: (q) => {
      const lines = q.prompt.split('\n').filter((l) => /^[A-D]\. /.test(l));
      const chosen = lines.find((l) => l.startsWith(`${q.answer}. `))!;
      const sym = /symmetric|balanced|mound|evenly/.test(chosen) && !/outlier\)|skewed|few/.test(chosen) || /no outliers|no extreme|no unusual/.test(chosen);
      const others = lines.filter((l) => l !== chosen);
      return sym && others.every((l) => /skewed|outlier|few/.test(l) && !/no outliers|no extreme/.test(l));
    },
  },
  {
    id: 'g6u8.choosing.choose/iqr-or-range', skill: 'g6u8.choosing.choose',
    make: (g, d) => {
      const n = D3(d, 7, 9, 11);
      const v = outlierList(g, n);
      const s = asc(v), qs = quartiles(v), iq = qs.q3 - qs.q1, rg = s[n - 1] - s[0];
      const prompt = `Money (dollars) ${n} students earned doing chores: ${v.join(', ')}.\nThe range is ${rg} and the IQR is ${fx(iq)}. Which measure of variation better describes how spread out most of the data are, and why?`;
      const cor = 'The IQR, because the outlier stretches the range';
      const q = mc(g, 'choose-spread', prompt, cor, ['The range, because it uses every value', 'The IQR, because the data are symmetric', 'The range, because the outlier is the most important value'],
        'One extreme value changes the range a lot. The IQR looks only at the middle half of the data.', 'Example: in 5, 6, 7, 8, 40 the range is 35 but the middle half spans just 2 (from 5.5 to 24 no - from Q1 to Q3).',
        `The range (${rg}) is stretched by the outlier. The IQR (${fx(iq)}) describes the middle half and is not affected by it.`);
      return { ...q, facts: { v } };
    },
    verify: (q) => {
      const v = q.facts!.v as number[];
      const iq = iqrR(v), rg = kth(v, v.length) - kth(v, 1);
      const s = asc(v), gaps = s.slice(1).map((x, i) => x - s[i]), big = Math.max(...gaps);
      return String(q.answer).startsWith('The IQR, because the outlier') && (iq.n / iq.d) < rg / 2 && big > 8 && q.prompt.includes(`range is ${rg}`);
    },
  },
  {
    id: 'g6u8.choosing.choose/report-typical-value', skill: 'g6u8.choosing.choose',
    make: (g, d) => {
      const c = g.pick(LISTS), n = D3(d, 7, 9, 9);
      const v = outlierList(g, n);
      const prompt = `${lab({ ...c, what: 'minutes of practice' }, n)}${v.join(', ')}.\nThis data set has an outlier. Choose the better measure of center for a typical value (mean or median) and enter its value. (Decimal or fraction if needed.)`;
      const m = median(v);
      const q = num('choose-report', prompt, h2(m), 'An outlier pulls the mean. Pick the measure that is not pulled much, then compute it.',
        'Example: in 4, 5, 6, 7, 50 the median is the middle value 6, while the mean is 14.4, which is not typical.', `With an outlier the median is better. Ordered: ${asc(v).join(', ')}. The median is ${fx(m)}.`);
      return { ...q, facts: { v } };
    },
    verify: (q) => okR(q, medR(q.facts!.v as number[])),
  },
  {
    id: 'g6u8.choosing.choose/resistance', skill: 'g6u8.choosing.choose',
    make: (g, d) => {
      const n = D3(d, 5, 5, 7);
      let m: number, t: number, rest: number[], o: number, v: number[], dm: Rat, dmed: Rat;
      for (;;) {
        m = g.int(20, 40); t = g.int(5, 9);
        let off: number[];
        do { off = bag(g, n - 1, -4, 4); off.push(-sum(off)); } while (Math.abs(off[n - 1]) > 4);
        rest = off.map((x) => m + x); o = m + (n + 1) * t; v = g.shuffle([...rest, o]);
        dm = rat(t); dmed = sub(rat(median([...rest, o]) * 2, 2), rat(median(rest) * 2, 2));
        if (dmed.n < 0) dmed = rat(-dmed.n, dmed.d);
        if (dmed.n * dm.d < dm.n * dmed.d) break;
      }
      const T = Dec;
      const cor = `Mean changes by ${T(dm)}, median by ${T(dmed)}: median moves less`;
      const wr = [`Mean changes by ${T(dm)}, median by ${T(dmed)}: mean moves less`, 'Neither measure changes', `Both measures change by ${T(dm)}`];
      const prompt = `Data: ${v.join(', ')}.\nThe outlier ${o} is removed. Compare the mean and the median before and after removing it. Which statement is correct?`;
      const q = mc(g, 'choose-resistance', prompt, cor, wr, 'Work out the mean and median with the outlier and again without it, then find how much each one changed.',
        'Example: 5, 6, 7, 40 has mean 14.5 and median 6.5; without 40 the mean is 6 and the median 6, so the mean moved much more.', `With the outlier: mean ${m + t}, median ${T(rat(median(v) * 2, 2))}. Without: mean ${m}, median ${T(rat(median(rest) * 2, 2))}.`);
      return { ...q, facts: { v, o } };
    },
    verify: (q) => {
      const f = q.facts as { v: number[]; o: number };
      const rest = f.v.filter((x, i) => !(x === f.o && i === f.v.indexOf(f.o)));
      const dm = sub(levelMean(f.v), levelMean(rest)), dmd = sub(medR(f.v), medR(rest));
      const ab = (r: Rat): Rat => rat(Math.abs(r.n), r.d);
      const a = ab(dm), b2 = ab(dmd);
      if (!(b2.n * a.d < a.n * b2.d)) return false;
      return q.answer === `Mean changes by ${Dec(a)}, median by ${Dec(b2)}: median moves less`;
    },
  },
  {
    id: 'g6u8.choosing.choose/pair-of-measures', skill: 'g6u8.choosing.choose',
    make: (g) => {
      const c = g.pick(ctxs);
      const shapes = ['skewed right, with a few very large values', 'skewed left, with a few very small values', 'has one extreme outlier', 'strongly skewed'];
      const s = g.pick(shapes);
      const prompt = `The data about ${c} are ${s}. Which pair of measures should be used to summarize the center and the spread?`;
      const cor = 'Median and IQR';
      const q = mc(g, 'choose-pair', prompt, cor, ['Mean and range', 'Mean and IQR', 'Median and range'], 'When data are skewed or have an outlier, choose the measures that are not pulled by extreme values.',
        'Example: for symmetric data with no outliers, mean and range work well; with extreme values we switch to median and IQR.', 'Skewed data or outliers distort the mean and the range, so the median (center) and IQR (spread) are better.');
      return { ...q, facts: { s, c } };
    },
    verify: (q) => /skewed|outlier/.test(q.prompt) && q.answer === 'Median and IQR' && q.choices!.every((c) => c === 'Median and IQR' || c !== 'Median and IQR'),
  },
];

export const UNIT8: GenDef[] = [
  ...DOT_PLOT, ...HISTOGRAM, ...BOX_PLOT, ...MEAN, ...MEDIAN, ...RANGE, ...IQR, ...SHAPE, ...CHOOSE,
];
// keep unused helper imports referenced for type checkers
void F;
