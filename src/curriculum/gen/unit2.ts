// Unit 2 (g6u2): fraction and decimal operations (6.NS.1-3). Original wording. Every value is chosen so the answer is exact; the
// standard-limit note: Grade 6 divides FRACTION BY FRACTION (6.NS.1); other fraction work (add/subtract/multiply) is Grade 5 and
// is not claimed here.
import { add, div, eq, gcd, mul, parseRational, rat, sub, type Rat } from '../rational';
import { Dec, F, mc, mcNum, num, type Diff, type GQ } from './kit';
import type { GenDef } from './types';

const T = (id: string, make: GenDef['make'], verify: GenDef['verify'], diffs?: Diff[]): GenDef => ({ id, skill: id.split('/')[0], make, verify, ...(diffs ? { diffs } : {}) });
const W = (q: GQ, facts: GQ['facts']): GQ => ({ ...q, facts });
const lvl = <A,>(d: Diff, e: A, m: A, h: A): A => (d === 'easy' ? e : d === 'medium' ? m : h);
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const fx = (q: GQ) => q.facts as Record<string, any>;
const R = (n: number, dd = 1) => rat(n, dd);
const d1 = (n: number) => Dec(rat(n, 10));
const d2 = (n: number) => Dec(rat(n, 100));
const d3 = (n: number) => Dec(rat(n, 1000));
const m2 = (n: number) => `$${(n / 100).toFixed(2)}`;
const pf = (s: string): Rat | null => parseRational(s);
const fmtMixed = (r: Rat) => F(r, true);

// ============================== g6u2.fraction-division.quotient ==============================
const divideFractions = T('g6u2.fraction-division.quotient/divide-fractions', (g, d) => {
  let x: Rat, y: Rat, hint1: string, hint2: string, shape: string;
  if (d === 'easy') {
    const w = g.int(2, 9), k = g.int(2, 8); x = R(w); y = R(1, k); shape = 'whole-by-unit';
    hint1 = `Ask how many pieces of size 1/${k} fit into ${w}.`; hint2 = `Each whole holds ${k} pieces of size 1/${k}, so use that for every whole.`;
  } else if (d === 'medium') {
    const b = g.int(2, 8), a = g.int(1, b - 1), dd = g.int(2, 8), c = g.int(1, dd - 1); x = R(a, b); y = R(c, dd); shape = 'fraction-by-fraction';
    hint1 = 'Dividing by a fraction is the same as multiplying by its reciprocal.'; hint2 = 'Flip the second fraction (swap its numerator and denominator), multiply, then simplify.';
  } else {
    const b = g.int(2, 6), a = g.int(1, b - 1), w = g.int(1, 4), dd = g.int(2, 8), c = g.int(1, dd - 1); x = R(w * b + a, b); y = R(c, dd); shape = 'mixed-by-fraction';
    hint1 = 'Write the mixed number as an improper fraction first.'; hint2 = 'Then multiply by the reciprocal of the second fraction and simplify.';
  }
  const ans = div(x, y);
  const xs = d === 'hard' ? fmtMixed(x) : F(x), ys = F(y);
  return W(num(shape, `What is ${xs} ÷ ${ys}?`, ans, hint1, hint2, `${xs} ÷ ${ys} = ${F(x)} × ${F(R(y.d, y.n))}, which simplifies to ${F(ans)}.`), { n1: x.n, d1: x.d, n2: y.n, d2: y.d });
}, (q) => { const { n1, d1: e1, n2, d2: e2 } = fx(q); return eq(mul(q.answer as Rat, R(n2, e2)), R(n1, e1)); });

const missingFactor = T('g6u2.fraction-division.quotient/missing-factor', (g, d) => {
  const q = d === 'easy' ? R(g.int(2, 9)) : d === 'medium' ? R(g.int(1, 9), g.int(2, 5)) : R(g.int(3, 17), g.int(2, 6));
  let c = g.int(1, 5), dd = g.int(c + 1, 8);
  if (gcd(c, dd) !== 1) { c = 1; dd = g.int(2, 8); }
  const y = R(c, dd); const prod = mul(q, y);
  return W(num('missing-factor', `The equation ? × ${F(y)} = ${F(prod)} is true. What number goes in the box?`, q, 'Multiplication and division undo each other. Which division gives the missing factor?', `Divide the product by ${F(y)}, using the reciprocal.`, `? = ${F(prod)} ÷ ${F(y)} = ${F(q)}. Check: ${F(q)} × ${F(y)} = ${F(prod)}.`), { n: prod.n, d: prod.d, c: y.n, e: y.d });
}, (q) => { const { n, d: dd, c, e } = fx(q); return eq(mul(q.answer as Rat, R(c, e)), R(n, dd)); });

const valueChoice = T('g6u2.fraction-division.quotient/which-value', (g, d) => {
  const b = g.int(2, 8), a = g.int(1, b + (d === 'easy' ? 0 : 3)), dd = g.int(2, 8), c = g.int(1, dd - 1);
  const x = R(a, b), y = R(c, dd); const ans = div(x, y);
  const wrong = [mul(x, y), div(y, x), mul(x, R(dd, c) /* not reciprocal of the divisor's meaning: kept distinct below */)].filter((w) => !eq(w, ans));
  const bad = [mul(x, y), div(y, x), div(R(b, a), y), mul(R(b, a), R(dd, c)), sub(x, y)].filter((w) => w.n > 0);
  void wrong;
  return W(mcNum(g, 'which-value', `Which is the value of ${F(x)} ÷ ${F(y)}?`, ans, bad, 'Dividing by a fraction means multiplying by its reciprocal.', 'Only the SECOND fraction is flipped. The first stays as it is.', `${F(x)} ÷ ${F(y)} = ${F(x)} × ${F(R(dd, c))} = ${F(ans)}.`), { n1: x.n, d1: x.d, n2: y.n, d2: y.d });
}, (q) => {
  const { n1, d1: e1, n2, d2: e2 } = fx(q); const exp = div(R(n1, e1), R(n2, e2));
  return (q.choices ?? []).filter((c) => { const v = pf(c); return !!v && eq(v, exp); }).length === 1;
});

const reciprocalPick = T('g6u2.fraction-division.quotient/reciprocal-step', (g) => {
  let first = R(1, 2), second = R(1, 3);
  for (;;) {
    const b = g.int(2, 9), a = g.int(1, b - 1), dd = g.int(2, 9), c = g.int(1, dd - 1); first = R(a, b); second = R(c, dd);
    const exp = div(first, second);
    const vals = [mul(R(first.d, first.n), second), mul(first, second), mul(R(first.d, first.n), R(second.d, second.n))];
    if (!eq(first, second) && vals.every((v) => !eq(v, exp)) && new Set(vals.map((v) => F(v))).size === 3 && first.n > 1 && second.n > 1) break;
  }
  const correct = `${F(first)} × ${F(R(second.d, second.n))}`;
  const wrong = [`${F(R(first.d, first.n))} × ${F(second)}`, `${F(first)} × ${F(second)}`, `${F(R(first.d, first.n))} × ${F(R(second.d, second.n))}`];
  return W(mc(g, 'reciprocal-step', `Which multiplication is equal to ${F(first)} ÷ ${F(second)}?`, correct, wrong, 'Which of the two fractions gets flipped when you rewrite a division as a multiplication?', 'The divisor (the number after ÷) becomes its reciprocal. The first fraction stays.', `Dividing by ${F(second)} is multiplying by its reciprocal ${F(R(second.d, second.n))}.`), { n1: first.n, d1: first.d, n2: second.n, d2: second.d });
}, (q) => {
  const { n1, d1: e1, n2, d2: e2 } = fx(q); const exp = div(R(n1, e1), R(n2, e2));
  const val = (s: string): Rat | null => { const m = /^(\S+) × (\S+)$/.exec(s); if (!m) return null; const x = pf(m[1]), y = pf(m[2]); return x && y ? mul(x, y) : null; };
  const hit = (q.choices ?? []).filter((c) => { const v = val(c); return !!v && eq(v, exp); }); return hit.length === 1 && hit[0] === q.answer;
});

// ============================== g6u2.fraction-division.word ==============================
const SERVING = [{ it: 'rice', u: 'cups', per: 'serving' }, { it: 'trail mix', u: 'pounds', per: 'bag' }, { it: 'flour', u: 'cups', per: 'batch' }, { it: 'fruit punch', u: 'liters', per: 'pitcher' }, { it: 'soil', u: 'bags', per: 'planter' }];
const servings = T('g6u2.fraction-division.word/how-many-servings', (g, d) => {
  const [n] = g.names(); const c = g.pick(SERVING);
  const per = d === 'easy' ? R(1, g.int(2, 6)) : R(g.int(1, 3), g.int(2, 6)); const count = g.int(2, d === 'hard' ? 9 : 6);
  const have = mul(per, R(count));
  const haveTxt = d === 'hard' ? fmtMixed(add(have, per)) : F(have);
  const total = d === 'hard' ? add(have, per) : have; const cnt = div(total, per);
  return W(num('how-many-servings', `${n} has ${haveTxt} ${c.u} of ${c.it}. Each ${c.per} uses ${F(per)} ${c.u === 'bags' ? 'of a bag' : c.u.replace(/s$/, '')}. How many ${c.per === 'serving' ? 'servings' : c.per + 's'} can ${n} make?`, cnt, 'Ask how many groups of the size of one portion fit into the total amount.', 'Divide the total by the amount for one portion.', `${F(total)} ÷ ${F(per)} = ${F(cnt)}.`), { tn: total.n, td: total.d, pn: per.n, pd: per.d });
}, (q) => { const { tn, td, pn, pd } = fx(q); return eq(mul(q.answer as Rat, R(pn, pd)), R(tn, td)); });

const ribbonPieces = T('g6u2.fraction-division.word/cut-into-pieces', (g, d) => {
  const [n] = g.names(); const what = g.pick(['ribbon', 'rope', 'wire', 'board']);
  const piece = R(1, g.int(2, 8)); const k = g.int(3, 14); const len = d === 'easy' ? R(g.int(1, 4)) : mul(piece, R(k));
  const lenTxt = F(len); const pieces = div(len, piece);
  return W(num('cut-into-pieces', `${n} has a ${what} that is ${lenTxt} ${d === 'easy' ? 'yards' : 'yard' + (len.n === 1 && len.d === 1 ? '' : 's')} long. ${n} cuts it into pieces that are each ${F(piece)} yard long. How many pieces does ${n} get?`, pieces, `How many pieces of length ${F(piece)} fit into the whole ${what}?`, 'Divide the total length by the length of one piece.', `${lenTxt} ÷ ${F(piece)} = ${F(pieces)} pieces.`), { ln: len.n, ld: len.d, pn: piece.n, pd: piece.d });
}, (q) => { const { ln, ld, pn, pd } = fx(q); return eq(mul(q.answer as Rat, R(pn, pd)), R(ln, ld)); });

const shareEqually = T('g6u2.fraction-division.word/share-equally', (g, d) => {
  const k = g.int(2, d === 'easy' ? 5 : 9); const amt = R(g.int(1, 8), g.int(2, 8)); const total = d === 'hard' ? add(amt, R(g.int(1, 3))) : amt;
  const what = g.pick(['pound of berries', 'liter of juice', 'yard of fabric', 'cup of sand']); const [n] = g.names();
  const each = div(total, R(k));
  return W(num('share-equally', `${n} has ${d === 'hard' ? fmtMixed(total) : F(total)} ${what.replace(/^(\w+)/, (w) => (total.n === total.d ? w : w + 's').replace(/ss$/, 's'))}. ${n} shares it equally among ${k} friends. What fraction of a ${what.split(' ')[0]} does each friend get?`, each, 'Sharing equally means dividing the total into equal parts.', `Dividing by ${k} is the same as multiplying by 1/${k}.`, `${F(total)} ÷ ${k} = ${F(each)}.`), { tn: total.n, td: total.d, k });
}, (q) => { const { tn, td, k } = fx(q); return eq(mul(q.answer as Rat, R(k)), R(tn, td)); });

const missingSide = T('g6u2.fraction-division.word/missing-side', (g, d) => {
  const w = R(g.int(1, 3), g.int(2, 6)); const l = d === 'easy' ? R(g.int(2, 6)) : R(g.int(3, 9), g.int(2, 4)); const area = mul(w, l);
  return W(num('missing-side', `A rectangular garden has an area of ${F(area)} square meters and a width of ${F(w)} meter. What is the length of the garden in meters?`, l, 'Area = length × width. Which operation finds a missing side?', 'Divide the area by the width.', `${F(area)} ÷ ${F(w)} = ${F(l)} meters.`), { an: area.n, ad: area.d, wn: w.n, wd: w.d });
}, (q) => { const { an, ad, wn, wd } = fx(q); return eq(mul(q.answer as Rat, R(wn, wd)), R(an, ad)); });

// ============================== g6u2.whole-division.long-division ==============================
const longQuotient = T('g6u2.whole-division.long-division/quotient', (g, d) => {
  const div2 = lvl(d, g.int(3, 9), g.int(11, 29), g.int(31, 79)); const q = lvl(d, g.int(40, 400), g.int(120, 900), g.int(200, 2400)); const n = q * div2;
  return W(num('quotient', `What is ${n.toLocaleString('en-US')} ÷ ${div2}?`, R(q), 'Use the standard division algorithm: divide, multiply, subtract, bring down.', `Estimate first: about how many times does ${div2} go into the leading digits of ${n.toLocaleString('en-US')}?`, `${div2} × ${q} = ${n.toLocaleString('en-US')}, so the quotient is ${q}.`), { n, dv: div2 });
}, (q) => { const { n, dv } = fx(q); return (q.answer as Rat).d === 1 && (q.answer as Rat).n * dv === n; });

const longRemainder = T('g6u2.whole-division.long-division/remainder', (g, d) => {
  const dv = lvl(d, g.int(4, 9), g.int(12, 29), g.int(31, 68)); const q = lvl(d, g.int(20, 90), g.int(40, 300), g.int(100, 900)); const r = g.int(1, dv - 1); const n = q * dv + r;
  return W(num('remainder', `What is the remainder when ${n} is divided by ${dv}?`, R(r), 'The remainder is what is left over after the whole groups are taken out.', `Find the largest multiple of ${dv} that is not more than ${n}, then subtract it.`, `${n} = ${dv} × ${q} + ${r}, so the remainder is ${r}.`), { n, dv });
}, (q) => { const { n, dv } = fx(q); const r = (q.answer as Rat).n; return r >= 0 && r < dv && (n - r) % dv === 0; });

const longWord = T('g6u2.whole-division.long-division/word-problem', (g, d) => {
  const per = lvl(d, g.int(6, 12), g.int(12, 36), g.int(24, 75)); const boxes = lvl(d, g.int(15, 60), g.int(40, 250), g.int(80, 400)); const extra = d === 'hard' ? g.int(1, per - 1) : 0; const total = boxes * per + extra;
  const ctx = g.pick([['pencils', 'box'], ['stickers', 'sheet'], ['seats', 'row'], ['cans', 'case']]);
  if (d === 'hard') {
    return W(num('full-groups', `A school has ${total} ${ctx[0]} to pack. Each ${ctx[1]} holds exactly ${per} ${ctx[0]}. How many FULL ${ctx[1]}s can be packed?`, R(boxes), 'Divide, and keep only the whole groups.', 'The leftover amount is not enough to fill another one.', `${total} ÷ ${per} is ${boxes} with ${extra} left over, so ${boxes} full ${ctx[1]}s can be packed.`), { total, per, mode: 'floor' });
  }
  return W(num('equal-groups', `There are ${total} ${ctx[0]} packed equally into ${ctx[1]}s of ${per}. How many ${ctx[1]}s are there?`, R(boxes), 'Equal groups: total ÷ size of one group.', `Estimate with friendly numbers, then divide exactly.`, `${total} ÷ ${per} = ${boxes}.`), { total, per, mode: 'exact' });
}, (q) => { const { total, per, mode } = fx(q); const a = (q.answer as Rat).n; return mode === 'exact' ? a * per === total : Math.floor(total / per) === a; });

const longEstimate = T('g6u2.whole-division.long-division/best-estimate', (g, d) => {
  const dv = lvl(d, g.int(11, 29), g.int(21, 59), g.int(31, 89)); const mag = lvl(d, 10, 100, 100); const base = g.int(2, 9) * mag; const n = base * dv + g.int(0, dv - 1) * (d === 'easy' ? 0 : 1) + (d === 'hard' ? g.int(0, 3) : 0); const quo = n / dv;
  const exp = Math.pow(10, Math.floor(Math.log10(quo))); const correct = Math.round(quo / exp) * exp;
  const cand = [correct, correct * 10, correct / 10, correct + exp * 3].map(String);
  return W(mc(g, 'best-estimate', `Which is the best estimate of ${n.toLocaleString('en-US')} ÷ ${dv}?`, String(correct), cand.slice(1), 'Round both numbers to friendly numbers you can divide in your head.', 'Check the size of your estimate: how many digits should the quotient have?', `${n.toLocaleString('en-US')} ÷ ${dv} is about ${quo.toFixed(1)}, so the best estimate is ${correct}.`), { n, dv });
}, (q) => { const { n, dv } = fx(q); const quo = n / dv; const ch = (q.choices ?? []).map(Number); const best = ch.reduce((a, b) => (Math.abs(b - quo) < Math.abs(a - quo) ? b : a)); return String(best) === q.answer; });

// ============================== g6u2.decimals ==============================
const addSum = T('g6u2.decimals.add-subtract/sum', (g, d) => {
  const k = lvl(d, 2, 2, 3); const vals = Array.from({ length: k }, () => g.int(lvl(d, 15, 120, 1200), lvl(d, 95, 990, 9990))); const places = lvl(d, 10, 100, 100);
  const text = vals.map((v) => (places === 10 ? d1(v) : d2(v))).join(' + '); const total = vals.reduce((a, b) => a + b, 0);
  return W(num('sum', `Find the sum: ${text}`, R(total, places), 'Line up the decimal points so digits of the same place value are added together.', 'Add from the right, regrouping when a column reaches 10.', `${text} = ${places === 10 ? d1(total) : d2(total)}.`), { vals, places });
}, (q) => { const { vals, places } = fx(q); return eq(q.answer as Rat, R((vals as number[]).reduce((a, b) => a + b, 0), places)); });

const subDiff = T('g6u2.decimals.add-subtract/difference', (g, d) => {
  const places = lvl(d, 10, 100, 1000); const big = g.int(lvl(d, 50, 500, 5000), lvl(d, 99, 999, 99999)); const small = g.int(lvl(d, 11, 101, 1001), big - 1);
  const f = places === 10 ? d1 : places === 100 ? d2 : d3;
  return W(num('difference', `Find the difference: ${f(big)} − ${f(small)}`, R(big - small, places), 'Line up the decimal points, then subtract place by place.', 'You may need to regroup (borrow). Writing zeros as placeholders can help.', `${f(big)} − ${f(small)} = ${f(big - small)}.`), { big, small, places });
}, (q) => { const { big, small, places } = fx(q); return eq(add(q.answer as Rat, R(small, places)), R(big, places)); });

const addMissing = T('g6u2.decimals.add-subtract/missing-addend', (g, d) => {
  const places = lvl(d, 10, 100, 100); const f = places === 10 ? d1 : d2; const part = g.int(lvl(d, 12, 120, 205), lvl(d, 60, 600, 899)); const miss = g.int(lvl(d, 11, 101, 150), lvl(d, 59, 599, 900));
  return W(num('missing-addend', `What number makes this true? ${f(part)} + ? = ${f(part + miss)}`, R(miss, places), 'Subtraction undoes addition.', 'Subtract the known addend from the total.', `${f(part + miss)} − ${f(part)} = ${f(miss)}.`), { part, miss, places });
}, (q) => { const { part, miss, places } = fx(q); return eq(add(R(part, places), q.answer as Rat), R(part + miss, places)); });

const changeFromBill = T('g6u2.decimals.add-subtract/money-change', (g, d) => {
  const [n] = g.names(); const items = lvl(d, 2, 2, 3); const prices = Array.from({ length: items }, () => g.int(lvl(d, 150, 199, 99), lvl(d, 899, 999, 799))); const sumC = prices.reduce((a, b) => a + b, 0);
  const bill = Math.ceil((sumC + 1) / 500) * 500 + (d === 'hard' ? 500 : 0);
  return W(num('money-change', `${n} buys items that cost ${prices.map(m2).join(', ')}. ${n} pays with ${m2(bill)}. How many dollars of change should ${n} get? (Give the answer as a decimal.)`, R(bill - sumC, 100), 'First find the total cost, then subtract it from the amount paid.', 'Line up the decimal points when you subtract.', `Total = ${m2(sumC)}. Change = ${m2(bill)} − ${m2(sumC)} = ${m2(bill - sumC)}.`), { prices, bill });
}, (q) => { const { prices, bill } = fx(q); return eq(q.answer as Rat, R(bill - (prices as number[]).reduce((a, b) => a + b, 0), 100)); });

const mulWhole = T('g6u2.decimals.multiply/decimal-times-whole', (g, d) => {
  const w = lvl(d, g.int(2, 9), g.int(11, 25), g.int(12, 48)); const places = lvl(d, 10, 100, 100); const v = g.int(lvl(d, 12, 125, 205), lvl(d, 95, 975, 995)); const f = places === 10 ? d1 : d2;
  return W(num('decimal-times-whole', `What is ${f(v)} × ${w}?`, R(v * w, places), 'Multiply as if the decimal point were not there, then place the decimal point.', `${f(v)} has ${places === 10 ? 'one' : 'two'} decimal place${places === 10 ? '' : 's'}, so the product does too.`, `${f(v)} × ${w} = ${f(v * w)}.`), { v, w, places });
}, (q) => { const { v, w, places } = fx(q); return eq(q.answer as Rat, R(v * w, places)); });

const mulDec = T('g6u2.decimals.multiply/decimal-times-decimal', (g, d) => {
  const a = g.int(lvl(d, 2, 12, 15), lvl(d, 9, 49, 99)); const b = g.int(lvl(d, 2, 3, 12), lvl(d, 9, 9, 98)); const fa = lvl(d, 10, 10, 100); const fb = lvl(d, 10, 10, 100);
  const f1 = (n: number, p: number) => (p === 10 ? d1(n) : d2(n)); const prod = R(a * b, fa * fb);
  return W(num('decimal-times-decimal', `What is ${f1(a, fa)} × ${f1(b, fb)}?`, prod, 'Ignore the decimal points and multiply the whole numbers first.', 'Count the decimal places in BOTH factors; the product has that many in total.', `${f1(a, fa)} × ${f1(b, fb)} = ${F(prod)} (as a decimal, ${Dec(prod)}).`), { a, b, fa, fb });
}, (q) => { const { a, b, fa, fb } = fx(q); return eq(q.answer as Rat, R(a * b, fa * fb)); });

const mulMoney = T('g6u2.decimals.multiply/unit-price-total', (g, d) => {
  const [n] = g.names(); const price = g.int(lvl(d, 125, 249, 349), lvl(d, 399, 899, 1899)); const qty = g.int(lvl(d, 2, 3, 4), lvl(d, 6, 9, 12)); const item = g.pick(['notebooks', 'fruit bars', 'pens', 'water bottles', 'puzzle books']);
  if (d === 'hard') { const tax = 100 + g.pick([5, 10, 20]); /* percent-free: add a flat fee instead */ void tax; const fee = g.int(1, 4) * 50; return W(num('price-times-quantity-plus-fee', `${n} buys ${qty} ${item} at ${m2(price)} each and pays a ${m2(fee)} delivery fee. What is the total cost in dollars?`, R(price * qty + fee, 100), 'First find the cost of all the items, then add the fee.', 'Multiply the unit price by the quantity before adding anything else.', `${m2(price)} × ${qty} = ${m2(price * qty)}, and ${m2(price * qty)} + ${m2(fee)} = ${m2(price * qty + fee)}.`), { price, qty, fee }); }
  return W(num('price-times-quantity', `${n} buys ${qty} ${item} at ${m2(price)} each. What is the total cost in dollars?`, R(price * qty, 100), 'Cost of several equal items = price of one × how many.', 'Multiply as whole numbers, then place the decimal point.', `${m2(price)} × ${qty} = ${m2(price * qty)}.`), { price, qty, fee: 0 });
}, (q) => { const { price, qty, fee } = fx(q); return eq(q.answer as Rat, R(price * qty + fee, 100)); });

const mulPlace = T('g6u2.decimals.multiply/place-the-point', (g, d) => {
  const a = g.int(2, 9), b = g.int(lvl(d, 2, 2, 11), lvl(d, 9, 9, 29)); const pa = g.pick([10, 100]), pb = lvl(d, 10, 10, 100); const prod = R(a * b, pa * pb);
  const digits = String(a * b); const opts = [R(a * b, 1), R(a * b, 10), R(a * b, 100), R(a * b, 1000)].filter((r) => !eq(r, prod));
  const f = (n: number, p: number) => (p === 10 ? d1(n) : d2(n));
  return W(mcNum(g, 'place-the-point', `${a} × ${b} = ${digits}. Using that fact, what is ${f(a, pa)} × ${f(b, pb)}?`, prod, opts.slice(0, 3), 'The digits of the product stay the same. Only the position of the decimal point changes.', 'Count the decimal places in both factors and add them.', `${f(a, pa)} × ${f(b, pb)} has ${Math.log10(pa) + Math.log10(pb)} decimal places in total, so it equals ${Dec(prod)}.`), { a, b, pa, pb });
}, (q) => { const { a, b, pa, pb } = fx(q); const exp = R(a * b, pa * pb); return (q.choices ?? []).filter((c) => { const v = pf(c); return !!v && eq(v, exp); }).length === 1 && eq(q.answer as Rat, exp); });

const divWhole = T('g6u2.decimals.divide/decimal-by-whole', (g, d) => {
  const dv = lvl(d, g.int(2, 9), g.int(3, 12), g.int(11, 25)); const places = lvl(d, 10, 100, 100); const q = g.int(lvl(d, 12, 125, 205), lvl(d, 95, 695, 995)); const f = places === 10 ? d1 : d2; const n = q * dv;
  return W(num('decimal-by-whole', `What is ${f(n)} ÷ ${dv}?`, R(q, places), 'Divide as you would with whole numbers. Keep the decimal point in the quotient directly above the one in the dividend.', 'Bring down digits one at a time and watch the place values.', `${f(n)} ÷ ${dv} = ${f(q)}.`), { n, dv, places });
}, (q) => { const { n, dv, places } = fx(q); return eq(mul(q.answer as Rat, R(dv)), R(n, places)); });

const divByDecimal = T('g6u2.decimals.divide/divide-by-decimal', (g, d) => {
  const dvT = g.int(lvl(d, 2, 3, 12), lvl(d, 9, 9, 98)); const dv = lvl(d, dvT, dvT, dvT); const q = g.int(lvl(d, 3, 12, 25), lvl(d, 40, 90, 200)); const dvScale = lvl(d, 10, 10, 100); const n = q * dvT;
  const divText = dvScale === 10 ? d1(dv) : d2(dv); const nText = dvScale === 10 ? d1(n) : d2(n);
  const whole = d === 'easy' ? '' : '';
  void whole;
  return W(num('divide-by-decimal', `What is ${nText} ÷ ${divText}?`, R(q), `Multiply BOTH numbers by ${dvScale} so the divisor becomes a whole number. The quotient does not change.`, 'Then divide the new numbers as whole numbers.', `${nText} ÷ ${divText} = ${n} ÷ ${dv} = ${q}.`), { n, dv, scale: dvScale });
}, (q) => { const { n, dv } = fx(q); return eq(mul(q.answer as Rat, R(dv)), R(n)); });

const wholeByDecimal = T('g6u2.decimals.divide/how-many-fit', (g, d) => {
  const per = g.pick([25, 50, 75, 125, 250]); const cnt = g.int(lvl(d, 3, 6, 11), lvl(d, 12, 24, 60)); const total = per * cnt; const [n] = g.names();
  const unit = g.pick(['meters of rope', 'liters of paint', 'kilograms of clay']);
  const per$ = per % 100 === 0 ? String(per / 100) : per % 10 === 0 ? d1(per / 10) : d2(per); const tot$ = d2(total);
  return W(num('how-many-fit', `${n} has ${tot$} ${unit}. Each project needs ${per$} of that. How many projects can ${n} complete?`, R(cnt), 'How many groups of the size of one project fit in the total?', 'Divide the total by the amount for one project.', `${tot$} ÷ ${per$} = ${cnt}.`), { total, per });
}, (q) => { const { total, per } = fx(q); return (q.answer as Rat).d === 1 && (q.answer as Rat).n * per === total; });

const unitCost = T('g6u2.decimals.divide/cost-per-item', (g, d) => {
  const [n] = g.names(); const cnt = g.int(lvl(d, 2, 4, 6), lvl(d, 8, 12, 15)); const each = g.int(lvl(d, 25, 65, 105), lvl(d, 95, 250, 495)); const total = each * cnt;
  return W(num('cost-per-item', `${n} pays ${m2(total)} for ${cnt} identical gel pens. How many dollars does ONE pen cost?`, R(each, 100), 'A cost per item is a unit rate: total cost ÷ number of items.', 'Divide the total by the number of pens, keeping the decimal point aligned.', `${m2(total)} ÷ ${cnt} = ${m2(each)}.`), { total, cnt });
}, (q) => { const { total, cnt } = fx(q); return eq(mul(q.answer as Rat, R(cnt)), R(total, 100)); });

// ============================== g6u2.multistep ==============================
const multiShop = T('g6u2.multistep.multistep/shop-and-split', (g, d) => {
  const [n, m] = g.names(); const a = g.int(lvl(d, 150, 240, 480), lvl(d, 650, 890, 1650)); const b = g.int(lvl(d, 150, 240, 480), lvl(d, 650, 890, 1650)); let k = g.int(2, lvl(d, 4, 5, 8)); let total = a + b; while (total % k !== 0) { k = g.int(2, 8); if (k === 2 && total % 2 !== 0) { total += 1; break; } }
  const each = total / k;
  return W(num('shop-and-split', `${n} spends ${m2(a)} and then ${m2(total - a)} on supplies. ${n} and ${k - 1} friend${k - 1 === 1 ? '' : 's'} split the total equally. How many dollars does each person pay?`, R(each, 100), 'There are two steps: find the total, then share it equally.', `Count everyone who is sharing the cost, including ${n}.`, `Total = ${m2(total)}. Each person pays ${m2(total)} ÷ ${k} = ${m2(each)}.`), { total, k, m: m.length > 0 ? 1 : 0 });
}, (q) => { const { total, k } = fx(q); return eq(mul(q.answer as Rat, R(k)), R(total, 100)); });

const multiExpr = T('g6u2.multistep.multistep/expression', (g, d) => {
  const a = g.int(lvl(d, 12, 24, 45), lvl(d, 95, 195, 395)); const b = g.int(lvl(d, 12, 24, 45), lvl(d, 95, 195, 395)); const k = g.int(2, lvl(d, 5, 8, 12)); const dv = g.pick([2, 4, 5]);
  if (d === 'easy') return W(num('add-then-multiply', `Evaluate (${d1(a)} + ${d1(b)}) × ${k}.`, R((a + b) * k, 10), 'Work inside the parentheses first.', 'Then multiply the result by the number outside.', `(${d1(a)} + ${d1(b)}) × ${k} = ${d1(a + b)} × ${k} = ${d1((a + b) * k)}.`), { v: 0, a, b, k, dv: 1 });
  const total = (a + b) * dv; // makes the quotient terminate and stay readable
  if (d === 'medium') return W(num('subtract-then-divide', `Evaluate (${d1(total + b)} − ${d1(b)}) ÷ ${dv}.`, R(total, 10 * dv), 'Do the subtraction inside the parentheses first.', 'Then divide the result.', `(${d1(total + b)} − ${d1(b)}) ÷ ${dv} = ${d1(total)} ÷ ${dv} = ${Dec(R(total, 10 * dv))}.`), { v: 1, a: total + b, b, k, dv });
  return W(num('mixed-operations', `Evaluate ${d1(a)} × ${k} + ${d1(b)} ÷ ${dv}.`, add(R(a * k, 10), R(b, 10 * dv)), 'Multiplication and division come before addition.', 'Do the multiplication and the division separately, then add.', `${d1(a)} × ${k} = ${d1(a * k)} and ${d1(b)} ÷ ${dv} = ${Dec(R(b, 10 * dv))}. Their sum is ${Dec(add(R(a * k, 10), R(b, 10 * dv)))}.`), { v: 2, a, b, k, dv });
}, (q) => {
  const { v, a, b, k, dv } = fx(q); const x = q.answer as Rat;
  if (v === 0) return eq(x, R((a + b) * k, 10)); if (v === 1) return eq(x, R(a - b, 10 * dv)); return eq(x, add(R(a * k, 10), R(b, 10 * dv)));
});

const multiPerimeter = T('g6u2.multistep.multistep/perimeter-cost', (g, d) => {
  const w = g.int(lvl(d, 12, 25, 35), lvl(d, 60, 95, 120)); const l = g.int(w + 5, w + lvl(d, 40, 60, 90)); const perMeter = g.int(2, lvl(d, 5, 8, 9)); const [n] = g.names();
  const perim10 = 2 * (w + l);
  return W(num('perimeter-cost', `${n} puts a fence around a rectangular play area that is ${d1(l)} meters long and ${d1(w)} meters wide. The fence costs $${perMeter} per meter. How many dollars will the fence cost?`, R(perim10 * perMeter, 10), 'First find how many meters of fence are needed: the perimeter.', 'Then multiply the length of fence by the cost per meter.', `Perimeter = 2 × (${d1(l)} + ${d1(w)}) = ${d1(perim10)} m. Cost = ${d1(perim10)} × ${perMeter} = ${d1(perim10 * perMeter)} dollars.`), { l, w, perMeter });
}, (q) => { const { l, w, perMeter } = fx(q); return eq(q.answer as Rat, R((l + w + l + w) * perMeter, 10)); });

export const UNIT2: GenDef[] = [
  divideFractions, missingFactor, valueChoice, reciprocalPick,
  servings, ribbonPieces, shareEqually, missingSide,
  longQuotient, longRemainder, longWord, longEstimate,
  addSum, subDiff, addMissing, changeFromBill,
  mulWhole, mulDec, mulMoney, mulPlace,
  divWhole, divByDecimal, wholeByDecimal, unitCost,
  multiShop, multiExpr, multiPerimeter,
];
