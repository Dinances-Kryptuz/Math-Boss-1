// 6.NS: The Number System
import { agree, byLevel, fix, fmt, gcd, lcm, MINUS, money, pick, r6, ri, shuffled, sortNum, type Gen } from './helpers';

const FRAC_UNITS: [string, string][] = [['cups of flour', 'cup'], ['meters of ribbon', 'meter'], ['pounds of trail mix', 'pound'], ['liters of juice', 'liter']];

export const NUMBER: Record<string, Gen> = {
  // Divide fractions by fractions (whole-number or half answers so the answer is a clean number).
  '6.NS.1': (rng, d) => {
    const [num, den] = byLevel<[number, number]>(d, [1, pick(rng, [2, 3, 4, 5, 6, 8])], [pick(rng, [1, 3]), pick(rng, [4, 8, 10, 12])], [pick(rng, [2, 3, 5]), pick(rng, [3, 4, 5, 6, 8])]);
    const v = ri(rng, 0, 2);
    if (v === 0) {
      // whole number divided by a fraction
      const whole = ri(rng, 2, byLevel(d, 6, 9, 12));
      const ans = agree(whole / (num / den), (whole * den) / num, 'whole ÷ fraction');
      if (!Number.isInteger(r6(ans * 2))) return NUMBER['6.NS.1'](rng, d);
      const [what, unit] = pick(rng, FRAC_UNITS);
      return {
        prompt: `You have ${whole} ${what}. Each serving uses ${num}/${den} of a ${unit}. How many servings can you make?`,
        answer: ans,
        hint1: 'Dividing by a fraction is the same as multiplying by its reciprocal (flip the fraction).',
        hint2: `${whole} ÷ ${num}/${den} = ${whole} × ${den}/${num} = ${whole * den}/${num} = ${fmt(ans)}.`,
      };
    }
    // fraction ÷ unit-or-simple fraction, answer m or m/2
    const m = ri(rng, 2, byLevel(d, 8, 12, 20));
    const half = v === 2 && d !== 'easy';
    const ans = half ? m + 0.5 : m;
    const dn = half ? 2 * den : den;
    const dividendNum = half ? (2 * m + 1) * num : m * num; // (ans) * num/den expressed over dn
    const check = agree(dividendNum / dn / (num / den), ans, 'fraction ÷ fraction');
    return {
      prompt: `What is ${dividendNum}/${dn} ÷ ${num}/${den}?`,
      answer: check,
      hint1: 'To divide by a fraction, multiply by its reciprocal.',
      hint2: `${dividendNum}/${dn} × ${den}/${num} = ${dividendNum * den}/${dn * num} = ${fmt(ans)}.`,
    };
  },

  // Multi-digit division with the standard algorithm.
  '6.NS.2': (rng, d) => {
    const dv = byLevel(d, ri(rng, 3, 9), ri(rng, 11, 29), ri(rng, 31, 89));
    const q = byLevel(d, ri(rng, 40, 190), ri(rng, 120, 480), ri(rng, 210, 990));
    const rem = ri(rng, 0, dv - 1);
    const n = dv * q + rem;
    const v = rem === 0 ? 0 : ri(rng, 0, 1);
    const steps = `${n} ÷ ${dv}: ${dv} × ${q} = ${dv * q}, and ${n} − ${dv * q} = ${rem}.`;
    if (v === 0 || rem === 0) {
      const exact = dv * q;
      return { prompt: `${exact} ÷ ${dv} = ?`, answer: q, hint1: 'Use long division: divide, multiply, subtract, bring down the next digit.', hint2: `${dv} × ${q} = ${exact}, so ${exact} ÷ ${dv} = ${q}.` };
    }
    return {
      prompt: `${n} ÷ ${dv} has a whole-number quotient and a remainder. What is the remainder?`,
      answer: rem,
      hint1: 'Use long division. The remainder is what is left after the last subtraction.',
      hint2: `${steps} The remainder is ${rem}.`,
    };
  },

  // Fluently add, subtract, multiply and divide multi-digit decimals.
  '6.NS.3': (rng, d) => {
    const v = ri(rng, 0, 3);
    const places = byLevel(d, 1, 2, 3);
    const scale = 10 ** places;
    const big = byLevel(d, 99, 999, 9999);
    const a = ri(rng, 11, big) / scale;
    const b = ri(rng, 11, byLevel(d, 99, 999, 4999)) / scale;
    if (v === 0) {
      const ans = r6(a + b);
      return { prompt: `${fmt(a)} + ${fmt(b)} = ?`, answer: ans, hint1: 'Line up the decimal points, then add each place value.', hint2: `${fmt(a)} + ${fmt(b)} = ${fmt(ans)}.` };
    }
    if (v === 1) {
      const hi = Math.max(a, b);
      const lo = Math.min(a, b);
      const ans = r6(hi - lo);
      return { prompt: `${fmt(hi)} ${MINUS} ${fmt(lo)} = ?`, answer: ans, hint1: 'Line up the decimal points, add zeros if needed, then subtract each place value.', hint2: `${fmt(hi)} ${MINUS} ${fmt(lo)} = ${fmt(ans)}.` };
    }
    if (v === 2) {
      const x = ri(rng, 12, byLevel(d, 49, 99, 299)) / 10;
      const y = byLevel(d, ri(rng, 2, 9), ri(rng, 12, 49) / 10, ri(rng, 12, 99) / 100);
      const py = Number.isInteger(y) ? 0 : fmt(y).split('.')[1].length;
      const xi = Math.round(x * 10);
      const yi = Math.round(y * 10 ** py);
      const ans = agree(r6(x * y), r6((xi * yi) / 10 ** (1 + py)), 'decimal product');
      return {
        prompt: `${fmt(x)} × ${fmt(y)} = ?`,
        answer: ans,
        hint1: 'Multiply as if there were no decimal points, then count the decimal places in both factors to place the decimal in the product.',
        hint2: `Ignore the decimals: ${xi} × ${yi} = ${xi * yi}. The factors have ${1 + py} decimal places in all, so the product is ${fmt(ans)}.`,
      };
    }
    const divisor = byLevel(d, pick(rng, [2, 4, 5, 8]), pick(rng, [0.5, 0.2, 0.4, 1.5, 2.5]), pick(rng, [0.25, 0.75, 1.2, 0.6, 1.6, 0.04]));
    const q = byLevel(d, ri(rng, 3, 25), ri(rng, 4, 60), ri(rng, 5, 120));
    const total = r6(divisor * q);
    return {
      prompt: `${fmt(total)} ÷ ${fmt(divisor)} = ?`,
      answer: agree(q, r6(total / divisor), 'decimal quotient'),
      hint1: 'Move the decimal point the same number of places in both numbers until the divisor is a whole number, then divide.',
      hint2: `${fmt(total)} ÷ ${fmt(divisor)} = ${fmt(q)}, because ${fmt(divisor)} × ${fmt(q)} = ${fmt(total)}.`,
    };
  },

  // GCF, LCM, distributive property.
  '6.NS.4': (rng, d) => {
    const v = ri(rng, 0, 3);
    if (v === 0) {
      const g = byLevel(d, ri(rng, 2, 6), ri(rng, 3, 9), ri(rng, 4, 14));
      let a = ri(rng, 2, byLevel(d, 6, 9, 12));
      let b = ri(rng, 2, byLevel(d, 6, 9, 12));
      if (a === b) b += 1;
      if (gcd(a, b) !== 1) { a = 3; b = 4 + ri(rng, 0, 1); }
      const A = a * g, B = b * g;
      return { prompt: `What is the greatest common factor (GCF) of ${A} and ${B}?`, answer: agree(gcd(A, B), g, 'gcf'), hint1: 'List the factors of both numbers. The GCF is the largest factor they share.', hint2: `${A} = ${g} × ${a} and ${B} = ${g} × ${b}, and ${a} and ${b} share no factor, so the GCF is ${g}.` };
    }
    if (v === 1) {
      const a = byLevel(d, ri(rng, 2, 6), ri(rng, 4, 12), ri(rng, 6, 18));
      let b = byLevel(d, ri(rng, 3, 8), ri(rng, 5, 12), ri(rng, 8, 20));
      if (a === b) b += 1;
      const l = lcm(a, b);
      return { prompt: `What is the least common multiple (LCM) of ${a} and ${b}?`, answer: agree(l, (a * b) / gcd(a, b), 'lcm'), hint1: 'List multiples of each number. The LCM is the smallest multiple they share.', hint2: `Multiples of ${a}: ${Array.from({ length: l / a }, (_, i) => a * (i + 1)).join(', ')}. The first one that is also a multiple of ${b} is ${l}.` };
    }
    if (v === 2) {
      const g = byLevel(d, ri(rng, 2, 6), ri(rng, 3, 9), ri(rng, 4, 12));
      let p = ri(rng, 2, 9);
      let q = ri(rng, 2, 9);
      if (p === q) q += 1;
      if (gcd(p, q) !== 1) { p = 3; q = 5; }
      return {
        prompt: `Use the distributive property: ${g * p} + ${g * q} = ${g}(? + ${q}). What number goes in the ?`,
        answer: p,
        hint1: 'Factor out the greatest common factor of the two numbers, then write what is left in the parentheses.',
        hint2: `The GCF of ${g * p} and ${g * q} is ${g}. ${g * p} = ${g} × ${p} and ${g * q} = ${g} × ${q}, so ${g * p} + ${g * q} = ${g}(${p} + ${q}).`,
      };
    }
    const g = byLevel(d, ri(rng, 2, 6), ri(rng, 3, 9), ri(rng, 4, 12));
    const p = ri(rng, 2, 9);
    const q = ri(rng, 2, 9);
    return {
      prompt: `${g * p} + ${g * q} = ${g}(${p} + ${q}). What is the value of ${p} + ${q}?`,
      answer: p + q,
      hint1: 'The sum in the parentheses is the total of the two numbers that were factored.',
      hint2: `${p} + ${q} = ${p + q}, and ${g} × ${p + q} = ${g * (p + q)}.`,
    };
  },

  // Positive and negative numbers in real-world contexts.
  '6.NS.5': (rng, d) => {
    const v = ri(rng, 0, 3);
    if (v === 0) {
      const start = ri(rng, byLevel(d, -9, -20, -40), -2);
      const up = ri(rng, 3, byLevel(d, 14, 30, 60));
      return { prompt: `At sunrise the temperature is ${fmt(start)}°F. It rises ${up} degrees by noon. What is the temperature at noon, in °F?`, answer: start + up, hint1: 'Rising means adding. Picture a number line and move to the right.', hint2: `${fmt(start)} + ${up} = ${fmt(start + up)}.` };
    }
    if (v === 1) {
      const bal = ri(rng, 20, byLevel(d, 80, 200, 600));
      const spend = bal + ri(rng, 5, byLevel(d, 30, 80, 250));
      return { prompt: `Your account has ${money(bal)}. You spend ${money(spend)}. What is the new balance, in dollars? (A debt is negative.)`, answer: bal - spend, hint1: 'Spending more than you have makes the balance negative.', hint2: `${bal} ${MINUS} ${spend} = ${fmt(bal - spend)}.` };
    }
    if (v === 2) {
      const depth = ri(rng, 5, byLevel(d, 30, 120, 500));
      return { prompt: `A submarine is ${depth} feet below sea level. Sea level is 0. What integer shows its elevation?`, answer: -depth, hint1: 'Below sea level is negative.', hint2: `${depth} feet below sea level is ${fmt(-depth)}.` };
    }
    const n = ri(rng, 4, byLevel(d, 20, 60, 150));
    return { prompt: `What is the opposite of ${fmt(-n)}?`, answer: n, hint1: 'Opposites are the same distance from 0 on opposite sides.', hint2: `The opposite of ${fmt(-n)} is ${n}.` };
  },

  // Number line, opposites, quadrants and reflections.
  '6.NS.6': (rng, d) => {
    const v = ri(rng, 0, 2);
    const lim = byLevel(d, 6, 9, 15);
    const x = pick(rng, [-1, 1]) * ri(rng, 1, lim);
    const y = pick(rng, [-1, 1]) * ri(rng, 1, lim);
    if (v === 0) {
      const quad = x > 0 && y > 0 ? 1 : x < 0 && y > 0 ? 2 : x < 0 && y < 0 ? 3 : 4;
      return { prompt: `In which quadrant (1, 2, 3 or 4) is the point (${fmt(x)}, ${fmt(y)})?`, answer: quad, hint1: 'Quadrants are numbered counterclockwise from the top right: (+,+) is 1, (−,+) is 2, (−,−) is 3, (+,−) is 4.', hint2: `x is ${x > 0 ? 'positive' : 'negative'} and y is ${y > 0 ? 'positive' : 'negative'}, so the point is in quadrant ${quad}.` };
    }
    if (v === 1) {
      const axis = pick(rng, ['x', 'y'] as const);
      if (axis === 'x') return { prompt: `The point (${fmt(x)}, ${fmt(y)}) is reflected across the x-axis. What is the y-coordinate of the new point?`, answer: -y, hint1: 'A reflection across the x-axis changes the sign of the y-coordinate and keeps x the same.', hint2: `(${fmt(x)}, ${fmt(y)}) becomes (${fmt(x)}, ${fmt(-y)}), so the y-coordinate is ${fmt(-y)}.` };
      return { prompt: `The point (${fmt(x)}, ${fmt(y)}) is reflected across the y-axis. What is the x-coordinate of the new point?`, answer: -x, hint1: 'A reflection across the y-axis changes the sign of the x-coordinate and keeps y the same.', hint2: `(${fmt(x)}, ${fmt(y)}) becomes (${fmt(-x)}, ${fmt(y)}), so the x-coordinate is ${fmt(-x)}.` };
    }
    return { prompt: `What is the opposite of the opposite of ${fmt(x)}?`, answer: x, hint1: 'Taking the opposite twice returns you to where you started.', hint2: `The opposite of ${fmt(x)} is ${fmt(-x)}, and the opposite of ${fmt(-x)} is ${fmt(x)}.` };
  },

  // Ordering, absolute value, comparing in context.
  '6.NS.7': (rng, d) => {
    const v = ri(rng, 0, 3);
    const lim = byLevel(d, 12, 40, 120);
    if (v === 0) {
      const n = pick(rng, [-1, 1]) * ri(rng, 2, lim);
      return { prompt: `What is the absolute value of ${fmt(n)}? (That is, |${fmt(n)}|.)`, answer: Math.abs(n), hint1: 'Absolute value is the distance from 0 on the number line, so it is never negative.', hint2: `${fmt(n)} is ${Math.abs(n)} units from 0, so |${fmt(n)}| = ${Math.abs(n)}.` };
    }
    if (v === 1) {
      const a = -ri(rng, 3, lim);
      const b = -ri(rng, 3, lim);
      if (a === b) return NUMBER['6.NS.7'](rng, d);
      const deeper = Math.min(a, b);
      const shallower = Math.max(a, b);
      return { prompt: `Diver A is at ${fmt(a)} feet and Diver B is at ${fmt(b)} feet. How many feet higher is the diver who is closer to the surface?`, answer: shallower - deeper, hint1: 'Compare distances on a number line. The one closer to 0 is higher.', hint2: `${fmt(shallower)} is higher than ${fmt(deeper)}. The gap is ${fmt(shallower)} ${MINUS} (${fmt(deeper)}) = ${shallower - deeper}.` };
    }
    if (v === 2) {
      const xs = shuffled(rng, Array.from(new Set(Array.from({ length: 5 }, () => pick(rng, [-1, 1]) * ri(rng, 1, lim)))));
      if (xs.length < 4) return NUMBER['6.NS.7'](rng, d);
      const sorted = sortNum(xs);
      return { prompt: `Put these in order from least to greatest: ${xs.map(fmt).join(', ')}. What is the second number in the ordered list?`, answer: sorted[1], hint1: 'On a number line, numbers farther left are smaller. Negatives with a larger absolute value are smaller.', hint2: `In order: ${sorted.map(fmt).join(', ')}. The second one is ${fmt(sorted[1])}.` };
    }
    const lo = ri(rng, -lim, -2);
    const hi = ri(rng, 2, lim);
    return { prompt: `How many integers are there from ${fmt(lo)} to ${fmt(hi)}, counting both ends?`, answer: hi - lo + 1, hint1: 'Count the distance from the lower end to the upper end, then add 1 to include both ends.', hint2: `${hi} ${MINUS} (${fmt(lo)}) = ${hi - lo}, and ${hi - lo} + 1 = ${hi - lo + 1}.` };
  },

  // Distances on the coordinate plane (same x or same y).
  '6.NS.8': (rng, d) => {
    const lim = byLevel(d, 6, 9, 15);
    const v = ri(rng, 0, 2);
    const pt = () => pick(rng, [-1, 1]) * ri(rng, 1, lim);
    if (v === 0) {
      const x = pt();
      const y1 = pt();
      let y2 = pt();
      if (y2 === y1) y2 = y1 + 3;
      const dist = Math.abs(y1 - y2);
      return { prompt: `Point A is at (${fmt(x)}, ${fmt(y1)}) and point B is at (${fmt(x)}, ${fmt(y2)}). How far apart are A and B?`, answer: dist, hint1: 'The points share an x-coordinate, so find the distance between the y-coordinates. Use absolute values if the signs differ.', hint2: `|${fmt(y1)} ${MINUS} (${fmt(y2)})| = ${dist}.` };
    }
    if (v === 1) {
      const y = pt();
      const x1 = pt();
      let x2 = pt();
      if (x2 === x1) x2 = x1 + 4;
      const dist = Math.abs(x1 - x2);
      return { prompt: `Point P is at (${fmt(x1)}, ${fmt(y)}) and point Q is at (${fmt(x2)}, ${fmt(y)}). How far apart are P and Q?`, answer: dist, hint1: 'The points share a y-coordinate, so find the distance between the x-coordinates.', hint2: `|${fmt(x1)} ${MINUS} (${fmt(x2)})| = ${dist}.` };
    }
    const x1 = pt();
    const y1 = pt();
    const w = ri(rng, 2, byLevel(d, 7, 10, 14));
    const h = ri(rng, 2, byLevel(d, 7, 10, 14));
    return {
      prompt: `A rectangle has corners at (${fmt(x1)}, ${fmt(y1)}), (${fmt(x1 + w)}, ${fmt(y1)}), (${fmt(x1 + w)}, ${fmt(y1 + h)}) and (${fmt(x1)}, ${fmt(y1 + h)}). What is its perimeter?`,
      answer: 2 * (w + h),
      hint1: 'Find the length and width from the coordinates, then add all four sides.',
      hint2: `Width: |${fmt(x1 + w)} ${MINUS} (${fmt(x1)})| = ${w}. Height: |${fmt(y1 + h)} ${MINUS} (${fmt(y1)})| = ${h}. Perimeter: 2 × (${w} + ${h}) = ${2 * (w + h)}.`,
    };
  },
};

void fix;
