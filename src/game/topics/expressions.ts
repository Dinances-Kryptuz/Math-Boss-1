// 6.EE: Expressions and Equations
import { agree, byLevel, fmt, MINUS, money, pick, r6, ri, type Gen } from './helpers';

const SUP = ['⁰', '¹', '²', '³', '⁴', '⁵', '⁶'];
const sup = (n: number): string => String(n).split('').map((c) => SUP[Number(c)]).join('');

export const EXPRESSIONS: Record<string, Gen> = {
  // Whole-number exponents.
  '6.EE.1': (rng, d) => {
    const v = ri(rng, 0, 2);
    const base = byLevel(d, ri(rng, 2, 5), ri(rng, 2, 9), ri(rng, 2, 12));
    const maxExp = base <= 3 ? byLevel(d, 4, 5, 6) : base <= 5 ? byLevel(d, 3, 4, 4) : byLevel(d, 2, 3, 3);
    const e = ri(rng, 2, maxExp);
    const val = base ** e;
    const expand = Array(e).fill(base).join(' × ');
    if (v === 0 || d === 'easy') {
      return { prompt: `What is ${base}${sup(e)}?`, answer: agree(val, Array(e).fill(base).reduce((a: number, b: number) => a * b, 1), 'power'), hint1: 'An exponent tells how many times to use the base as a factor. It is not the base times the exponent.', hint2: `${base}${sup(e)} = ${expand} = ${val}.` };
    }
    if (v === 1) {
      const b2 = ri(rng, 2, 6);
      const e2 = ri(rng, 2, 3);
      const sub = b2 ** e2;
      const total = val + sub;
      return { prompt: `What is ${base}${sup(e)} + ${b2}${sup(e2)}?`, answer: total, hint1: 'Evaluate each power first, then add.', hint2: `${base}${sup(e)} = ${val} and ${b2}${sup(e2)} = ${sub}. ${val} + ${sub} = ${total}.` };
    }
    const k = ri(rng, 2, 9);
    const e3 = ri(rng, 2, 3);
    const b3 = ri(rng, 2, 6);
    const p = b3 ** e3;
    return { prompt: `What is ${k} × ${b3}${sup(e3)}?`, answer: k * p, hint1: 'Do the exponent first, then multiply (order of operations).', hint2: `${b3}${sup(e3)} = ${p}. ${k} × ${p} = ${k * p}.` };
  },

  // Evaluate expressions and formulas; parts of an expression.
  '6.EE.2': (rng, d) => {
    const v = ri(rng, 0, 3);
    if (v === 0) {
      const a = byLevel(d, ri(rng, 2, 5), ri(rng, 2, 9), ri(rng, 3, 12));
      const b = byLevel(d, ri(rng, 1, 9), ri(rng, 1, 15), ri(rng, 2, 25));
      const x = ri(rng, 2, byLevel(d, 6, 10, 15));
      return { prompt: `Evaluate ${a}x + ${b} when x = ${x}.`, answer: a * x + b, hint1: 'Substitute the value for the variable, then follow the order of operations: multiply before you add.', hint2: `${a}(${x}) + ${b} = ${a * x} + ${b} = ${a * x + b}.` };
    }
    if (v === 1) {
      const x = ri(rng, 2, byLevel(d, 6, 9, 12));
      const y = ri(rng, 1, byLevel(d, 5, 8, 10));
      const a = ri(rng, 2, 6);
      const b = ri(rng, 2, 6);
      return { prompt: `Evaluate ${a}x ${MINUS} ${b}y when x = ${x} and y = ${y}.`, answer: a * x - b * y, hint1: 'Substitute both values, multiply first, then subtract.', hint2: `${a}(${x}) ${MINUS} ${b}(${y}) = ${a * x} ${MINUS} ${b * y} = ${fmt(a * x - b * y)}.` };
    }
    if (v === 2) {
      const s = ri(rng, 2, byLevel(d, 8, 12, 15));
      return { prompt: `The surface area of a cube is 6s². Find it when s = ${s}.`, answer: agree(6 * s * s, 6 * (s * s), 'cube surface'), hint1: 'Square the side length first (s² means s × s), then multiply by 6.', hint2: `s² = ${s} × ${s} = ${s * s}. 6 × ${s * s} = ${6 * s * s}.` };
    }
    const c = ri(rng, 3, 9);
    const t = ri(rng, 2, byLevel(d, 6, 9, 12));
    const unit = pick(rng, [2, 3, 5, 25]);
    return { prompt: `A gym charges $${c} to join plus $${unit} for each class. Using the expression ${c} + ${unit}n, what is the cost, in dollars, of ${t} classes?`, answer: c + unit * t, hint1: 'Replace n with the number of classes and compute.', hint2: `${c} + ${unit}(${t}) = ${c} + ${unit * t} = ${c + unit * t}.` };
  },

  // Equivalent expressions: distributive property, combining like terms.
  '6.EE.3': (rng, d) => {
    const v = ri(rng, 0, 3);
    const a = byLevel(d, ri(rng, 2, 5), ri(rng, 2, 9), ri(rng, 3, 12));
    const b = byLevel(d, ri(rng, 2, 6), ri(rng, 2, 9), ri(rng, 3, 12));
    const c = ri(rng, 2, byLevel(d, 7, 10, 14));
    if (v === 0) return { prompt: `${a}(x + ${b}) = ${a}x + ?. What number goes in the ?`, answer: a * b, hint1: 'The distributive property: multiply the outside number by each term inside the parentheses.', hint2: `${a} × x = ${a}x and ${a} × ${b} = ${a * b}.` };
    if (v === 1) return { prompt: `${a}x + ${c}x = ?x. What number goes in the ?`, answer: a + c, hint1: 'Like terms have the same variable. Add the coefficients.', hint2: `${a}x + ${c}x = (${a} + ${c})x = ${a + c}x.` };
    if (v === 2) {
      const e = ri(rng, 1, 5);
      return { prompt: `${a}(${b}x + ${e}) = ?x + ${a * e}. What number goes in the ?`, answer: a * b, hint1: 'Distribute the outside number to both terms inside.', hint2: `${a} × ${b}x = ${a * b}x and ${a} × ${e} = ${a * e}.` };
    }
    const p = ri(rng, 6, 15) ;
    return { prompt: `${a}x + ${c}x + ${p}x = ?x. What number goes in the ?`, answer: a + c + p, hint1: 'All three are like terms. Add their coefficients.', hint2: `${a} + ${c} + ${p} = ${a + c + p}, so the expression is ${a + c + p}x.` };
  },

  // Identify equivalent expressions by substituting.
  '6.EE.4': (rng, d) => {
    const v = ri(rng, 0, 1);
    const a = ri(rng, 3, byLevel(d, 6, 9, 12));
    const b = ri(rng, 1, a - 1);
    const x = ri(rng, 2, byLevel(d, 6, 9, 12));
    if (v === 0) {
      return { prompt: `${a}x ${MINUS} ${b}x is equivalent to ?x. What number goes in the ? (Check by trying x = ${x}: ${a}(${x}) ${MINUS} ${b}(${x}).)`, answer: a - b, hint1: 'Equivalent expressions have the same value for every value of the variable. Combine like terms.', hint2: `${a}x ${MINUS} ${b}x = (${a} ${MINUS} ${b})x = ${a - b}x. Check: ${a * x} ${MINUS} ${b * x} = ${(a - b) * x} = ${a - b}(${x}).` };
    }
    const k = ri(rng, 2, 8);
    return { prompt: `The expressions ${k}(x + ${b}) and ${k}x + ${k * b} are equivalent. What is the value of both when x = ${x}?`, answer: agree(k * (x + b), k * x + k * b, 'equivalent'), hint1: 'Equivalent expressions have the same value for every x. Substitute and compute either one.', hint2: `${k}(${x} + ${b}) = ${k} × ${x + b} = ${k * (x + b)}. And ${k}(${x}) + ${k * b} = ${k * x} + ${k * b} = ${k * x + k * b}. They match.` };
  },

  // Solutions of equations and inequalities as substitution.
  '6.EE.5': (rng, d) => {
    const v = ri(rng, 0, 2);
    const a = ri(rng, 2, byLevel(d, 5, 8, 12));
    const x = ri(rng, 2, byLevel(d, 9, 12, 20));
    const c = ri(rng, 1, byLevel(d, 9, 15, 30));
    if (v === 0) return { prompt: `Which value of x makes ${a}x + ${c} = ${a * x + c} true? Try values until it works.`, answer: x, hint1: 'A solution is a value that makes the equation true. Substitute and check.', hint2: `Try x = ${x}: ${a}(${x}) + ${c} = ${a * x} + ${c} = ${a * x + c}. It works, so x = ${x}.` };
    if (v === 1) {
      const guess = ri(rng, 2, 9);
      return { prompt: `Substitute x = ${guess} into ${a}x ${MINUS} ${c}. What value do you get?`, answer: a * guess - c, hint1: 'Replace x with the number and compute.', hint2: `${a}(${guess}) ${MINUS} ${c} = ${a * guess} ${MINUS} ${c} = ${fmt(a * guess - c)}.` };
    }
    const k = ri(rng, 2, 12);
    const g = ri(rng, 3, 25);
    const yes = ri(rng, 0, 1) === 1;
    const m = g + k + (yes ? 0 : pick(rng, [-2, -1, 1, 2, 3]));
    return { prompt: `Is x = ${g} a solution of x + ${k} = ${m}? Type 1 for yes or 0 for no.`, answer: yes ? 1 : 0, hint1: 'A solution is a value that makes the equation true. Substitute it and see whether both sides match.', hint2: `${g} + ${k} = ${g + k}. ${g + k === m ? `That equals ${m}, so yes (1).` : `That is not ${m}, so no (0).`}` };
  },

  // Using variables to write and evaluate real-world expressions.
  '6.EE.6': (rng, d) => {
    const v = ri(rng, 0, 2);
    if (v === 0) {
      const fee = ri(rng, 2, 9);
      const rate = pick(rng, [2, 3, 4, 5, 6, 8]);
      const h = ri(rng, 2, byLevel(d, 6, 10, 15));
      return { prompt: `A ride costs $${fee} to start plus $${rate} per mile. The cost for m miles is ${fee} + ${rate}m. What is the cost for ${h} miles, in dollars?`, answer: fee + rate * h, hint1: 'A variable stands for a number that can change. Replace m with the miles driven.', hint2: `${fee} + ${rate}(${h}) = ${fee} + ${rate * h} = ${fee + rate * h}.` };
    }
    if (v === 1) {
      const p = pick(rng, [5, 10, 12, 15, 20, 25]);
      const w = ri(rng, 3, byLevel(d, 8, 14, 24));
      return { prompt: `A worker earns $${p} per hour. The pay for h hours is ${p}h. What is the pay for ${w} hours, in dollars?`, answer: p * w, hint1: 'Replace h with the number of hours and multiply.', hint2: `${p} × ${w} = ${p * w}.` };
    }
    const total = ri(rng, 20, byLevel(d, 60, 120, 300));
    const n = ri(rng, 2, 9);
    const v2 = byLevel(d, 0, 1, 2);
    const removed = ri(rng, 3, 15);
    if (v2 === 0) return { prompt: `You have ${total} stickers and give away ${removed}. The number left is s ${MINUS} ${removed}, where s is the starting amount. What is it when s = ${total}?`, answer: total - removed, hint1: 'Replace s with the starting amount.', hint2: `${total} ${MINUS} ${removed} = ${total - removed}.` };
    return { prompt: `${n} friends share a bill of b dollars equally. Each pays b ÷ ${n}. How many dollars does each pay when b = ${total * n}?`, answer: total, hint1: 'Replace b with the bill and divide by the number of friends.', hint2: `${total * n} ÷ ${n} = ${total}.` };
  },

  // Solve one-step equations x + p = q, px = q (nonnegative rational numbers).
  '6.EE.7': (rng, d) => {
    const v = byLevel(d, ri(rng, 0, 1), ri(rng, 0, 2), ri(rng, 1, 4));
    if (v === 0) {
      const x = ri(rng, 3, 40);
      const p = ri(rng, 2, 25);
      return { prompt: `Solve for x: x + ${p} = ${x + p}`, answer: x, hint1: 'Use the inverse operation. Subtract the same number from both sides to get x alone.', hint2: `x + ${p} = ${x + p}. Subtract ${p} from both sides: x = ${x + p} ${MINUS} ${p} = ${x}.` };
    }
    if (v === 1) {
      const p = ri(rng, 2, 12);
      const x = ri(rng, 2, 15);
      return { prompt: `Solve for x: ${p}x = ${p * x}`, answer: x, hint1: 'Multiplication and division are inverses. Divide both sides by the coefficient.', hint2: `${p}x = ${p * x}. Divide both sides by ${p}: x = ${p * x} ÷ ${p} = ${x}.` };
    }
    if (v === 2) {
      const p = ri(rng, 2, 9);
      const x = ri(rng, 3, 20);
      return { prompt: `Solve for x: x ÷ ${p} = ${x}`, answer: x * p, hint1: 'Undo division by multiplying both sides by the divisor.', hint2: `Multiply both sides by ${p}: x = ${x} × ${p} = ${x * p}.` };
    }
    if (v === 3) {
      const x = r6(ri(rng, 11, 95) / 10);
      const p = r6(ri(rng, 12, 89) / 10);
      return { prompt: `Solve for x: x + ${fmt(p)} = ${fmt(x + p)}`, answer: agree(x, r6(r6(x + p) - p), 'decimal one-step'), hint1: 'Subtract the same number from both sides.', hint2: `x = ${fmt(x + p)} ${MINUS} ${fmt(p)} = ${fmt(x)}.` };
    }
    const p = pick(rng, [0.5, 1.5, 2.5, 0.2, 0.4, 1.2]);
    const x = ri(rng, 2, 20);
    return { prompt: `Solve for x: ${fmt(p)}x = ${fmt(p * x)}`, answer: agree(x, r6(r6(p * x) / p), 'decimal coefficient'), hint1: 'Divide both sides by the coefficient.', hint2: `x = ${fmt(p * x)} ÷ ${fmt(p)} = ${x}.` };
  },

  // Inequalities: write, graph, and find solutions.
  '6.EE.8': (rng, d) => {
    const v = ri(rng, 0, 3);
    const p = ri(rng, 2, byLevel(d, 9, 14, 25));
    const q = p + ri(rng, 3, byLevel(d, 12, 25, 50));
    if (v === 0) return { prompt: `What is the smallest whole number that makes x + ${p} > ${q} true?`, answer: q - p + 1, hint1: 'First find where x + p equals q. A value strictly greater than that works.', hint2: `x + ${p} = ${q} when x = ${q - p}. The inequality needs x > ${q - p}, so the smallest whole number is ${q - p + 1}.` };
    if (v === 1) return { prompt: `What is the largest whole number that makes x + ${p} < ${q} true?`, answer: q - p - 1, hint1: 'First find where x + p equals q. A value strictly less than that works.', hint2: `x + ${p} = ${q} when x = ${q - p}. The inequality needs x < ${q - p}, so the largest whole number is ${q - p - 1}.` };
    if (v === 2) {
      const k = ri(rng, 2, 9);
      const lim = k * ri(rng, 3, 15) + ri(rng, 1, k - 1);
      return { prompt: `What is the largest whole number x such that ${k}x < ${lim}?`, answer: Math.floor((lim - 1) / k), hint1: 'Divide the limit by the coefficient, then check whether the answer is allowed to equal the limit.', hint2: `${lim} ÷ ${k} is between ${Math.floor(lim / k)} and ${Math.floor(lim / k) + 1}. x must be less than that, so the largest whole number is ${Math.floor((lim - 1) / k)}.` };
    }
    const budget = ri(rng, 30, byLevel(d, 80, 150, 300));
    const cost = ri(rng, 3, 9);
    return { prompt: `Each ticket costs $${cost} and you have $${budget}. What is the greatest number of whole tickets you can buy? (Solve ${cost}t ≤ ${budget}.)`, answer: Math.floor(budget / cost), hint1: 'Divide the money by the cost. You can only buy whole tickets, so round down.', hint2: `${budget} ÷ ${cost} is between ${Math.floor(budget / cost)} and ${Math.floor(budget / cost) + 1}, so you can buy ${Math.floor(budget / cost)} whole tickets.` };
  },

  // Two variables: independent and dependent, tables and equations.
  '6.EE.9': (rng, d) => {
    const v = ri(rng, 0, 3);
    const k = ri(rng, 2, byLevel(d, 6, 9, 15));
    const x = ri(rng, 2, byLevel(d, 8, 12, 20));
    if (v === 0) return { prompt: `The cost of x tickets is y = ${k}x dollars. Find y when x = ${x}.`, answer: k * x, hint1: 'x is the independent variable. Substitute it to find the dependent variable y.', hint2: `y = ${k}(${x}) = ${k * x}.` };
    if (v === 1) {
      const c = ri(rng, 1, 9);
      return { prompt: `A rule is y = ${k}x + ${c}. Find y when x = ${x}.`, answer: k * x + c, hint1: 'Substitute x, multiply, then add.', hint2: `y = ${k}(${x}) + ${c} = ${k * x} + ${c} = ${k * x + c}.` };
    }
    if (v === 2) {
      return { prompt: `In the equation y = ${k}x, y is ${k * x}. What is x?`, answer: x, hint1: 'Undo the multiplication: divide y by the coefficient.', hint2: `x = ${k * x} ÷ ${k} = ${x}.` };
    }
    const x2 = x + ri(rng, 1, 3);
    const x3 = x2 + 1;
    return { prompt: `A table follows y = ${k}x. When x = ${x}, y = ${k * x}. When x = ${x2}, y = ${k * x2}. What is y when x = ${x3}?`, answer: k * x3, hint1: 'Use the rule from the table: y is x times the constant.', hint2: `Each y is ${k} times x, so y = ${k} × ${x3} = ${k * x3}.` };
  },
};

void money;
