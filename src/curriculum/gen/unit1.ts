// Unit 1 (g6u1): ratios, rates and percents (6.RP.1-3). Original wording; all numbers are chosen so every answer is exact.
import { add, div, eq, gcd, mul, parseRational, rat, sub, type Rat } from '../rational';
import { Dec, F, mc, mcNum, money, num, type Diff, type G, type GQ } from './kit';
import type { GenDef } from './types';

const T = (id: string, make: GenDef['make'], verify: GenDef['verify'], diffs?: Diff[]): GenDef => ({ id, skill: id.split('/')[0], make, verify, ...(diffs ? { diffs } : {}) });
const W = (q: GQ, facts: GQ['facts']): GQ => ({ ...q, facts });
const lvl = <A,>(d: Diff, e: A, m: A, h: A): A => (d === 'easy' ? e : d === 'medium' ? m : h);
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const fx = (q: GQ) => q.facts as Record<string, any>;
const R = (n: number, dd = 1) => rat(n, dd);
const nums = (s: string): number[] => (s.match(/\d+(?:\.\d+)?/g) ?? []).map(Number);
const eqv = (x1: number, y1: number, x2: number, y2: number) => x1 * y2 === y1 * x2;
/** Two distinct coprime integers in [lo, hi]. */
function copr(g: G, lo: number, hi: number): [number, number] {
  for (;;) { const a = g.int(lo, hi), b = g.int(lo, hi); if (a !== b && gcd(a, b) === 1) return [a, b]; }
}
const pairVal = (s: string): Rat | null => { const m = /^(-?\d+)\/(\d+)$/.exec(s); return m ? rat(Number(m[1]), Number(m[2])) : null; };

// ============================== g6u1.ratios.language ==============================
const PAIRS: Array<[string, string]> = [['red marbles', 'blue marbles'], ['cats', 'dogs'], ['violins', 'cellos'], ['tulips', 'daisies'], ['sixth graders', 'seventh graders'], ['soccer balls', 'basketballs']];
const GROUPS: Array<[string, string, string, string]> = [['dogs', 'cats', 'rabbits', 'animals'], ['guitars', 'drums', 'flutes', 'instruments'], ['oak trees', 'maple trees', 'pine trees', 'trees'], ['sixth graders', 'seventh graders', 'eighth graders', 'students']];
const RECIPES: Array<[string, string]> = [['juice', 'soda'], ['flour', 'sugar'], ['red paint', 'white paint'], ['rice', 'water']];

const orderMatters = T('g6u1.ratios.language/order-matters', (g, d) => {
  const [X, Y] = g.pick(PAIRS);
  let a = 0, b = 0, correct: string, wrong: string[], ask: string, h2: string;
  if (d === 'easy') {
    do { a = g.int(2, 9); b = g.int(2, 9); } while (a === b);
    correct = `${a}:${b}`; wrong = [`${b}:${a}`, `${a}:${a + b}`, `${a + b}:${b}`];
    ask = `What is the ratio of ${X} to ${Y}?`; h2 = `The ratio of ${X} to ${Y} puts the number of ${X} first.`;
  } else {
    const m = g.int(2, 4); const [a0, b0] = copr(g, 1, 8); a = m * a0; b = m * b0;
    if (d === 'medium') { correct = `${a0}:${b0}`; wrong = [`${a}:${b}`, `${b0}:${a0}`, `${a0}:${a0 + b0}`]; ask = `What is the ratio of ${X} to ${Y} in simplest form?`; h2 = 'Divide both numbers by their greatest common factor.'; }
    else { correct = `${a0}:${a0 + b0}`; wrong = [`${a0}:${b0}`, `${b0}:${a0 + b0}`, `${a}:${a + b}`]; ask = `What is the ratio of ${X} to ALL the ${X.split(' ').pop() === Y.split(' ').pop() ? X.split(' ').pop() : 'items'} in simplest form?`; h2 = 'Find the total first. The whole is both groups together, then simplify.'; }
  }
  const q = mc(g, 'order-matters', `A box holds ${a} ${X} and ${b} ${Y}. ${ask}`, correct, wrong, 'Read the order of the words carefully: the first quantity named is the first number.', h2, `A ratio compares two quantities in a stated order. ${d === 'easy' ? '' : 'Simplify by dividing both terms by their greatest common factor. '}The correct ratio is ${correct}.`);
  return W(q, { a, b });
}, (q, d) => { const { a, b } = fx(q); const k = gcd(a, b); const exp = lvl(d, `${a}:${b}`, `${a / k}:${b / k}`, `${a / k}:${(a + b) / k}`); return q.answer === exp && !!q.choices?.includes(exp); });

const equalStatement = T('g6u1.ratios.language/equal-amounts', (g, d) => {
  const [X, Y] = g.pick(RECIPES);
  let a: number, b: number, shownA: number, shownB: number;
  if (d === 'hard') { const m = g.int(2, 3); [a, b] = copr(g, 1, 5); shownA = a * m; shownB = b * m; } else { [a, b] = copr(g, 1, lvl(d, 5, 8, 8)); shownA = a; shownB = b; }
  let k = lvl(d, g.int(2, 4), g.int(3, 6), g.int(5, 9));
  if (d === 'hard' && k % 2 === 0) k += 1;
  const fmt = (x: number, y: number) => `${x} cups of ${X} and ${y} cups of ${Y}`;
  const correct = fmt(k * a, k * b);
  const wrong = [fmt(k * a, b + (k - 1) * a), fmt(k * b, k * a), fmt(a, k * b)];
  const stem = d === 'hard' ? `The ratio of ${X} to ${Y} in a mixture is ${shownA} to ${shownB}.` : `A mixture uses ${shownA} cups of ${X} for every ${shownB} cups of ${Y}.`;
  const q = mc(g, 'equal-amounts', `${stem} Which amounts are in the same ratio?`, correct, wrong, 'Equivalent ratios come from multiplying BOTH quantities by the same number.', 'Adding the same amount to both quantities changes the ratio. Multiply instead.', `Multiplying both parts of ${shownA}:${shownB} by the same number keeps the ratio. Here both parts are scaled to ${k * a} and ${k * b}.`);
  return W(q, { a: shownA, b: shownB });
}, (q) => { const { a, b } = fx(q); const ok = (q.choices ?? []).filter((c) => { const [x, y] = nums(c); return eqv(x, y, a, b); }); return ok.length === 1 && ok[0] === q.answer; });

const trueStatement = T('g6u1.ratios.language/true-statement', (g, d) => {
  const [X, Y, Z, grp] = g.pick(GROUPS);
  let a = 0, b = 0, c = 0;
  do { a = g.int(2, lvl(d, 9, 12, 15)); b = g.int(2, lvl(d, 9, 12, 15)); c = g.int(2, 9); } while (a === b || (d === 'hard' && (a === b + c || c === a || c === b)));
  const st = (p: string, r: string, n1: number, n2: number) => `The ratio of ${p} to ${r} is ${n1} to ${n2}.`;
  let correct: string, wrong: string[], counts: string;
  if (d === 'easy') { counts = `A shelter has ${a} ${X} and ${b} ${Y}.`; correct = st(X, Y, a, b); wrong = [st(Y, X, a, b), st(X, `all ${grp}`, a, b), st(X, Y, a + b, b)]; }
  else if (d === 'medium') { counts = `A park has ${a} ${X} and ${b} ${Y}.`; correct = st(X, `all ${grp}`, a, a + b); wrong = [st(X, `all ${grp}`, a, b), st(X, Y, a, a + b), st(Y, `all ${grp}`, a, a + b)]; }
  else { counts = `A school group has ${a} ${X}, ${b} ${Y} and ${c} ${Z}.`; correct = st(X, `${Y} and ${Z} together`, a, b + c); wrong = [st(X, Y, a, b + c), st(X, `all ${grp}`, a, b + c), st(`${Y} and ${Z} together`, X, a, b + c)]; }
  const q = mc(g, 'true-statement', `${counts} Which statement is true?`, correct, wrong, 'Check which two quantities are being compared, and in what order.', 'A ratio of a part to the whole uses the total of every group as the second number.', `The statement "${correct}" matches the quantities and their order exactly.`);
  return W(q, { a, b, c, X, Y, Z, grp });
}, (q, d) => {
  const { a, b, c, X, Y, Z, grp } = fx(q);
  const qty: Record<string, number> = { [X]: a, [Y]: b, [`all ${grp}`]: d === 'hard' ? a + b + c : a + b };
  if (d === 'hard') { qty[Z] = c; qty[`${Y} and ${Z} together`] = b + c; }
  const truth = (s: string) => { const m = /^The ratio of (.+) to (.+) is (\d+) to (\d+)\.$/.exec(s); if (!m) return false; const p = qty[m[1]], r = qty[m[2]]; return p !== undefined && r !== undefined && p * Number(m[4]) === r * Number(m[3]); };
  const t = (q.choices ?? []).filter(truth); return t.length === 1 && t[0] === q.answer;
});

// ============================== g6u1.ratios.part-whole ==============================
const FRUIT: Array<[string, string, string]> = [['apples', 'bananas', 'oranges'], ['red beads', 'blue beads', 'green beads'], ['roses', 'tulips', 'lilies'], ['pencils', 'markers', 'crayons']];
const fractionOfWhole = T('g6u1.ratios.part-whole/fraction-of-whole', (g, d) => {
  const [X, Y, Z] = g.pick(FRUIT);
  const a = g.int(2, 9), b = g.int(2, 9), c = g.int(2, 9);
  if (d === 'easy') return W(num('fraction-of-whole', `A basket has ${a} ${X} and ${b} ${Y}. What fraction of the items are ${X}?`, rat(a, a + b), 'The whole is the total number of items in the basket.', 'Write part over whole: the ' + X + ' go on top, the total goes on the bottom.', `The basket has ${a + b} items in all, so the part-to-whole fraction is ${a} out of ${a + b}, simplified if possible.`), { a, b, c, k: 0 });
  if (d === 'medium') return W(num('fraction-of-whole', `The ratio of ${X} to ${Y} in a basket is ${a}:${b}. What fraction of the items are ${Y}?`, rat(b, a + b), 'Add the parts of the ratio to get the number of equal parts in the whole.', `${Y} make up ${b} of those equal parts. Write that part over the whole.`, `The ratio has ${a + b} equal parts altogether, and ${Y} take up ${b} of them.`), { a, b, c, k: 1 });
  return W(num('fraction-of-whole', `${X}, ${Y} and ${Z} are in the ratio ${a}:${b}:${c}. What fraction of the items are NOT ${X}?`, rat(b + c, a + b + c), 'Count all the equal parts in the ratio first.', `Items that are not ${X} are the ${Y} parts plus the ${Z} parts.`, `There are ${a + b + c} equal parts. The parts that are not ${X} number ${b + c}.`), { a, b, c, k: 2 });
}, (q) => { const { a, b, c, k } = fx(q); const whole = k === 2 ? a + b + c : a + b; const part = k === 0 ? a : k === 1 ? b : null; const exp = part !== null ? sub(R(1), rat(whole - part, whole)) : sub(R(1), rat(a, whole)); return eq(q.answer as Rat, exp); });

const findCount = T('g6u1.ratios.part-whole/find-count', (g, d) => {
  const [X, Y] = g.pick([['boys', 'girls'], ['cats', 'dogs'], ['fiction books', 'nonfiction books'], ['swimmers', 'runners']]);
  let a: number, b: number;
  if (d === 'hard') { [a, b] = copr(g, 1, 7); if (a > b) [a, b] = [b, a]; } else [a, b] = copr(g, 1, 8);
  const k = lvl(d, g.int(2, 8), g.int(2, 9), g.int(3, 9));
  if (d === 'easy') return W(num('find-count', `A club has ${k * (a + b)} members. The ratio of ${X} to ${Y} is ${a}:${b}. How many ${X} are in the club?`, R(k * a), 'Add the ratio parts to find how many equal groups there are.', 'Divide the total by the number of groups to get the size of one group.', `There are ${a + b} equal groups, each with ${k} members, so the ${X} number ${a} groups.`), { a, b, k, kind: 0, given: k * (a + b) });
  if (d === 'medium') return W(num('find-count', `The ratio of ${X} to ${Y} is ${a}:${b}. There are ${k * a} ${X}. How many members are there in all?`, R(k * (a + b)), `Use the ${X} to find how many members make one equal group.`, 'Then count all of the equal groups in the whole.', `${k * a} ${X} is ${a} groups, so each group has ${k}. There are ${a + b} groups, giving ${k * (a + b)} in all.`), { a, b, k, kind: 1, given: k * a });
  return W(num('find-count', `The ratio of ${X} to ${Y} is ${a}:${b}. There are ${k * (b - a)} more ${Y} than ${X}. How many are there in all?`, R(k * (a + b)), 'The difference between the two groups equals the difference between the ratio parts.', 'Find how many members each ratio part represents, then count all the parts.', `The difference ${b - a} parts equals ${k * (b - a)} members, so one part is ${k}. All ${a + b} parts make ${k * (a + b)}.`), { a, b, k, kind: 2, given: k * (b - a) });
}, (q) => { const { a, b, kind, given } = fx(q); const one = kind === 0 ? div(R(given), R(a + b)) : kind === 1 ? div(R(given), R(a)) : div(R(given), R(b - a)); return eq(q.answer as Rat, kind === 0 ? mul(one, R(a)) : mul(one, R(a + b))); });

const whichFraction = T('g6u1.ratios.part-whole/which-fraction', (g, d) => {
  const [X, Y, Z] = g.pick(FRUIT);
  const fr = (n: number, dd: number) => `${n}/${dd}`;
  let prompt: string, correct: string, wrong: string[], a: number, b: number, c = 0;
  if (d === 'easy') { [a, b] = copr(g, 1, 8); prompt = `The ratio of ${X} to ${Y} in a bag is ${a}:${b}. What fraction of the bag is ${Y}?`; correct = fr(b, a + b); wrong = [fr(b, a), fr(a, a + b), fr(a + b, b)]; }
  else { do { a = g.int(1, 7); b = g.int(1, 7); c = g.int(1, 7); } while (a === b || b === c || a === c); const tot = a + b + c;
    if (d === 'medium') { prompt = `${X}, ${Y} and ${Z} are in the ratio ${a}:${b}:${c}. What fraction of the items are ${Y}?`; correct = fr(b, tot); wrong = [fr(b, a + c), fr(b, a + b), fr(a, tot)]; }
    else { prompt = `${X}, ${Y} and ${Z} are in the ratio ${a}:${b}:${c}. What fraction of the items are ${X} or ${Y}?`; correct = fr(a + b, tot); wrong = [fr(a + b, c), fr(c, tot), fr(a + b, a + c)]; } }
  const ev = pairVal(correct) as Rat;
  const wr = wrong.filter((w) => { const v = pairVal(w) as Rat; return !eq(v, ev); });
  return W(mc(g, 'which-fraction', prompt, correct, wr, 'A part-to-whole fraction has the TOTAL of all parts on the bottom.', 'Add every part of the ratio to get the denominator, then count only the parts that match the question.', `The whole has ${correct.split('/')[1]} equal parts, and the group asked about is ${correct.split('/')[0]} of them.`), { a, b, c, d: lvl(d, 0, 1, 2) });
}, (q) => { const { a, b, c, d } = fx(q); const exp = d === 0 ? rat(b, a + b) : d === 1 ? rat(b, a + b + c) : rat(a + b, a + b + c); const hit = (q.choices ?? []).filter((s) => eq(pairVal(s) as Rat, exp)); return hit.length === 1 && hit[0] === q.answer; });

// ============================== g6u1.equivalent.equivalent ==============================
const missingTerm = T('g6u1.equivalent.equivalent/missing-term', (g, d) => {
  if (d === 'hard') { const m = g.int(2, 4); const [a0, b0] = copr(g, 1, 7); const n = (() => { let v = g.int(5, 12); while (v === m) v = g.int(5, 12); return v; })(); const a = m * a0, b = m * b0; return W(num('missing-term', `The ratios ${a}:${b} and ${n * a0}:__ are equivalent. What number goes in the blank?`, R(n * b0), 'Find the number you multiply or divide the first terms by to get from one to the other.', 'Simplify the first ratio, then scale it to match the new first term.', `Simplifying ${a}:${b} gives ${a0}:${b0}. Scaling by ${n} gives ${n * a0}:${n * b0}.`), { x1: a, y1: b, x2: n * a0 }); }
  const [a, b] = [g.int(1, 9), g.int(1, 9)]; const k = g.int(2, d === 'easy' ? 6 : 9); const form = d === 'easy' ? 0 : g.int(1, 3);
  if (form === 0) return W(num('missing-term', `The ratios ${a}:${b} and ${k * a}:__ are equivalent. What number goes in the blank?`, R(k * b), 'Equivalent ratios multiply both terms by the same number.', `Compare the first terms to see what number you multiplied by.`, `${a} was multiplied by ${k} to get ${k * a}, so ${b} must also be multiplied by ${k}.`), { x1: a, y1: b, x2: k * a });
  if (form === 1) return W(num('missing-term', `The ratios ${a}:${b} and __:${k * b} are equivalent. What number goes in the blank?`, R(k * a), 'Look at the second terms to see what number you multiplied by.', 'Use that same multiplier on the first term.', `${b} times ${k} is ${k * b}, so ${a} must be multiplied by ${k} as well.`), { x1: b, y1: a, x2: k * b });
  if (form === 2) return W(num('missing-term', `The ratios ${k * a}:${k * b} and ${a}:__ are equivalent. What number goes in the blank?`, R(b), 'Divide both terms of the larger ratio by the same number.', 'Find what the first term was divided by.', `${k * a} divided by ${k} is ${a}, so ${k * b} divided by ${k} is the missing term.`), { x1: k * a, y1: k * b, x2: a });
  return W(num('missing-term', `The ratios __:${k * a} and ${b}:${a} are equivalent. What number goes in the blank?`, R(k * b), 'Find how the second terms are related.', 'Multiply the first term of the smaller ratio by that same factor.', `${a} was multiplied by ${k} to get ${k * a}, so ${b} is also multiplied by ${k}.`), { x1: a, y1: b, x2: k * a });
}, (q) => { const { x1, y1, x2 } = fx(q); return eq(q.answer as Rat, div(mul(R(x2), R(y1)), R(x1))); });

const pickEquivalent = T('g6u1.equivalent.equivalent/pick-equivalent', (g, d) => {
  const [a0, b0] = copr(g, 1, 9);
  if (d === 'hard') {
    const ks = g.shuffle([2, 3, 4, 5, 6, 7]).slice(0, 3); const j = g.int(1, 3);
    const same = ks.map((k) => `${k * a0}:${k * b0}`); const odd = `${a0 + j}:${b0 + j}`;
    return W(mc(g, 'pick-equivalent', `Three of these ratios are equivalent to ${a0}:${b0}. Which one is NOT?`, odd, same, 'Test each ratio: is each term a multiple of the matching term in the original?', 'Adding the same number to both terms does not keep a ratio equivalent.', `${same.join(', ')} all come from multiplying both terms of ${a0}:${b0} by a whole number. ${odd} came from adding ${j}.`), { a: a0, b: b0 });
  }
  const m = d === 'medium' ? g.int(2, 3) : 1; const k = g.int(2, 8); const j = g.int(1, 3);
  const correct = `${k * a0}:${k * b0}`;
  const wrong = [`${a0 * m + j * k}:${b0 * m + j * k}`, `${k * b0}:${k * a0}`, `${k * a0}:${k * b0 + 1}`];
  return W(mc(g, 'pick-equivalent', `Which ratio is equivalent to ${a0 * m}:${b0 * m}?`, d === 'medium' ? `${k * a0}:${k * b0}` : `${k * a0}:${k * b0}`, wrong, 'Multiply or divide BOTH terms by the same number.', 'The order of the terms matters: the first term stays first.', `${a0 * m}:${b0 * m} simplifies to ${a0}:${b0}, and multiplying by ${k} gives ${correct}.`), { a: a0 * m, b: b0 * m });
}, (q, d) => { const { a, b } = fx(q); const flags = (q.choices ?? []).map((c) => { const [x, y] = nums(c); return eqv(x, y, a, b); }); return d === 'hard' ? flags.filter((f) => !f).length === 1 && !eqv(...(nums(q.answer as string) as [number, number]), a, b) : flags.filter(Boolean).length === 1 && eqv(...(nums(q.answer as string) as [number, number]), a, b); });

const recipeScale = T('g6u1.equivalent.equivalent/recipe-scale', (g, d) => {
  const [X, Y] = g.pick(RECIPES); const [a, b] = copr(g, d === 'hard' ? 2 : 1, 8);
  if (d === 'easy') { const k = g.int(2, 6); return W(num('recipe-scale', `A mix needs ${a} cups of ${X} for every ${b} cups of ${Y}. How many cups of ${Y} go with ${k * a} cups of ${X}?`, R(k * b), 'Figure out how many times the recipe is repeated.', 'Multiply the cups of ' + Y + ' by the same number of repeats.', `${k * a} cups is ${k} batches of ${a} cups, so ${k} batches of ${b} cups of ${Y} are needed.`), { a, b, x: k * a, from: 0 }); }
  if (d === 'medium') { const k = g.int(3, 9); return W(num('recipe-scale', `A mix needs ${a} cups of ${X} for every ${b} cups of ${Y}. How many cups of ${X} go with ${k * b} cups of ${Y}?`, R(k * a), `The ${Y} tells you how many batches there are.`, `Multiply the cups of ${X} in one batch by the number of batches.`, `${k * b} cups of ${Y} is ${k} batches, so ${X} is ${k} times ${a}.`), { a: b, b: a, x: k * b, from: 1 }); }
  let x = g.int(2, 13); while (x % a === 0) x += 1;
  return W(num('recipe-scale', `A mix needs ${a} cups of ${X} for every ${b} cups of ${Y}. How many cups of ${Y} go with ${x} cups of ${X}? (You may use a decimal or a fraction.)`, rat(x * b, a), 'The amount of ' + X + ' is not a whole number of batches, so find the amount for 1 cup of ' + X + ' first.', 'Multiply that amount by the number of cups you are using.', `One cup of ${X} needs ${b}/${a} cup of ${Y}. Multiply by ${x}.`), { a, b, x, from: 0 });
}, (q) => { const { a, b, x } = fx(q); return eq(q.answer as Rat, mul(R(x), div(R(b), R(a)))); });

// ============================== g6u1.equivalent.tables ==============================
const TABLE_CTX: Array<[string, string]> = [['Cups of flour', 'Cups of milk'], ['Hours worked', 'Dollars earned'], ['Packs', 'Pencils'], ['Minutes', 'Pages printed']];
const missingEntry = T('g6u1.equivalent.tables/missing-entry', (g, d) => {
  const [row1, row2] = g.pick(TABLE_CTX); const [a, b] = copr(g, 1, 9);
  const ks = d === 'easy' ? [1, 2, 3, 4] : d === 'medium' ? [2, 3, 5, 6] : g.shuffle([2, 3, 4, 5, 7, 8, 9]).slice(0, 4).sort((x, y) => x - y);
  const mi = g.int(1, 3); const top = g.chance(0.5) || d === 'easy';
  const cells = (row: number[], hide: boolean) => row.map((v, i) => (hide && i === mi ? '?' : String(v))).join(' | ');
  const r1 = ks.map((k) => k * a), r2 = ks.map((k) => k * b);
  const prompt = `This table shows equivalent ratios.\n${row1} | ${cells(r1, !top)}\n${row2} | ${cells(r2, top)}\nWhat number replaces the ?`;
  const ans = top ? r2[mi] : r1[mi];
  return W(num('missing-entry', prompt, R(ans), 'Use a column with both numbers filled in to find the ratio.', 'Each column must have the same ratio. Find what the known number in the ? column was multiplied by.', `Every column is a multiple of ${a}:${b}. The column with the ? is ${ks[mi]} times ${a}:${b}.`), { r1, r2, mi, top: top ? 1 : 0 });
}, (q) => { const { r1, r2, mi, top } = fx(q); const j = mi === 0 ? 1 : 0; return eq(q.answer as Rat, top ? div(mul(R(r1[mi]), R(r2[j])), R(r1[j])) : div(mul(R(r2[mi]), R(r1[j])), R(r2[j]))); });

const tableRows = (a: number, b: number, ks: number[]) => ks.map((k) => `${k * a} → ${k * b}`).join('; ');
const whichTable = T('g6u1.equivalent.tables/which-table', (g, d) => {
  const [X, Y] = g.pick(TABLE_CTX); const [a, b] = copr(g, 1, 7);
  const ks = d === 'easy' ? [1, 2, 3] : g.shuffle([2, 3, 4, 5, 6]).slice(0, 3).sort((x, y) => x - y);
  const [k1, k2, k3] = ks;
  const good = (kk: number[]) => tableRows(a, b, kk);
  const addPattern = `${k1 * a} → ${k1 * b}; ${k2 * a} → ${k1 * b + (k2 - k1) * a}; ${k3 * a} → ${k1 * b + (k3 - k1) * a}`;
  const offByOne = `${k1 * a} → ${k1 * b}; ${k2 * a} → ${k2 * b}; ${k3 * a} → ${k3 * b + 1}`;
  const mismatch = `${k1 * a} → ${k1 * b}; ${k2 * a} → ${k2 * b + 1}; ${k3 * a} → ${k3 * b + 2}`;
  if (d === 'hard') {
    const others = [[2, 3, 4], [3, 5, 6], [4, 5, 7]].slice(0, 3).map((kk) => good(kk));
    return W(mc(g, 'which-table', `Each table shows pairs of (${X}, ${Y}). Which table does NOT show equivalent ratios?`, addPattern, others, 'In an equivalent-ratio table every pair has the same ratio.', 'Check whether the second number is multiplied by the same factor as the first.', 'The odd table adds the same amount each time to the second number, which does not keep the ratio the same.'), { a, b });
  }
  return W(mc(g, 'which-table', `Each table shows pairs of (${X}, ${Y}). Which table shows equivalent ratios?`, good(ks), [addPattern, offByOne, mismatch], 'In an equivalent-ratio table every pair has the same ratio.', 'Test a pair by finding the multiplier from the first number to the second.', `Every pair in ${good(ks)} is a multiple of ${a}:${b}.`), { a, b });
}, (q, d) => {
  const constant = (t: string) => { const v = t.split(';').map((p) => nums(p)); return v.every(([x, y]) => eqv(x, y, v[0][0], v[0][1])); };
  const flags = (q.choices ?? []).map(constant); const idx = (q.choices ?? []).indexOf(q.answer as string);
  return d === 'hard' ? flags.filter((f) => !f).length === 1 && flags[idx] === false : flags.filter(Boolean).length === 1 && flags[idx] === true;
});

const pointsOnGraph = T('g6u1.equivalent.tables/points-on-graph', (g, d) => {
  const [X, Y] = g.pick([['hours', 'dollars'], ['minutes', 'laps'], ['packs', 'cards'], ['days', 'miles']]);
  const pt = (x: number | string, y: number | string) => `(${x}, ${y})`;
  if (d === 'hard') {
    const a = g.pick([2, 4, 5]); let b = g.int(1, 9); while (gcd(a, b) !== 1) b = g.int(1, 9);
    let x = g.int(1, 9); while (x === a) x = g.int(1, 9);
    const y = rat(x * b, a); const ys = Dec(y);
    return W(mc(g, 'points-on-graph', `The ratio of ${X} to ${Y} is ${a}:${b}, graphed with ${X} on the horizontal axis. Which point is on the graph?`, pt(x, ys), [pt(x, x + b - a), pt(x, b), pt(x + a, b + 1)], 'Every point on the graph has the same ratio of vertical to horizontal as the ratio given.', 'Find how much the second quantity changes for 1 of the first, then use it.', `For every 1 ${X}, ${Y} changes by ${b}/${a}. Multiply by ${x}.`), { a, b });
  }
  const [a, b] = copr(g, 1, 7); const k = g.int(2, d === 'easy' ? 5 : 8);
  return W(mc(g, 'points-on-graph', `The ratio of ${X} to ${Y} is ${a}:${b}. A graph shows ${X} on the horizontal axis and ${Y} on the vertical axis. Which point is on the graph?`, pt(k * a, k * b), [pt(k * a, k * a + (b - a)), pt(k * b, k * a), pt(k * a, k * b + k)], 'A point (x, y) is on the graph when y and x have the same ratio as the ratio given.', 'Check the order: x is the first quantity and y is the second.', `Multiply both parts of ${a}:${b} by ${k} to get a point with the same ratio.`), { a, b });
}, (q) => { const { a, b } = fx(q); const hit = (q.choices ?? []).filter((c) => { const m = /^\((.+), (.+)\)$/.exec(c); if (!m) return false; const x = parseRational(m[1]), y = parseRational(m[2]); return !!x && !!y && eq(mul(y, R(a)), mul(x, R(b))); }); return hit.length === 1 && hit[0] === q.answer; });

// ============================== g6u1.rates.unit-rate ==============================
const RATE_CTX = [{ v: 'reads', q: 'pages', t: 'minutes', per: 'minute' }, { v: 'types', q: 'words', t: 'minutes', per: 'minute' }, { v: 'swims', q: 'laps', t: 'minutes', per: 'minute' }, { v: 'fills', q: 'liters of water', t: 'minutes', per: 'minute' }];
const perOne = T('g6u1.rates.unit-rate/per-one', (g, d) => {
  const [n1] = g.names();
  if (d === 'hard') {
    const b = g.pick([2, 3, 4, 5]), dd = g.pick([2, 3, 4]); const a = g.int(1, b + 2), c = g.int(1, 3);
    return W(num('per-one', `${n1} walks ${a}/${b} mile in ${c}/${dd} hour at a steady pace. How many miles does ${n1} walk in 1 hour? (Fraction or decimal.)`, mul(rat(a, b), rat(dd, c)), 'A unit rate tells how much happens in 1 unit of the second quantity.', 'Divide the distance by the time: dividing by a fraction means multiplying by its reciprocal.', `Miles per hour is (${a}/${b}) divided by (${c}/${dd}).`), { a, b, c, dd, kind: 2 });
  }
  const cx = g.pick(RATE_CTX); const m = d === 'easy' ? g.int(2, 8) : g.pick([2, 4, 5, 8]);
  let n: number; if (d === 'easy') n = g.int(2, 9) * m; else { n = g.int(m + 1, 12 * m); while (n % m === 0) n += 1; }
  return W(num('per-one', `${n1} ${cx.v} ${n} ${cx.q} in ${m} ${cx.t} at a steady pace. How many ${cx.q} per ${cx.per}? ${d === 'easy' ? '' : '(Fraction or decimal.)'}`.trim(), rat(n, m), 'A unit rate is the amount for exactly 1 ' + cx.per + '.', 'Divide the amount by the number of ' + cx.t + '.', `${n} ${cx.q} divided by ${m} ${cx.t} gives the amount for one ${cx.per}.`), { n, m, kind: 0 });
}, (q) => { const { kind } = fx(q); const f = fx(q); const exp = kind === 2 ? mul(mul(R(f.a), R(1, f.b)), div(R(f.dd), R(f.c))) : mul(R(f.n), R(1, f.m)); return eq(q.answer as Rat, exp); });

const compareRates = T('g6u1.rates.unit-rate/compare-rates', (g, d) => {
  const [n1, n2] = g.names(); let w1 = 0, w2 = 0, m1 = 0, m2 = 0;
  do {
    if (d === 'easy') { m1 = m2 = g.pick([2, 3, 4, 5]); w1 = g.int(4, 12) * m1; w2 = g.int(4, 12) * m2; }
    else if (d === 'medium') { m1 = g.int(2, 6); m2 = g.int(2, 6); w1 = g.int(m1 * 5, m1 * 12); w2 = g.int(m2 * 5, m2 * 12); }
    else { m1 = g.int(5, 9); m2 = g.int(5, 9); w1 = g.int(m1 * 20, m1 * 40); w2 = Math.round((w1 * m2) / m1) + g.pick([-3, -2, 2, 3]); }
  } while (w1 * m2 === w2 * m1 || m1 === m2 && d !== 'easy');
  const winner = w1 * m2 > w2 * m1 ? n1 : n2;
  return W(mc(g, 'compare-rates', `${n1} types ${w1} words in ${m1} minutes. ${n2} types ${w2} words in ${m2} minutes. Who types faster?`, winner, [n1 === winner ? n2 : n1, 'They type at the same rate'], 'Compare the words per minute (the unit rates), not just the totals.', 'Find the words typed in 1 minute by each person, or use a common time.', `Typing speed is words per minute. ${winner} has the larger rate.`), { w1, m1, w2, m2, n1, n2 });
}, (q) => { const { w1, m1, w2, m2, n1, n2 } = fx(q); return q.answer === (w1 * m2 > w2 * m1 ? n1 : n2) && w1 * m2 !== w2 * m1; });

const rateToTotal = T('g6u1.rates.unit-rate/rate-to-total', (g, d) => {
  const [n1] = g.names(); const cx = g.pick(RATE_CTX);
  const mk = (p: number, m: number, t: number, kind: number) => W(num('rate-to-total', `${n1} ${cx.v} ${p} ${cx.q} in ${m} ${cx.t}. At this steady rate, how many ${cx.q} in ${t} ${cx.t}?`, rat(p * t, m), 'First find the amount for 1 ' + cx.per + ', then scale up.', 'Multiply the unit rate by the number of ' + cx.t + '.', `The unit rate is ${p}/${m} per ${cx.per}. Multiply it by ${t}.`), { p, m, t, kind });
  if (d === 'easy') { const m = g.int(2, 6), p = g.int(2, 9), k = g.int(2, 6); return mk(p, m, k * m, 0); }
  if (d === 'medium') { const m = g.int(3, 8), u = g.int(2, 9); let t = g.int(5, 20); while (t % m === 0) t += 1; return mk(u * m, m, t, 1); }
  let [pp, mm] = copr(g, 1, 9); if (pp < 2) pp += mm; const gg = g.int(2, 4); let j = g.int(2, 9); while (j % gg === 0) j += 1;
  return mk(gg * pp, gg * mm, mm * j, 2);
}, (q) => { const { p, m, t } = fx(q); return eq(q.answer as Rat, mul(div(R(p), R(m)), R(t))); });

// ============================== g6u1.rates.unit-price ==============================
const GOODS = [['pencils', 'pencil'], ['granola bars', 'bar'], ['juice boxes', 'box'], ['stickers', 'sticker'], ['notebooks', 'notebook']];
const priceEach = T('g6u1.rates.unit-price/price-each', (g, d) => {
  const [pl, sg] = g.pick(GOODS);
  if (d === 'hard') { const j = g.pick([3, 5, 7, 9, 11, 13]), c = 2 * g.int(10, 99); const cost = (c * j) / 2; return W(num('price-each', `A ${j / 2}-pound bag of rice costs ${money(rat(cost, 100))}. What is the price per pound, in dollars?`, rat(c, 100), 'Unit price means the cost of exactly 1 pound.', 'Divide the cost by the number of pounds, which is not a whole number here.', `Divide ${money(rat(cost, 100))} by ${j / 2} pounds to get the cost for 1 pound.`), { cost, w2: j, c }); }
  const n = g.int(2, d === 'easy' ? 8 : 12); const c = d === 'easy' ? 5 * g.int(2, 19) : g.int(12, 199);
  return W(num('price-each', `A pack of ${n} ${pl} costs ${money(rat(n * c, 100))}. What is the price of one ${sg}, in dollars?`, rat(c, 100), 'Unit price means the cost of exactly 1 item.', 'Divide the total cost by the number of items.', `${money(rat(n * c, 100))} divided by ${n} ${pl} is the cost of one.`), { cost: n * c, w2: 2 * n, c });
}, (q) => { const { cost, w2 } = fx(q); return eq(mul(q.answer as Rat, rat(w2, 2)), rat(cost, 100)); });

const betterBuy = T('g6u1.rates.unit-price/better-buy', (g, d) => {
  const [pl] = g.pick(GOODS); let n1 = 0, n2 = 0, p1 = 0, p2 = 0;
  do {
    if (d === 'easy') { n1 = g.int(2, 6); n2 = g.int(2, 6); p1 = n1 * 5 * g.int(8, 30); p2 = n2 * 5 * g.int(8, 30); }
    else if (d === 'medium') { n1 = g.int(3, 12); n2 = g.int(3, 12); p1 = g.int(150, 900); p2 = g.int(150, 900); }
    else { n1 = g.int(4, 10); n2 = n1 + g.pick([2, 4, 6]); p1 = g.int(300, 900); p2 = Math.round((p1 * n2) / n1) + g.pick([-6, -4, 4, 6]); }
  } while (p1 * n2 === p2 * n1 || n1 === n2);
  const win = p1 * n2 < p2 * n1 ? 'Pack A' : 'Pack B';
  return W(mc(g, 'better-buy', `Pack A has ${n1} ${pl} for ${money(rat(p1, 100))}. Pack B has ${n2} ${pl} for ${money(rat(p2, 100))}. Which pack is the better buy?`, win, [win === 'Pack A' ? 'Pack B' : 'Pack A', 'Both cost the same per item'], 'The better buy has the lower price for ONE item.', 'Find the price per item for each pack, or compare the cost of the same number of items.', `The pack with the smaller unit price is the better buy: ${win}.`), { n1, n2, p1, p2 });
}, (q) => { const { n1, n2, p1, p2 } = fx(q); const u1 = div(R(p1), R(n1)), u2 = div(R(p2), R(n2)); return !eq(u1, u2) && q.answer === (u1.n * u2.d < u2.n * u1.d ? 'Pack A' : 'Pack B'); });

const costOfMany = T('g6u1.rates.unit-price/cost-of-many', (g, d) => {
  const [pl] = g.pick(GOODS); const c = d === 'easy' ? 5 * g.int(4, 24) : g.int(15, 195);
  if (d === 'hard') { const n = g.int(4, 12), q = g.int(3, 15); return W(num('cost-of-many', `${n} ${pl} cost ${money(rat(n * c, 100))}. At that price, how many ${pl} can you buy with ${money(rat(q * c, 100))}?`, R(q), 'Find the price of one item first.', 'Divide the amount of money you have by the price of one item.', `Each item costs the same, so count how many of them fit into the money.`), { c, n, q, kind: 1 }); }
  const n = g.int(2, 9); const m = d === 'easy' ? n * g.int(2, 4) : g.int(n + 1, 20);
  return W(num('cost-of-many', `${n} ${pl} cost ${money(rat(n * c, 100))}. At that price, how much do ${m} ${pl} cost, in dollars?`, rat(m * c, 100), 'Find the price of one item first.', 'Multiply the unit price by the number of items.', `The unit price times ${m} gives the cost.`), { c, n, q: m, kind: 0 });
}, (q) => { const { c, n, q: z, kind } = fx(q); return eq(q.answer as Rat, kind === 1 ? div(rat(z * c, 100), rat(n * c, 100 * n)) : mul(rat(n * c, n), rat(z, 100))); });

// ============================== g6u1.rates.speed ==============================
const findSpeed = T('g6u1.rates.speed/find-speed', (g, d) => {
  const [n1] = g.names();
  if (d === 'hard') { const t = g.pick([[1, 2], [3, 4], [1, 4], [3, 2], [5, 2]]); const dist = g.int(2, 9); return W(num('find-speed', `${n1} rides a bike ${dist} miles in ${t[0]}/${t[1]} hour at a constant speed. What is the speed in miles per hour? (Fraction or decimal.)`, mul(R(dist), rat(t[1], t[0])), 'Speed is distance for one hour.', 'Divide the distance by the time in hours; dividing by a fraction multiplies by its reciprocal.', `Speed = distance ÷ time = ${dist} ÷ (${t[0]}/${t[1]}).`), { dist, tn: t[0], td: t[1] }); }
  const t = d === 'easy' ? g.int(2, 6) : g.pick([2, 4, 5, 8]); let dist: number;
  if (d === 'easy') dist = t * g.int(3, 15); else { dist = g.int(t + 1, t * 14); while (dist % t === 0) dist += 1; }
  return W(num('find-speed', `${n1} rides a bike ${dist} miles in ${t} hours at a constant speed. What is the speed in miles per hour? ${d === 'easy' ? '' : '(Fraction or decimal.)'}`.trim(), rat(dist, t), 'Speed is distance for one hour.', 'Divide the distance by the time.', `Speed = distance ÷ time = ${dist} ÷ ${t}.`), { dist, tn: t, td: 1 });
}, (q) => { const { dist, tn, td } = fx(q); return eq(mul(q.answer as Rat, rat(tn, td)), R(dist)); });

const findDistance = T('g6u1.rates.speed/find-distance', (g, d) => {
  const [n1] = g.names();
  if (d === 'hard') { const s = 12 * g.int(2, 6), min = g.pick([10, 15, 20, 30, 40, 45]); return W(num('find-distance', `A train travels at a constant ${s} miles per hour. How many miles does it travel in ${min} minutes?`, rat(s * min, 60), 'The speed is in miles per HOUR, so convert the minutes into hours.', `${'Minutes divided by 60'} gives the hours as a fraction.`, `${min} minutes is ${min}/60 of an hour, so multiply the speed by that fraction.`), { s, num: min, den: 60 }); }
  const s = g.int(2, 12) * 5; const j = d === 'easy' ? g.int(2, 6) * 2 : g.pick([3, 5, 7, 9, 11]);
  return W(num('find-distance', `${n1} drives at a constant ${s} miles per hour for ${d === 'easy' ? j / 2 : `${j / 2}`} hours. How many miles does ${n1} drive?`, rat(s * j, 2), 'Distance is speed multiplied by time.', 'Multiply the miles per hour by the number of hours.', `Distance = ${s} × ${j / 2}.`), { s, num: j, den: 2 });
}, (q) => { const { s, num: nn, den } = fx(q); let tot = R(0); for (let i = 0; i < nn; i++) tot = add(tot, rat(s, den)); return eq(q.answer as Rat, tot); });

const timeNeeded = T('g6u1.rates.speed/time-needed', (g, d) => {
  const [n1] = g.names();
  if (d === 'hard') { const s1 = g.pick([4, 6, 8, 10]), s2 = g.pick([3, 5, 12, 15]); const t1 = g.int(2, 6) / 2, t2 = g.int(2, 7) / 2; return W(num('time-needed', `${n1} hikes ${rat(s1 * t1 * 2, 2).n / 2} miles at ${s1} miles per hour, then ${rat(s2 * t2 * 2, 2).n / 2} miles at ${s2} miles per hour. How many hours does the whole hike take? (Fraction or decimal.)`, rat(Math.round(t1 * 2) + Math.round(t2 * 2), 2), 'Find the time for each part separately.', 'Time = distance ÷ speed. Add the two times.', 'Divide each distance by its speed, then add.'), { d1: s1 * t1, s1, d2: s2 * t2, s2 }); }
  const s = d === 'easy' ? g.int(3, 9) : g.pick([4, 5, 6, 8, 10, 12]); let dist: number;
  if (d === 'easy') dist = s * g.int(2, 8); else { dist = g.int(s + 1, s * 6); while (dist % s === 0) dist += 1; }
  return W(num('time-needed', `${n1} walks ${dist} miles at a constant ${s} miles per hour. How many hours does it take? ${d === 'easy' ? '' : '(Fraction or decimal.)'}`.trim(), rat(dist, s), 'Time is distance divided by speed.', 'Divide the miles by the miles per hour.', `${dist} ÷ ${s} gives the hours.`), { d1: dist, s1: s, d2: 0, s2: 1 });
}, (q) => { const { d1, s1, d2, s2 } = fx(q); return eq(mul(q.answer as Rat, R(1)), add(div(R(Math.round(d1 * 2), 2), R(s1)), d2 ? div(R(Math.round(d2 * 2), 2), R(s2)) : R(0))); });

// ============================== g6u1.percent.percent-of ==============================
const SCENES = [(N: number, p: number) => `A school has ${N} students. ${p}% of them ride the bus. How many students ride the bus?`, (N: number, p: number) => `A team plays ${N} games and wins ${p}% of them. How many games does it win?`, (N: number, p: number) => `A garden has ${N} plants. ${p}% of the plants have flowers. How many plants have flowers?`];
const percentOfNumber = T('g6u1.percent.percent-of/percent-of-number', (g, d) => {
  const p = d === 'easy' ? g.pick([10, 25, 50]) : d === 'medium' ? g.pick([15, 30, 35, 45, 60, 65, 85]) : g.pick([4, 6, 12, 18, 24, 32, 44]);
  const N = d === 'hard' ? 5 * g.int(6, 60) : 20 * g.int(2, d === 'easy' ? 10 : 18);
  const scene = g.pick(SCENES);
  return W(num('percent-of-number', scene(N, p) + (d === 'hard' ? ' (Use a decimal if needed.)' : ''), rat(p * N, 100), 'Percent means "per 100", so ' + p + '% is the fraction out of 100.', 'Multiply the total by the percent written as a fraction or a decimal.', `${p}% of ${N} is ${p}/100 times ${N}.`), { p, N });
}, (q) => { const { p, N } = fx(q); return eq(q.answer as Rat, mul(rat(p, 100), R(N))); });

const discount = T('g6u1.percent.percent-of/discount', (g, d) => {
  const P = 20 * g.int(2, 10); const item = g.pick(['jacket', 'backpack', 'game', 'pair of shoes']);
  if (d === 'easy') { const pc = g.pick([10, 20, 25, 50]); return W(num('discount', `A ${item} costs $${P}. It is on sale for ${pc}% off. How many dollars do you save?`, rat(P * pc, 100), 'Find the percent of the original price.', `${pc}% of the price is the amount taken off.`, `Savings are ${pc}% of $${P}.`), { P, pc, kind: 0 }); }
  if (d === 'medium') { const pc = g.pick([15, 30, 35, 40, 60]); return W(num('discount', `A ${item} costs $${P}. It is on sale for ${pc}% off. What is the sale price in dollars?`, rat(P * (100 - pc), 100), 'First find how much is taken off.', 'Subtract the savings from the original price.', `Find ${pc}% of $${P} and subtract it from $${P}.`), { P, pc, kind: 1 }); }
  const t = g.pick([4, 5, 6, 7, 8]); const base = 5 * g.int(6, 30);
  return W(num('discount', `A ${item} costs $${base} before tax. The sales tax is ${t}%. What is the total cost in dollars? (Use a decimal.)`, rat(base * (100 + t), 100), `Sales tax is ${t}% of the price.`, 'Add the tax to the price.', `Tax is ${t}% of $${base}; the total is the price plus the tax.`), { P: base, pc: t, kind: 2 });
}, (q) => { const { P, pc, kind } = fx(q); const exp = kind === 0 ? mul(R(P), rat(pc, 100)) : kind === 1 ? sub(R(P), mul(R(P), rat(pc, 100))) : add(R(P), mul(R(P), rat(pc, 100))); return eq(q.answer as Rat, exp); });

const percentMisconception = T('g6u1.percent.percent-of/check-answer', (g, d) => {
  const p = d === 'easy' ? g.pick([10, 25, 50]) : d === 'medium' ? g.pick([20, 40, 60, 75]) : g.pick([15, 35, 45, 65]); const N = 20 * g.int(2, 15); const c = rat(p * N, 100);
  return W(mcNum(g, 'check-answer', `Maya wants to find ${p}% of ${N}. Which answer is correct?`, c, [R(p * N), rat(p * N, 10), sub(R(N), c)], 'Percent means per 100, so divide by 100 at some point.', 'The percent is less than 100%, so the answer is smaller than the whole.', `${p}% of ${N} is ${p}/100 × ${N}.`), { p, N });
}, (q) => { const { p, N } = fx(q); return eq(q.answer as Rat, rat(p * N, 100)) && (q.choices ?? []).includes(F(q.answer as Rat)); });

const whatPercent = T('g6u1.percent.percent-of/what-percent', (g, d) => {
  const Y = d === 'easy' ? g.pick([10, 20, 25, 50]) : d === 'medium' ? g.pick([4, 5, 8, 40]) : g.pick([16, 40, 80, 125, 250, 400]); const X = g.int(1, Y - 1);
  const [n1] = g.names();
  return W(num('what-percent', `${n1} answers ${X} out of ${Y} questions correctly. What percent is that? (Do not type the % sign. Use a decimal if needed.)`, rat(100 * X, Y), 'A percent compares a part to the whole as a number out of 100.', 'Write the part over the whole, then find the equivalent number out of 100.', `${X}/${Y} is the same as ? / 100.`), { X, Y });
}, (q) => { const { X, Y } = fx(q); return eq(mul(q.answer as Rat, R(Y)), R(100 * X)); });

// ============================== g6u1.percent.find-whole ==============================
const wholeFromPart = T('g6u1.percent.find-whole/whole-from-part', (g, d) => {
  const p = d === 'easy' ? g.pick([10, 25, 50]) : d === 'medium' ? g.pick([20, 30, 40, 60, 75, 80]) : g.pick([15, 35, 45, 65, 85, 90]); const Wh = 20 * g.int(3, d === 'easy' ? 12 : 25); const X = (p * Wh) / 100;
  const prompt = g.pick([`${X} students walk to school. That is ${p}% of all the students in the grade. How many students are in the grade?`, `${p}% of the seats on a bus are taken. That is ${X} seats. How many seats does the bus have?`, `A runner finished ${p}% of a race, which is ${X} meters. How long is the whole race in meters?`]);
  return W(num('whole-from-part', prompt, R(Wh), `The ${X} is the PART. Find what 1% is.`, 'If ' + p + '% is ' + X + ', divide to find 1%, then multiply by 100.', `${p}% of the whole equals ${X}, so the whole is ${X} divided by ${p}/100.`), { p, X });
}, (q) => { const { p, X } = fx(q); return eq(mul(q.answer as Rat, rat(p, 100)), R(X)); });

const afterSpending = T('g6u1.percent.find-whole/original-amount', (g, d) => {
  const Wh = 20 * g.int(3, 25); const [n1] = g.names();
  if (d === 'hard') { const p = g.pick([10, 20, 25, 50]); const H = (Wh * (100 + p)) / 100; return W(num('original-amount', `A plant grew ${p}% taller and is now ${H} cm tall. How tall was it before it grew?`, R(Wh), 'The new height is 100% of the old height plus the growth.', `The new height is ${100 + p}% of the old height.`, `${100 + p}% of the original height equals ${H} cm.`), { rem: H, pct: 100 + p }); }
  const p = d === 'easy' ? g.pick([50, 25, 75]) : g.pick([20, 40, 30, 60, 35]); const Rm = (Wh * (100 - p)) / 100;
  return W(num('original-amount', `${n1} spent ${p}% of ${n1 === 'x' ? '' : 'the'} savings on a game and has $${Rm} left. How many dollars did ${n1} start with?`, R(Wh), 'Find what percent of the savings is LEFT.', `The $${Rm} left is ${100 - p}% of the original amount.`, `If ${p}% was spent, ${100 - p}% remains, and that part is $${Rm}.`), { rem: Rm, pct: 100 - p });
}, (q) => { const { rem, pct } = fx(q); return eq(q.answer as Rat, div(mul(R(rem), R(100)), R(pct))); });

const whichEquation = T('g6u1.percent.find-whole/which-equation', (g, d) => {
  const p = d === 'easy' ? g.pick([10, 25, 50]) : d === 'medium' ? g.pick([20, 40, 60, 75]) : g.pick([15, 35, 45, 65]); const Wh = 20 * g.int(2, 15); const X = (p * Wh) / 100; const D = Dec(rat(p, 100));
  return W(mc(g, 'which-equation', `${p}% of a number w is ${X}. Which equation can be used to find w?`, `${D} × w = ${X}`, [`${D} + w = ${X}`, `w = ${D} × ${X}`, `w ÷ ${D} = ${X}`], 'Write "p% of w" as a decimal times w.', 'The whole w is unknown, and the part is the known number.', `${p}% as a decimal is ${D}. "${p}% of w is ${X}" is ${D} × w = ${X}.`), { p, X, Wh });
}, (q) => {
  const { Wh } = fx(q); const sol = (s: string): Rat | null => { let m = /^(\S+) × w = (\d+)$/.exec(s); if (m) return div(R(Number(m[2])), parseRational(m[1]) as Rat); m = /^(\S+) \+ w = (\d+)$/.exec(s); if (m) return sub(R(Number(m[2])), parseRational(m[1]) as Rat); m = /^w = (\S+) × (\d+)$/.exec(s); if (m) return mul(parseRational(m[1]) as Rat, R(Number(m[2]))); m = /^w ÷ (\S+) = (\d+)$/.exec(s); if (m) return mul(parseRational(m[1]) as Rat, R(Number(m[2]))); return null; };
  const hit = (q.choices ?? []).filter((c) => { const v = sol(c); return !!v && eq(v, R(Wh)); }); return hit.length === 1 && hit[0] === q.answer;
});

// ============================== g6u1.conversion.convert ==============================
const UN: Array<[string, string, string, number]> = [['foot', 'feet', 'inches', 12], ['yard', 'yards', 'feet', 3], ['meter', 'meters', 'centimeters', 100], ['kilometer', 'kilometers', 'meters', 1000], ['kilogram', 'kilograms', 'grams', 1000], ['liter', 'liters', 'milliliters', 1000], ['hour', 'hours', 'minutes', 60], ['minute', 'minutes', 'seconds', 60], ['gallon', 'gallons', 'quarts', 4], ['pound', 'pounds', 'ounces', 16]];
const convertUnits = T('g6u1.conversion.convert/convert-units', (g, d) => {
  if (d === 'hard') { const [bs, bp, sp, f] = g.pick(UN.filter((u) => [100, 1000, 4, 16].includes(u[3]))); let n = g.int(2, 999); while (n % f === 0) n += 1; return W(num('convert-units', `1 ${bs} = ${f} ${sp}. Convert ${n} ${sp} to ${bp}. (Fraction or decimal.)`, rat(n, f), 'The conversion fact is a ratio. Set up a ratio table or a proportion.', 'Going from the smaller unit to the larger unit means dividing.', `${n} ${sp} ÷ ${f} ${sp} per ${bs} gives the number of ${bp}.`), { x: n, f, dir: 1 }); }
  const [bs, bp, sp, f] = g.pick(UN); const x = g.int(2, 9);
  if (d === 'easy') return W(num('convert-units', `1 ${bs} = ${f} ${sp}. How many ${sp} are in ${x} ${bp}?`, R(x * f), 'Each ' + bs + ' is the same number of ' + sp + '.', 'Multiply the number of ' + bp + ' by the conversion factor.', `${x} × ${f}.`), { x, f, dir: 0 });
  return W(num('convert-units', `1 ${bs} = ${f} ${sp}. Convert ${x * f} ${sp} to ${bp}.`, R(x), 'You are going from a smaller unit to a larger unit.', 'Divide by the number of ' + sp + ' in one ' + bs + '.', `${x * f} ÷ ${f}.`), { x: x * f, f, dir: 1 });
}, (q) => { const { x, f, dir } = fx(q); return eq(q.answer as Rat, dir === 0 ? mul(R(x), R(f)) : mul(R(x), rat(1, f))); });

const chooseOperation = T('g6u1.conversion.convert/choose-operation', (g, d) => {
  const [bs, bp, sp, f] = g.pick(UN);
  let prompt: string, correct: string, wrong: string[], x: number | string, dir: number;
  if (d === 'easy') { x = g.int(2, 9); dir = 0; prompt = `1 ${bs} = ${f} ${sp}. Which expression gives the number of ${sp} in ${x} ${bp}?`; correct = `${x} × ${f}`; wrong = [`${x} ÷ ${f}`, `${x} + ${f}`, `${x} − ${f}`]; }
  else if (d === 'medium') { const k = g.int(2, 9); x = k * f; dir = 1; prompt = `1 ${bs} = ${f} ${sp}. Which expression gives the number of ${bp} in ${x} ${sp}?`; correct = `${x} ÷ ${f}`; wrong = [`${x} × ${f}`, `${x} + ${f}`, `${f} ÷ ${x}`]; }
  else { x = `${g.int(1, 9)}.5`; dir = 0; prompt = `1 ${bs} = ${f} ${sp}. Which expression gives the number of ${sp} in ${x} ${bp}?`; correct = `${x} × ${f}`; wrong = [`${x} ÷ ${f}`, `${f} ÷ ${x}`, `${x} − ${f}`]; }
  return W(mc(g, 'choose-operation', prompt, correct, wrong, 'Ask yourself: will the answer have more units or fewer units?', 'Smaller units mean there are more of them in the same amount.', dir === 0 ? `Changing to a smaller unit gives a larger number, so multiply by ${f}.` : `Changing to a larger unit gives a smaller number, so divide by ${f}.`), { x: String(x), f, dir });
}, (q) => {
  const { x, f, dir } = fx(q); const xv = parseRational(x) as Rat; const exp = dir === 0 ? mul(xv, R(f)) : div(xv, R(f));
  const val = (s: string): Rat | null => { const m = /^(\S+) (×|÷|\+|−) (\S+)$/.exec(s); if (!m) return null; const a = parseRational(m[1]), b = parseRational(m[3]); if (!a || !b) return null; return m[2] === '×' ? mul(a, b) : m[2] === '÷' ? div(a, b) : m[2] === '+' ? add(a, b) : sub(a, b); };
  const hit = (q.choices ?? []).filter((c) => { const v = val(c); return !!v && eq(v, exp); }); return hit.length === 1 && hit[0] === q.answer;
});

const convertRate = T('g6u1.conversion.convert/convert-rate', (g, d) => {
  const item = g.pick([['pages', 'A copier prints'], ['liters of water', 'A pump moves'], ['cookies', 'A bakery makes']]);
  if (d === 'easy') { const r = g.int(2, 12); return W(num('convert-rate', `${item[1]} ${r} ${item[0]} every minute. How many ${item[0]} is that in one hour?`, R(60 * r), 'There are 60 minutes in 1 hour.', 'Multiply the amount per minute by the number of minutes in an hour.', `${r} per minute for 60 minutes.`), { a: r, b: 60, c: 1 }); }
  if (d === 'medium') { const r = g.int(2, 9), m = g.int(2, 8); return W(num('convert-rate', `${item[1]} ${r} ${item[0]} every second. How many ${item[0]} is that in ${m} minutes?`, R(60 * r * m), 'Change the minutes into seconds first.', 'There are 60 seconds in a minute, so multiply the rate by the number of seconds.', `${m} minutes is ${60 * m} seconds.`), { a: r, b: 60 * m, c: 1 }); }
  const ml = 50 * g.int(4, 30);
  return W(num('convert-rate', `A faucet drips ${ml} milliliters every minute. How many LITERS is that in one hour? (1 liter = 1000 milliliters.)`, rat(ml * 60, 1000), 'There are two conversions: minutes to hours and milliliters to liters.', 'First find the milliliters in one hour, then convert to liters.', `${ml} mL per minute × 60 minutes, then divide by 1000.`), { a: ml, b: 60, c: 1000 });
}, (q) => { const { a, b, c } = fx(q); return eq(q.answer as Rat, div(R(a * b), R(c))); });

export const UNIT1: GenDef[] = [
  orderMatters, equalStatement, trueStatement, fractionOfWhole, findCount, whichFraction,
  missingTerm, pickEquivalent, recipeScale, missingEntry, whichTable, pointsOnGraph,
  perOne, compareRates, rateToTotal, priceEach, betterBuy, costOfMany, findSpeed, findDistance, timeNeeded,
  percentOfNumber, discount, percentMisconception, whatPercent, wholeFromPart, afterSpending, whichEquation,
  convertUnits, chooseOperation, convertRate,
];
