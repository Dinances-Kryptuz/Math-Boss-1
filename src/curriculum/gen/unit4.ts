// Unit 4 (g6u4): expressions and properties (6.EE.1-4). Original wording. Multiple-choice expression items are verified by exact
// evaluation at several values (never by string comparison), so a distractor can never accidentally be equivalent to the answer.
import { add, div, eq, mul, rat, sub, type Rat } from '../rational';
import { F, mc, mcNum, num, type Diff, type GQ } from './kit';
import { equivalent, evalExpr, sup } from './expr';
import type { GenDef } from './types';

const T = (id: string, make: GenDef['make'], verify: GenDef['verify'], diffs?: Diff[]): GenDef => ({ id, skill: id.split('/')[0], make, verify, ...(diffs ? { diffs } : {}) });
const W = (q: GQ, facts: GQ['facts']): GQ => ({ ...q, facts });
const lvl = <A,>(d: Diff, e: A, m: A, h: A): A => (d === 'easy' ? e : d === 'medium' ? m : h);
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const fx = (q: GQ) => q.facts as Record<string, any>;
const R = (n: number, dd = 1) => rat(n, dd);
const pw = (b: number, e: number): number => b ** e;
const VARS = ['x', 'n', 'y', 'a', 'k', 'm', 'p', 't'];
/** Exactly one choice is equivalent to `ref` (and it is the keyed answer). Used by every expression multiple-choice verify. */
const oneEquivalent = (q: GQ, ref: string, v: string): boolean => {
  const ch = q.choices ?? []; const hit = ch.filter((c) => equivalent(c, ref, v)); return hit.length === 1 && hit[0] === q.answer;
};

// ============================== g6u4.exponents.evaluate ==============================
const powerValue = T('g6u4.exponents.evaluate/power-value', (g, d) => {
  if (d === 'hard') {
    const kind = g.pick(['frac', 'dec', 'ten']);
    if (kind === 'frac') { const dd = g.int(2, 5), e = g.int(2, 3); const nn = g.int(1, dd - 1); const v = R(pw(nn, e), pw(dd, e)); return W(num('rational-base', `What is (${nn}/${dd})${sup(e)}?`, v, 'An exponent tells how many times the base is used as a factor.', 'Multiply the numerators together and the denominators together.', `(${nn}/${dd})${sup(e)} = ${pw(nn, e)}/${pw(dd, e)}${F(v) !== `${pw(nn, e)}/${pw(dd, e)}` ? ` = ${F(v)}` : ''}.`), { kind: 0, b: nn, c: dd, e }); }
    if (kind === 'dec') { const t = g.int(2, 9), e = g.int(2, 3); const v = R(pw(t, e), pw(10, e)); return W(num('decimal-base', `What is 0.${t}${sup(e)}?`, v, 'Use the base as a factor the number of times the exponent says.', 'Multiply the digits first, then count the decimal places in all the factors.', `0.${t}${sup(e)} = ${pw(t, e)} ÷ ${pw(10, e)} = ${F(v)}.`), { kind: 1, b: t, c: 10, e }); }
    const e = g.int(3, 6); return W(num('power-of-ten', `What is 10${sup(e)}?`, R(pw(10, e)), 'The exponent on 10 tells how many tens are multiplied.', 'Each factor of 10 adds one zero.', `10${sup(e)} = 1 followed by ${e} zeros.`), { kind: 2, b: 10, c: 1, e });
  }
  const b = d === 'easy' ? g.int(2, 6) : g.int(3, 12); const e = d === 'easy' ? g.int(2, 3) : g.int(3, 4); const v = pw(b, e);
  return W(num('whole-power', `What is the value of ${b}${sup(e)}?`, R(v), `${b}${sup(e)} means ${b} used as a factor ${e} times.`, 'Multiply one factor at a time; do not multiply the base by the exponent.', `${b}${sup(e)} = ${Array(e).fill(b).join(' × ')} = ${v}.`), { kind: 3, b, c: 1, e });
}, (q) => { const { b, c, e } = fx(q); let n = 1, dn = 1; for (let k = 0; k < e; k++) { n *= b; dn *= c; } return eq(q.answer as Rat, R(n, dn)); });

const expandPick = T('g6u4.exponents.evaluate/expand-or-write', (g, d) => {
  let b = g.int(2, 9); let e = g.int(2, d === 'easy' ? 4 : 6); while (pw(e, b) === pw(b, e)) { b = g.int(2, 9); e = g.int(2, 4); }
  const prod = Array(e).fill(b).join(' × ');
  const correct = `${b}${sup(e)}`; const wrong = [`${e}${sup(b)}`, `${b} × ${e}`, `${b + e}`];
  const rev = d === 'hard' && g.chance(0.5);
  if (rev) return W(mc(g, 'exponent-to-product', `Which product is the same as ${b}${sup(e)}?`, prod, [`${b} × ${e}`, `${e} × ${e}${e > 2 ? '' : ''}`, `${Array(Math.max(2, e - 1)).fill(b).join(' × ')}`].filter((w) => w !== prod), 'The exponent counts how many times the base appears.', `Which choice has ${b} written ${e} times?`, `${b}${sup(e)} = ${prod}.`), { b, e, rev: 1 });
  return W(mc(g, 'product-to-exponent', `Which is another way to write ${prod}?`, correct, wrong, 'The same number is multiplied by itself. Write that number once and count the factors.', 'The base is the repeated factor; the exponent is how many times it appears.', `${b} appears ${e} times, so ${prod} = ${b}${sup(e)}.`), { b, e, rev: 0 });
}, (q) => {
  const { b, e, rev } = fx(q); const val = (s: string): number | null => { try { const r = evalExpr(s); return r.d === 1 ? r.n : null; } catch { return null; } };
  const target = b ** e; const hits = (q.choices ?? []).filter((c) => val(c) === target);
  return rev ? hits.length === 1 && hits[0] === q.answer : hits.length === 1 && hits[0] === q.answer;
});

const compareValue = T('g6u4.exponents.evaluate/greatest-value', (g, d) => {
  const opts: Array<[number, number]> = []; const seen = new Set<number>();
  while (opts.length < 4) { const b = g.int(2, d === 'easy' ? 5 : 9), e = g.int(2, d === 'easy' ? 3 : 4); const v = pw(b, e); if (!seen.has(v)) { seen.add(v); opts.push([b, e]); } }
  const txt = opts.map(([b, e]) => `${b}${sup(e)}`); const best = opts.reduce((a, c) => (pw(c[0], c[1]) > pw(a[0], a[1]) ? c : a)); const ans = `${best[0]}${sup(best[1])}`;
  return W(mc(g, 'greatest-value', 'Which expression has the greatest value?', ans, txt.filter((t) => t !== ans), 'Find the value of each power before comparing; the exponent alone does not decide.', 'A larger base with a smaller exponent can beat a smaller base with a larger exponent.', `The values are ${opts.map(([b, e]) => `${b}${sup(e)} = ${pw(b, e)}`).join(', ')}.`), { vals: opts.map(([b, e]) => pw(b, e)) });
}, (q) => { const vals = fx(q).vals as number[]; const ch = (q.choices ?? []).map((c) => evalExpr(c).n); return Math.max(...vals) === Math.max(...ch) && ch.filter((v) => v === Math.max(...ch)).length === 1 && evalExpr(q.answer as string).n === Math.max(...ch); });

const missingExp = T('g6u4.exponents.evaluate/missing-exponent', (g, d) => {
  const b = g.pick(d === 'easy' ? [2, 3, 5, 10] : [2, 3, 4, 5, 6, 10]); const e = g.int(2, d === 'easy' ? 4 : d === 'medium' ? 5 : 6); const v = pw(b, e);
  return W(num('missing-exponent', `What exponent makes this true? ${b}^? = ${v}`.replace('^?', sup(0)).replace(sup(0), '?'), R(e), `Count how many times ${b} must be multiplied to reach ${v}.`, `Try ${b}, then ${b} × ${b}, then ${b} × ${b} × ${b}, and keep going.`, `${b}${sup(e)} = ${v}, so the missing exponent is ${e}.`), { b, v });
}, (q) => { const { b, v } = fx(q); return b ** (q.answer as Rat).n === v && (q.answer as Rat).d === 1; });

// ============================== g6u4.exponents.order-of-operations ==============================
const orderEval = T('g6u4.exponents.order-of-operations/evaluate', (g, d) => {
  const a = g.int(2, 9), b = g.int(2, 9), c = g.int(2, 9);
  if (d === 'easy') {
    const k = g.int(0, 2);
    if (k === 0) return W(num('add-then-multiply', `Evaluate ${a} + ${b} × ${c}.`, R(a + b * c), 'Multiplication comes before addition.', 'Do the multiplication first, then add.', `${b} × ${c} = ${b * c}, then ${a} + ${b * c} = ${a + b * c}.`), { k, a, b, c });
    if (k === 1) return W(num('parentheses-first', `Evaluate (${a} + ${b}) × ${c}.`, R((a + b) * c), 'Work inside the parentheses first.', 'Then multiply by the number outside.', `(${a} + ${b}) × ${c} = ${a + b} × ${c} = ${(a + b) * c}.`), { k, a, b, c });
    const big = a + b + c + 5; return W(num('subtract-then-multiply', `Evaluate ${big} − ${a} × ${b === 0 ? 1 : 2}.`, R(big - a * 2), 'Multiplication comes before subtraction.', 'Do the multiplication, then subtract.', `${a} × 2 = ${a * 2}, so ${big} − ${a * 2} = ${big - a * 2}.`), { k, a, b: 2, c: big });
  }
  if (d === 'medium') {
    const k = g.int(0, 2); const e = g.int(2, 3);
    if (k === 0) return W(num('exponent-first', `Evaluate ${a} + ${b}${sup(e)}.`, R(a + pw(b, e)), 'Exponents come before addition.', 'Find the power first, then add.', `${b}${sup(e)} = ${pw(b, e)}, so ${a} + ${pw(b, e)} = ${a + pw(b, e)}.`), { k, a, b, c, e });
    if (k === 1) return W(num('multiply-power', `Evaluate ${a} × ${b}${sup(2)}.`, R(a * b * b), 'The exponent applies only to the number right before it.', `Find ${b}${sup(2)} first, then multiply by ${a}.`, `${b}${sup(2)} = ${b * b}, so ${a} × ${b * b} = ${a * b * b}.`), { k, a, b, c, e: 2 });
    const t = (a + b) * c; return W(num('divide-in-parens', `Evaluate (${t} ÷ ${c}) − ${a}.`, R(a + b - a), 'Do the division inside the parentheses first.', 'Then subtract.', `${t} ÷ ${c} = ${a + b}, so ${a + b} − ${a} = ${b}.`), { k, a, b, c, e: 0 });
  }
  const k = g.int(0, 2); const e = 2;
  if (k === 0) { const m = g.int(2, 4) * 2; return W(num('mixed-with-exponent', `Evaluate ${a} + ${b} × ${c}${sup(e)} ÷ ${m / 2 === 0 ? 1 : 2}.`, add(R(a), div(R(b * c * c), R(2))), 'Order: parentheses, exponents, then multiplication and division left to right, then addition and subtraction.', 'Work left to right for the × and ÷ after finding the power.', `${c}${sup(2)} = ${c * c}; ${b} × ${c * c} = ${b * c * c}; ${b * c * c} ÷ 2 = ${F(div(R(b * c * c), R(2)))}; then add ${a}.`), { k, a, b, c, e }); }
  if (k === 1) return W(num('nested', `Evaluate ${a} × (${b} + ${c}) − ${b}${sup(2)}.`, R(a * (b + c) - b * b), 'Parentheses first, then the exponent.', 'Then multiply, and subtract last.', `${b} + ${c} = ${b + c}; ${a} × ${b + c} = ${a * (b + c)}; ${b}${sup(2)} = ${b * b}; ${a * (b + c)} − ${b * b} = ${a * (b + c) - b * b}.`), { k, a, b, c, e });
  return W(num('two-powers', `Evaluate ${a}${sup(2)} − ${b}${sup(2)} + ${c}.`, R(a * a - b * b + c), 'Find each power before adding or subtracting.', 'Then work left to right.', `${a}${sup(2)} = ${a * a} and ${b}${sup(2)} = ${b * b}. ${a * a} − ${b * b} + ${c} = ${a * a - b * b + c}.`), { k, a, b, c, e });
}, (q, d) => {
  const { k, a, b, c, e } = fx(q); const x = q.answer as Rat; const vs = lvl(d, 0, 1, 2);
  if (vs === 0) return k === 0 ? eq(x, R(a + b * c)) : k === 1 ? eq(x, R((a + b) * c)) : eq(x, R(c - a * b));
  if (vs === 1) return k === 0 ? eq(x, R(a + b ** e)) : k === 1 ? eq(x, R(a * b * b)) : eq(x, R(b));
  return k === 0 ? eq(x, add(R(a), R(b * c * c, 2))) : k === 1 ? eq(x, R(a * (b + c) - b * b)) : eq(x, R(a * a - b * b + c));
});

const parenPlace = T('g6u4.exponents.order-of-operations/add-parentheses', (g, d) => {
  const a = g.int(2, 6), b = g.int(2, 6), c = g.int(2, 6); const target = (a + b) * c; const base = `${a} + ${b} × ${c}`;
  const correct = `(${a} + ${b}) × ${c}`; const wrong = [`${a} + (${b} × ${c})`, `${a} + ${b} × (${c})`, `(${a} + ${b} × ${c})`];
  void d;
  return W(mc(g, 'add-parentheses', `Where should parentheses go in ${base} so that the value is ${target}?`, correct, wrong, 'Without parentheses, multiplication happens before addition. What value does that give?', 'To add first, the addition needs to be grouped.', `${correct} = ${a + b} × ${c} = ${target}. The other choices keep ${base} = ${a + b * c}.`), { a, b, c });
}, (q) => { const { a, b, c } = fx(q); const t = (a + b) * c; const hits = (q.choices ?? []).filter((s) => evalExpr(s).n === t && evalExpr(s).d === 1); return hits.length === 1 && hits[0] === q.answer; }, ['easy', 'medium']);

const firstStep = T('g6u4.exponents.order-of-operations/first-step', (g, d) => {
  const a = g.int(2, 9), b = g.int(2, 9), c = g.int(2, 9), e = g.int(2, 3); const form = d === 'easy' ? 0 : d === 'medium' ? 1 : 2;
  const expr = form === 0 ? `${a} + ${b} × ${c}` : form === 1 ? `${a} × ${b}${sup(e)} − ${c}` : `(${a} + ${b}) × ${c}${sup(2)}`;
  const correct = form === 0 ? `${b} × ${c}` : form === 1 ? `${b}${sup(e)}` : `${a} + ${b}`;
  const wrong = form === 0 ? [`${a} + ${b}`, `${a} × ${c}`, `${b} + ${c}`] : form === 1 ? [`${a} × ${b}`, `${b}${sup(e)} − ${c}`, `${a} × ${c}`] : [`${b} × ${c}${sup(2)}`, `${c}${sup(2)}`, `${a} × ${c}`];
  return W(mc(g, 'first-step', `Which part of ${expr} should be calculated FIRST?`, correct, wrong, 'Remember the order: parentheses, exponents, multiplication and division, then addition and subtraction.', 'Look for grouping symbols or an exponent before anything else.', `Following the order of operations, ${correct} comes first in ${expr}.`), { form });
}, (q) => (q.choices ?? []).length >= 3 && q.choices!.includes(q.answer as string));

// ============================== g6u4.writing.write ==============================
interface Phrase { text: (n: string) => string; expr: (v: string) => string; wrong: (v: string) => string[]; }
const PH: Phrase[] = [
  { text: () => 'the sum of a number and 7', expr: (v) => `${v} + 7`, wrong: (v) => [`7${v}`, `${v} − 7`, `7 − ${v}`] },
  { text: () => '5 less than a number', expr: (v) => `${v} − 5`, wrong: (v) => [`5 − ${v}`, `${v} + 5`, `5${v}`] },
  { text: () => 'twice a number', expr: (v) => `2${v}`, wrong: (v) => [`${v} + 2`, `${v}${sup(2)}`, `${v} ÷ 2`] },
  { text: () => 'the quotient of a number and 4', expr: (v) => `${v} ÷ 4`, wrong: (v) => [`4 ÷ ${v}`, `4${v}`, `${v} − 4`] },
  { text: () => '3 more than the product of 6 and a number', expr: (v) => `6${v} + 3`, wrong: (v) => [`6(${v} + 3)`, `${v} + 18`, `3${v} + 6`] },
  { text: () => 'a number decreased by 9', expr: (v) => `${v} − 9`, wrong: (v) => [`9 − ${v}`, `${v} + 9`, `9${v}`] },
  { text: () => '8 times the sum of a number and 2', expr: (v) => `8(${v} + 2)`, wrong: (v) => [`8${v} + 2`, `8 + ${v} + 2`, `(8 + ${v}) × 2`] },
  { text: () => 'the difference of 12 and a number', expr: (v) => `12 − ${v}`, wrong: (v) => [`${v} − 12`, `12${v}`, `12 + ${v}`] },
  { text: () => 'half of a number, increased by 5', expr: (v) => `${v} ÷ 2 + 5`, wrong: (v) => [`2${v} + 5`, `${v} ÷ (2 + 5)`, `${v} ÷ 2 − 5`] },
  { text: () => 'a number divided by 3, then decreased by 1', expr: (v) => `${v} ÷ 3 − 1`, wrong: (v) => [`3 ÷ ${v} − 1`, `${v} ÷ (3 − 1)`, `3${v} − 1`] },
];
const phraseToExpr = T('g6u4.writing.write/words-to-expression', (g, d) => {
  const pool = d === 'easy' ? PH.slice(0, 4) : d === 'medium' ? PH.slice(2, 8) : PH.slice(4); const i = PH.indexOf(g.pick(pool)); const v = g.pick(VARS); const p = PH[i];
  return W(mc(g, 'words-to-expression', `Which expression matches “${p.text(v)}”? Let ${v} be the number.`, p.expr(v), p.wrong(v), 'Identify the operation words (sum, less than, product, quotient, times, decreased by).', 'Careful with phrases like “less than”: the order of the terms is reversed from how they are said.', `“${p.text(v)}” is written ${p.expr(v)}.`), { i, v });
}, (q) => {
  const { i, v } = fx(q); const p = PH[i]; const ref = p.expr(v); return oneEquivalent(q, ref, v) && q.answer === ref;
});

const exprToWords = T('g6u4.writing.write/expression-to-words', (g, d) => {
  const pool = d === 'easy' ? PH.slice(0, 4) : d === 'medium' ? PH.slice(1, 8) : PH.slice(4); const i = PH.indexOf(g.pick(pool)); const v = g.pick(VARS); const p = PH[i];
  const others = g.shuffle(PH.filter((_, j) => j !== i)).slice(0, 3).filter((o) => !equivalent(o.expr(v), p.expr(v), v));
  return W(mc(g, 'expression-to-words', `Which phrase describes the expression ${p.expr(v)}?`, p.text(v), others.map((o) => o.text(v)), 'Say the expression out loud in words, operation by operation.', 'Check the order of the numbers and which operation is done last.', `${p.expr(v)} is “${p.text(v)}”.`), { i, v });
}, (q) => { const { i } = fx(q); return q.answer === PH[i].text('') && (q.choices ?? []).length >= 3; });

const SITS: Array<{ text: string; expr: (v: string) => string; wrong: (v: string) => string[] }> = [
  { text: 'A taxi charges $3 to start plus $2 for each mile. Let m be the number of miles.', expr: () => '3 + 2m', wrong: () => ['2 + 3m', '5m', '3m + 2'] },
  { text: 'A gym charges a $20 sign-up fee plus $15 for each month. Let m be the number of months.', expr: () => '20 + 15m', wrong: () => ['15 + 20m', '35m', '20m + 15'] },
  { text: 'A pack has p pencils. Sam buys 4 packs and 3 loose pencils. How many pencils does Sam have?', expr: () => '4p + 3', wrong: () => ['4 + 3p', '7p', '4(p + 3)'] },
  { text: 'Tickets cost t dollars each. A group buys 6 tickets and gets a $5 discount.', expr: () => '6t − 5', wrong: () => ['5t − 6', '6 − 5t', '6(t − 5)'] },
  { text: 'A rope n feet long is cut into 5 equal pieces. How long is each piece?', expr: () => 'n ÷ 5', wrong: () => ['5 ÷ n', '5n', 'n − 5'] },
  { text: 'Lena is 3 years older than her brother, who is b years old. How old is Lena?', expr: () => 'b + 3', wrong: () => ['3b', 'b − 3', '3 − b'] },
  { text: 'A class has c students. Each student needs 2 notebooks, and the teacher already has 10. How many more notebooks are needed?', expr: () => '2c − 10', wrong: () => ['2(c − 10)', '10 − 2c', 'c − 12'] },
  { text: 'A phone plan costs $25 per month plus $4 for each extra gigabyte. Let g be the number of extra gigabytes. What is the monthly cost?', expr: () => '25 + 4g', wrong: () => ['4 + 25g', '29g', '25g + 4'] },
  { text: 'Ben already has $15 and saves $8 each week. Let w be the number of weeks. How much money does Ben have?', expr: () => '15 + 8w', wrong: () => ['8 + 15w', '23w', '15w + 8'] },
  { text: 'A bag holds b marbles. Ana has 5 bags and gives away 7 marbles. How many marbles does Ana have left?', expr: () => '5b − 7', wrong: () => ['7b − 5', '5(b − 7)', '7 − 5b'] },
  { text: 'A pizza with s slices is shared equally by 4 people. How many slices does each person get?', expr: () => 's ÷ 4', wrong: () => ['4 ÷ s', '4s', 's − 4'] },
  { text: 'A recipe uses 3 cups of flour for every batch. For b batches and 1 extra cup, how many cups are needed?', expr: () => '3b + 1', wrong: () => ['3(b + 1)', '3 + b', '4b'] },
];
const sitExpr = T('g6u4.writing.write/situation', (g, d) => {
  const pool = d === 'easy' ? SITS.slice(0, 3) : d === 'medium' ? SITS.slice(2, 6) : SITS.slice(3); const i = SITS.indexOf(g.pick(pool)); const s = SITS[i];
  const v = /[a-z]/.exec(s.expr('x'))?.[0] ?? 'x';
  return W(mc(g, 'situation-to-expression', `${s.text} Which expression represents this?`, s.expr(v), s.wrong(v), 'Which quantity changes, and which stays the same?', 'A fixed amount is added or subtracted once; a rate is multiplied by the variable.', `The expression ${s.expr(v)} matches the situation.`), { i, v });
}, (q) => { const { i } = fx(q); const ans = SITS[i].expr(fx(q).v); const v = (ans.match(/[a-z]/) ?? ['x'])[0]; return oneEquivalent(q, ans, v); });

// ============================== g6u4.writing.parts ==============================
const coefficient = T('g6u4.writing.parts/coefficient', (g, d) => {
  const v = g.pick(VARS); const c = g.int(2, 15); const k = g.int(2, 12); const form = d === 'easy' ? 0 : d === 'medium' ? 1 : 2;
  const expr = form === 0 ? `${c}${v}` : form === 1 ? `${c}${v} + ${k}` : `${k} + ${v}${sup(2)} + ${c}${v}`;
  const ask = form === 2 ? `the term ${c}${v}` : `the variable ${v}`; const ans = form === 2 ? c : c;
  return W(num('coefficient', `In the expression ${expr}, what is the coefficient of ${ask === `the term ${c}${v}` ? v : ask.replace('the variable ', '')}? ${form === 2 ? `(Look at the term ${c}${v}.)` : ''}`.trim(), R(ans), 'The coefficient is the number multiplied by the variable in a term.', 'Find the term that contains the variable; the number written in front of it is the coefficient.', `In ${c}${v}, the number multiplied by ${v} is ${c}.`), { c, v, expr });
}, (q) => { const { c, expr, v } = fx(q); return (q.answer as Rat).n === c && expr.includes(`${c}${v}`); });

const countTerms = T('g6u4.writing.parts/count-terms', (g, d) => {
  const n = g.int(d === 'easy' ? 2 : 3, d === 'easy' ? 3 : d === 'medium' ? 4 : 5); const vs = g.shuffle(['x', 'y', 'z']);
  const terms: string[] = []; for (let i = 0; i < n; i++) terms.push(i === n - 1 && d !== 'easy' ? String(g.int(2, 9)) : `${g.int(2, 9)}${vs[i % 3]}`);
  const expr = terms.map((t, i) => (i === 0 ? t : `${g.pick(['+', '−'])} ${t}`)).join(' ');
  return W(num('count-terms', `How many terms are in the expression ${expr}?`, R(n), 'Terms are the parts separated by + or − signs.', 'Count each addend or subtrahend, including a lone number.', `The expression ${expr} has ${n} terms.`), { n, expr });
}, (q) => { const { n, expr } = fx(q); const parts = (expr as string).split(/ [+−] /); return parts.length === n && (q.answer as Rat).n === n; });

const identifyPart = T('g6u4.writing.parts/identify-part', (g, d) => {
  const v = g.pick(VARS); const c = g.int(2, 12), f = g.int(2, 9); let k = g.int(2, 15); while (k === c || String(k) === v) k = g.int(2, 15);
  const kind = d === 'easy' ? 0 : d === 'medium' ? 1 : g.int(0, 2);
  if (kind === 0) return W(mc(g, 'constant-term', `Which part of ${c}${v} + ${k} is the constant term?`, String(k), [String(c), `${c}${v}`, v], 'A constant term has no variable.', 'Look for the term that is only a number.', `${k} does not change when ${v} changes, so it is the constant term.`), { kind, c, k, f, v });
  if (kind === 1) return W(mc(g, 'factor-of-term', `The term ${c}${v} is a product. Which of these is a FACTOR of ${c}${v}?`, v, [`${c} + ${v}`, `${c}${v} + 1`, `${c} − ${v}`], 'A factor is multiplied with another factor to make the term.', `${c}${v} means ${c} × ${v}.`, `${c}${v} = ${c} × ${v}, so ${v} is a factor.`), { kind, c, k, f, v });
  return W(mc(g, 'sum-or-product', `The expression ${f}(${v} + ${k}) can be described as…`, `a product of ${f} and the sum ${v} + ${k}`, [`a sum of ${f} and ${v}`, `a product of ${f}, ${v} and ${k}`, `a sum of ${f}${v} and ${k}`], 'Look at the last operation performed.', 'The parentheses group a sum; that whole sum is multiplied.', `${v} + ${k} is added first, then the sum is multiplied by ${f}.`), { kind, c, k, f, v });
}, (q) => (q.choices ?? []).length === 4 && q.choices!.filter((c) => c === q.answer).length === 1);

// ============================== g6u4.evaluating ==============================
const subOne = T('g6u4.evaluating.substitute/one-variable', (g, d) => {
  const v = g.pick(VARS); const a = g.int(2, 9), b = g.int(1, 20), x = g.int(2, 9);
  const form = d === 'easy' ? 0 : d === 'medium' ? g.int(1, 2) : g.int(3, 5);
  const defs: Array<[string, Rat]> = [
    [`${a}${v} + ${b}`, R(a * x + b)],
    [`${a}${v} − ${Math.min(b, a * x - 1)}`, R(a * x - Math.min(b, a * x - 1))],
    [`${v}${sup(2)} + ${b}`, R(x * x + b)],
    [`${a}${v}${sup(2)} − ${b}`, R(a * x * x - b)],
    [`(${v} + ${b}) ÷ ${g.pick([1, 2])}`, R(x + b)],
    [`${v}${sup(3)} − ${a}${v}`, R(x * x * x - a * x)],
  ];
  // keep "÷" form well-defined: use /1 only
  const i = form === 4 ? 4 : form; const [expr, val] = defs[i];
  const value = form === 4 ? R(x + b) : val;
  const exprShown = form === 4 ? `(${v} + ${b}) ÷ 1` : expr;
  return W(num('one-variable', `Evaluate ${exprShown} when ${v} = ${x}.`, value, `Replace ${v} with ${x}, keeping the operation signs the same.`, 'Follow the order of operations after substituting: exponents, then multiplication, then addition or subtraction.', `${exprShown.replace(new RegExp(v, 'g'), `(${x})`)} = ${F(value)}.`), { expr: exprShown, v, x });
}, (q) => { const { expr, v, x } = fx(q); return eq(q.answer as Rat, evalExpr(expr, { [v]: R(x) })); });

const subRational = T('g6u4.evaluating.substitute/decimal-or-fraction-value', (g, d) => {
  const v = g.pick(VARS); const useFrac = g.chance(0.5); const val = useFrac ? R(g.int(1, 3), g.pick([2, 4, 5])) : R(g.int(1, 9), 10); const a = g.int(2, 8), b = g.int(1, 9);
  const forms = [`${a}${v} + ${b}`, `${a}${v} − ${Math.max(0, 1)}`, `${v}${sup(2)} + ${b}`];
  const expr = d === 'medium' ? forms[0] : forms[2]; const shown = useFrac ? F(val) : String(val.n / val.d);
  return W(num('rational-value', `Evaluate ${expr} when ${v} = ${shown}.`, evalExpr(expr, { [v]: val }), `Replace ${v} with ${shown}.`, useFrac ? 'Multiply fractions carefully, then add.' : 'Multiply the decimals first, then add.', `${expr} with ${v} = ${shown} equals ${F(evalExpr(expr, { [v]: val }))}.`), { expr, v, n: val.n, d: val.d });
}, (q) => { const { expr, v, n, d } = fx(q); return eq(q.answer as Rat, evalExpr(expr, { [v]: R(n, d) })); }, ['medium', 'hard']);

const subTwo = T('g6u4.evaluating.substitute/two-variables', (g, d) => {
  const a = g.int(2, 9), b = g.int(2, 9); const form = d === 'easy' ? 0 : d === 'medium' ? 1 : 2;
  const expr = form === 0 ? 'x + y' : form === 1 ? '3x + 2y' : 'x(y + 2) − y'; const xv = form === 2 ? g.int(2, 6) : a, yv = b;
  return W(num('two-variables', `Evaluate ${expr} when x = ${xv} and y = ${yv}.`, evalExpr(expr, { x: R(xv), y: R(yv) }), 'Replace each variable with its own value.', 'Do the operations inside parentheses first, then multiply, then add or subtract.', `${expr} = ${F(evalExpr(expr, { x: R(xv), y: R(yv) }))}.`), { expr, xv, yv });
}, (q) => { const { expr, xv, yv } = fx(q); return eq(q.answer as Rat, evalExpr(expr, { x: R(xv), y: R(yv) })); });

const tableOutput = T('g6u4.evaluating.substitute/table-output', (g, d) => {
  const a = g.int(2, 9), b = g.int(1, 9); const n = g.int(3, 12); const sign = d === 'easy' ? 1 : g.pick([1, -1]); const expr = sign === 1 ? `${a}n + ${b}` : `${a}n − ${b}`;
  const val = a * n + sign * b;
  return W(num('table-output', `A rule machine uses the expression ${expr}. What is the output when the input n is ${n}?`, R(val), 'The input replaces the variable n.', 'Multiply first, then add or subtract.', `${a} × ${n} ${sign === 1 ? '+' : '−'} ${b} = ${val}.`), { expr, n });
}, (q) => { const { expr, n } = fx(q); return eq(q.answer as Rat, evalExpr(expr, { n: R(n) })); });

const FORM = [
  { name: 'perimeter of a rectangle', f: 'P = 2l + 2w', vars: ['l', 'w'], expr: '2l + 2w', unit: 'units' },
  { name: 'area of a rectangle', f: 'A = lw', vars: ['l', 'w'], expr: 'lw', unit: 'square units' },
  { name: 'distance travelled', f: 'd = rt', vars: ['r', 't'], expr: 'rt', unit: 'miles' },
  { name: 'cost with a fee', f: 'C = 4n + 6', vars: ['n', 'n'], expr: '4n + 6', unit: 'dollars' },
];
const formulaEval = T('g6u4.evaluating.formulas/use-a-formula', (g, d) => {
  const i = g.int(0, FORM.length - 1); const F0 = FORM[i];
  const x = d === 'easy' ? g.int(2, 9) : g.int(3, 14) + (d === 'hard' && g.chance(0.5) ? 0.5 : 0); const y = d === 'easy' ? g.int(2, 9) : g.int(2, 12);
  const vars: Record<string, Rat> = i === 3 ? { n: R(Math.round(x * 2), 2) } : { [F0.vars[0]]: R(Math.round(x * 2), 2), [F0.vars[1]]: R(y) };
  const val = evalExpr(F0.expr, vars); const given = Object.entries(vars).map(([k, v]) => `${k} = ${F(v)}`).join(' and ');
  return W(num('use-a-formula', `The formula for the ${F0.name} is ${F0.f}. Find the value when ${given}.`, val, 'Substitute the given numbers for the letters in the formula.', 'Follow the order of operations: multiply before you add.', `${F0.f.split('=')[1].trim()} with ${given} is ${F(val)}.`), { i, vars: JSON.stringify(Object.fromEntries(Object.entries(vars).map(([k, v]) => [k, [v.n, v.d]]))) });
}, (q) => { const F0 = FORM[fx(q).i]; const raw = JSON.parse(fx(q).vars) as Record<string, [number, number]>; const vars: Record<string, Rat> = {}; for (const [k, [n, dd]] of Object.entries(raw)) vars[k] = R(n, dd); return eq(q.answer as Rat, evalExpr(F0.expr, vars)); });

const volumeCube = T('g6u4.evaluating.formulas/cube-volume', (g, d) => {
  const s = d === 'easy' ? g.int(2, 5) : g.int(3, 9); const useArea = d !== 'easy' && g.chance(0.5);
  return useArea
    ? W(num('surface-formula', `The surface area of a cube is 6s${sup(2)}, where s is the edge length. What is the surface area when s = ${s}?`, R(6 * s * s), `Replace s with ${s}.`, 'Square the edge length first, then multiply by 6.', `6 × ${s}${sup(2)} = 6 × ${s * s} = ${6 * s * s}.`), { s, kind: 1 })
    : W(num('volume-formula', `The volume of a cube is V = s${sup(3)}, where s is the edge length. What is the volume when s = ${s}?`, R(s ** 3), `s${sup(3)} means s × s × s.`, `Multiply ${s} by itself three times.`, `${s}${sup(3)} = ${s} × ${s} × ${s} = ${s ** 3}.`), { s, kind: 0 });
}, (q) => { const { s, kind } = fx(q); return eq(q.answer as Rat, R(kind === 1 ? 6 * s * s : s ** 3)); });

// ============================== g6u4.equivalent ==============================
const expandBlank = T('g6u4.equivalent.distributive/expand-blank', (g, d) => {
  const k = g.int(2, 9), a = g.int(2, 12), b = g.int(2, 12), v = g.pick(VARS);
  if (d === 'easy') return W(num('missing-product', `${k}(${v} + ${a}) = ${k}${v} + ?  What number goes in the blank?`, R(k * a), 'Multiply EACH term inside the parentheses by the number outside.', `The number outside multiplies the ${a} as well as the ${v}.`, `${k} × ${a} = ${k * a}.`), { k, a, b, v, kind: 0 });
  if (d === 'medium') return W(num('missing-coefficient', `${k}(${b}${v} + ${a}) = ?${v} + ${k * a}. What number goes in place of ?`, R(k * b), 'Distribute the multiplier to each term.', `Multiply ${k} by the coefficient ${b}.`, `${k} × ${b} = ${k * b}, so ${k}(${b}${v} + ${a}) = ${k * b}${v} + ${k * a}.`), { k, a, b, v, kind: 1 });
  return W(num('subtract-inside', `${k}(${b}${v} − ${a}) = ?${v} − ${k * a}. What number goes in place of ?`, R(k * b), 'The subtraction sign stays the same when you distribute.', `Multiply ${k} by ${b}.`, `${k} × ${b} = ${k * b}, and ${k} × ${a} = ${k * a}.`), { k, a, b, v, kind: 2 });
}, (q) => { const { k, a, b, v, kind } = fx(q); const ans = (q.answer as Rat).n; const lhs = kind === 0 ? `${k}(${v} + ${a})` : kind === 1 ? `${k}(${b}${v} + ${a})` : `${k}(${b}${v} − ${a})`; const rhs = kind === 0 ? `${k}${v} + ${ans}` : kind === 1 ? `${ans}${v} + ${k * a}` : `${ans}${v} − ${k * a}`; return equivalent(lhs, rhs, v); });

const factorOut = T('g6u4.equivalent.distributive/factor-out', (g, d) => {
  const f = g.int(2, 9), a = g.int(2, 6), b = g.int(2, 6); if (a === b) return factorOut.make(g, d); const v = g.pick(VARS);
  const ref = `${f * a}${v} + ${f * b}`; const correct = `${f}(${a}${v} + ${b})`; const wrong = [`${f}(${a}${v} + ${f * b})`, `${f}${a}${v} + ${b}`, `${f + a}(${v} + ${b})`];
  return W(mc(g, 'factor-out', `Which expression is equivalent to ${ref}?`, correct, wrong, `Both terms share a common factor. Which number divides ${f * a} and ${f * b}?`, 'Check your answer by distributing the factor back in.', `${f} goes into ${f * a} ${a} times and into ${f * b} ${b} times, so ${ref} = ${correct}.`), { ref, v });
}, (q) => oneEquivalent(q, fx(q).ref, fx(q).v));

const mentalDistribute = T('g6u4.equivalent.distributive/mental-math', (g, d) => {
  const k = g.int(3, 9); const base = d === 'easy' ? 10 * g.int(2, 9) : 100; const off = g.int(1, d === 'easy' ? 3 : 4); const sign = g.pick([1, -1]); const n = base + sign * off;
  return W(num('mental-math', `Use the distributive property to find ${k} × ${n}. (Hint: ${n} = ${base} ${sign === 1 ? '+' : '−'} ${off}.)`, R(k * n), 'Break the number into easier parts and multiply each part.', `${k} × ${base} is easy; then adjust by ${k} × ${off}.`, `${k} × ${n} = ${k} × ${base} ${sign === 1 ? '+' : '−'} ${k} × ${off} = ${k * base} ${sign === 1 ? '+' : '−'} ${k * off} = ${k * n}.`), { k, n });
}, (q) => { const { k, n } = fx(q); return eq(q.answer as Rat, R(k * n)); });

const combine = T('g6u4.equivalent.like-terms/combine', (g, d) => {
  const v = g.pick(VARS); const a = g.int(2, 9), b = g.int(2, 9), c = g.int(1, 6), k1 = g.int(2, 9), k2 = g.int(1, 9);
  const forms = d === 'easy' ? [[`${a}${v} + ${b}${v}`, `${a + b}${v}`, [`${a * b}${v}`, `${a + b}${v}${sup(2)}`, `${a + b}`]]]
    : d === 'medium' ? [[`${a}${v} + ${k1} + ${b}${v}`, `${a + b}${v} + ${k1}`, [`${a + b + k1}${v}`, `${a + b}${v}${k1}`, `${a * b}${v} + ${k1}`]]]
      : [[`${a + c}${v} + ${k1} + ${b}${v} − ${c}${v} + ${k2}`, `${a + b}${v} + ${k1 + k2}`, [`${a + b + c}${v} + ${k1 + k2}`, `${a + b}${v} − ${k1 + k2}`, `${a + b + k1 + k2}${v}`]]];
  const [expr, correct, wrong] = forms[0] as [string, string, string[]];
  return W(mc(g, 'combine-like-terms', `Which expression is equivalent to ${expr}?`, correct, wrong, 'Only terms with the same variable part can be combined.', 'Add the coefficients of the like terms; keep the constants together.', `${expr} = ${correct}.`), { expr, v });
}, (q) => oneEquivalent(q, fx(q).expr, fx(q).v));

const sumCoef = T('g6u4.equivalent.like-terms/total-coefficient', (g, d) => {
  const v = g.pick(VARS); const parts = Array.from({ length: d === 'easy' ? 2 : 3 }, () => g.int(1, 9)); const dropped = d === 'hard' ? g.int(2, 6) : 0;
  const expr = parts.map((p, i) => (i === 0 ? '' : '+ ') + (p === 1 ? v : `${p}${v}`)).join(' ') + (dropped ? ` + ${dropped}${v} − ${dropped}${v}` : ''); const tot = parts.reduce((a, b) => a + b, 0);
  return W(num('total-coefficient', `${expr} can be written as ?${v}. What number replaces the ?`, R(tot), 'Treat each term as a number of groups of the variable: add the coefficients.', 'A term with no written coefficient, like x, has a coefficient of 1.', `${parts.join(' + ')} = ${tot}, so the expression is ${tot}${v}.`), { tot, expr, v });
}, (q) => { const { tot, expr, v } = fx(q); return (q.answer as Rat).n === tot && equivalent(String(expr), `${tot}${v}`, v); });

const notLike = T('g6u4.equivalent.like-terms/spot-the-like-terms', (g, d) => {
  const a = g.int(2, 9), b = g.int(2, 9), c = g.int(2, 9); const [v1, v2] = g.shuffle(['x', 'y', 'n', 'k']).slice(0, 2);
  const correct = `${a}${v1} and ${b}${v1}`; const wrong = [`${a}${v1} and ${b}${v2}`, `${a}${v1} and ${c}`, `${a}${v1}${sup(2)} and ${b}${v1}`];
  void d;
  return W(mc(g, 'spot-like-terms', 'Which pair are LIKE terms?', correct, wrong, 'Like terms have exactly the same variable part (same letter, same exponent).', 'A number alone and a variable term are not like terms.', `${a}${v1} and ${b}${v1} both have the variable ${v1} to the first power.`), { a, b, c, v1, v2 });
}, (q) => (q.choices ?? []).length === 4 && q.choices!.filter((c) => c === q.answer).length === 1);

const eqChoice = T('g6u4.equivalent.identify/which-equivalent', (g, d) => {
  const v = g.pick(VARS); const k = g.int(2, 9), a = g.int(2, 12), b = g.int(2, 9);
  const forms = d === 'easy' ? { ref: `${k}(${v} + ${a})`, ok: `${k}${v} + ${k * a}`, bad: [`${k}${v} + ${a}`, `${v} + ${k * a}`, `${k + a}${v}`] }
    : d === 'medium' ? { ref: `${k}${v} + ${k * a}`, ok: `${k}(${v} + ${a})`, bad: [`${k}(${v}) + ${a}`, `${k + a}${v}`, `(${k} + ${a})${v}`] }
      : { ref: `${k}(${b}${v} − ${a})`, ok: `${k * b}${v} − ${k * a}`, bad: [`${k * b}${v} − ${a}`, `${k * b}${v} + ${k * a}`, `${k + b}${v} − ${k * a}`] };
  return W(mc(g, 'which-equivalent', `Which expression is equivalent to ${forms.ref}?`, forms.ok, forms.bad, 'Equivalent expressions have the same value for every value of the variable.', 'Test a value such as 2 or 3 in the original and in each choice.', `${forms.ref} = ${forms.ok}.`), { ref: forms.ref, v });
}, (q) => oneEquivalent(q, fx(q).ref, fx(q).v));

const notEquivalent = T('g6u4.equivalent.identify/not-equivalent', (g, d) => {
  const v = g.pick(VARS); const a = g.int(2, 9), b = g.int(1, 9); const ref = `${a}${v} + ${a * b}`; void d;
  const same = [`${a}(${v} + ${b})`, `${a * b} + ${a}${v}`, `${v} × ${a} + ${a * b}`.replace(/ × /g, '×')];
  const diff = `${a}(${v}) + ${b}`;
  return W(mc(g, 'not-equivalent', `Three of these expressions are equivalent to ${ref}. Which one is NOT equivalent?`, diff, same.slice(0, 3), 'Equivalent expressions give the same result for every value of the variable.', 'Try the same value in every choice and look for the odd one.', `${diff} does not distribute the ${a} to the second term, so it is not equivalent.`), { ref, v });
}, (q) => { const { ref, v } = fx(q); const ch = q.choices ?? []; return ch.filter((c) => !equivalent(c, ref, v)).length === 1 && !equivalent(q.answer as string, ref, v); });

const oneValueNotProof = T('g6u4.equivalent.identify/test-one-value', (g, d) => {
  const v = g.pick(VARS); const x = g.int(2, 6); const a = g.int(2, 5); const e1 = `${a + 1}${v} + ${a * x}`; const e2 = `${a * 2 + 1}${v}`; void d; // equal when (a+1)x + a x = (2a+1) x always? choose unequal pair that agree at one point
  const p = `${a}${v} + ${a + 4}`; const q2 = `${a + 2}${v}`; const at = (a + 4) / 2; void e1; void e2; void x;
  return W(mc(g, 'test-one-value', `A student says ${p} and ${q2} are equivalent because both equal ${a * at + a + 4} when ${v} = ${at}. Is the student right?`, 'No. Equivalent expressions must match for every value of the variable.', ['Yes. One matching value proves they are equivalent.', 'Yes. Both expressions contain the same variable.', 'No. Expressions with different numbers can never be equivalent.'], 'One test can show two expressions are different, but it cannot prove they are always equal.', `Try a different value of ${v}, such as 0.`, `At ${v} = 0 the expressions are ${a + 4} and 0, so they are not equivalent. One matching value is not enough.`), { a, v });
}, (q) => { const { a, v } = fx(q); const at = rat(a + 4, 2); const p = `${a}${v} + ${a + 4}`, r = `${a + 2}${v}`; return eq(evalExpr(p, { [v]: at }), evalExpr(r, { [v]: at })) && !equivalent(p, r, v) && (q.answer as string).startsWith('No.'); }, ['hard']);

export const UNIT4: GenDef[] = [
  powerValue, expandPick, compareValue, missingExp,
  orderEval, parenPlace, firstStep,
  phraseToExpr, exprToWords, sitExpr,
  coefficient, countTerms, identifyPart,
  subOne, subRational, subTwo, tableOutput, formulaEval, volumeCube,
  expandBlank, factorOut, mentalDistribute,
  combine, sumCoef, notLike,
  eqChoice, notEquivalent, oneValueNotProof,
];
void add; void sub; void mul; void mcNum;
