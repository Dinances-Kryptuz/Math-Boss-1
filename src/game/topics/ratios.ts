// 6.RP: Ratios and Proportional Relationships
import { agree, byLevel, coprimePair, fix, fmt, gcd, money, pick, r6, ri, shuffled, type Gen } from './helpers';

const PAIRS: [string, string][] = [['cats', 'dogs'], ['red marbles', 'blue marbles'], ['girls', 'boys'], ['apples', 'oranges'], ['guitars', 'drums'], ['pens', 'pencils']];

const ITEMS: [string, string][] = [['notebook', 'notebooks'], ['granola bar', 'granola bars'], ['pencil', 'pencils'], ['sticker pack', 'sticker packs'], ['juice box', 'juice boxes'], ['ticket', 'tickets']];

export const RATIOS: Record<string, Gen> = {
  '6.RP.1': (rng, d) => {
    const [x, y] = pick(rng, PAIRS);
    const [lo, hi, kLo, kHi] = byLevel<[number, number, number, number]>(d, [1, 6, 2, 4], [2, 9, 3, 9], [3, 12, 5, 15]);
    const [a, b] = coprimePair(rng, lo, hi);
    const k = ri(rng, kLo, kHi);
    const A = a * k;
    const B = b * k;
    const g = agree(gcd(A, B), k, 'gcd');
    const v = ri(rng, 0, 2);
    const steps = `The greatest common factor of ${A} and ${B} is ${g}. ${A} ÷ ${g} = ${a} and ${B} ÷ ${g} = ${b}, so the ratio is ${a}:${b}.`;
    if (v === 0) return { prompt: `The ratio of ${x} to ${y} is ${A}:${B}. Written in simplest form, what is the second number?`, answer: b, hint1: 'Divide both numbers by their greatest common factor to write a ratio in simplest form.', hint2: steps };
    if (v === 1) return { prompt: `There are ${A} ${x} and ${B} ${y}. In simplest form the ratio of ${x} to ${y} is a:b. What is a?`, answer: a, hint1: 'Divide both numbers by their greatest common factor to write a ratio in simplest form.', hint2: steps };
    const W = Math.min(A, B);
    const T = Math.max(A, B);
    return {
      prompt: `A team won ${W} of the ${T} games it played. In simplest form, the ratio of wins to games played is a:b. What is b?`,
      answer: T / g,
      hint1: 'Wins to games played compares a part to the whole. Divide both numbers by their greatest common factor.',
      hint2: `The greatest common factor of ${W} and ${T} is ${g}. ${W} ÷ ${g} = ${W / g} and ${T} ÷ ${g} = ${T / g}, so the ratio is ${W / g}:${T / g}.`,
    };
  },

  '6.RP.2': (rng, d) => {
    const v = ri(rng, 0, 2);
    if (v === 0) {
      const [one, many] = pick(rng, ITEMS);
      const n = byLevel(d, ri(rng, 2, 6), ri(rng, 3, 12), ri(rng, 4, 15));
      const cents = byLevel(d, ri(rng, 2, 9) * 100, pick(rng, [75, 125, 150, 225, 250, 325, 450]), ri(rng, 21, 95) * 5 + ri(rng, 1, 3) * 100);
      const p = cents / 100;
      const total = r6(p * n);
      return {
        prompt: `${n} ${many} cost ${money(total)}. How many dollars does 1 ${one} cost?`,
        answer: agree(p, r6(total / n), 'unit price'),
        hint1: 'A unit rate compares to 1 unit. Divide the total cost by the number of items.',
        hint2: `${money(total)} ÷ ${n} = ${money(p)}.`,
      };
    }
    if (v === 1) {
      const h = byLevel(d, ri(rng, 2, 6), ri(rng, 3, 9), pick(rng, [2.5, 3.5, 4.5, 5.5, 7.5]));
      const s = byLevel(d, ri(rng, 20, 60), ri(rng, 35, 70), ri(rng, 6, 18) * 4);
      const dist = r6(s * h);
      return {
        prompt: `A car travels ${fmt(dist)} miles in ${fmt(h)} hours at a constant speed. How many miles does it travel in 1 hour?`,
        answer: agree(s, r6(dist / h), 'speed'),
        hint1: 'The unit rate is miles per hour. Divide the distance by the time.',
        hint2: `${fmt(dist)} ÷ ${fmt(h)} = ${fmt(s)} miles per hour.`,
      };
    }
    const m = byLevel(d, ri(rng, 2, 6), ri(rng, 3, 10), ri(rng, 4, 12));
    const w = byLevel(d, ri(rng, 5, 15), ri(rng, 12, 40), ri(rng, 25, 85) / 5);
    const words = r6(w * m);
    return {
      prompt: `A student types ${fmt(words)} words in ${m} minutes. How many words is that per minute?`,
      answer: agree(w, r6(words / m), 'rate'),
      hint1: 'A rate per minute compares to 1 minute. Divide the words by the minutes.',
      hint2: `${fmt(words)} ÷ ${m} = ${fmt(w)} words per minute.`,
    };
  },

  '6.RP.3a': (rng, d) => {
    const [lo, hi, mLo, mHi] = byLevel<[number, number, number, number]>(d, [1, 5, 2, 4], [2, 9, 3, 6], [3, 12, 4, 9]);
    const [a, b] = coprimePair(rng, lo, hi);
    const m = ri(rng, mLo, mHi);
    const v = ri(rng, 0, 3);
    if (v === 0) {
      return { prompt: `The ratios ${a}:${b} and ${a * m}:? are equivalent. What is the missing number?`, answer: agree(b * m, (a * m * b) / a, 'ratio'), hint1: 'Equivalent ratios come from multiplying both numbers by the same number.', hint2: `${a} × ${m} = ${a * m}, so multiply ${b} by ${m} too: ${b} × ${m} = ${b * m}.` };
    }
    if (v === 1) {
      return { prompt: `The ratios ${a}:${b} and ?:${b * m} are equivalent. What is the missing number?`, answer: agree(a * m, (b * m * a) / b, 'ratio'), hint1: 'Equivalent ratios come from multiplying both numbers by the same number.', hint2: `${b} × ${m} = ${b * m}, so multiply ${a} by ${m} too: ${a} × ${m} = ${a * m}.` };
    }
    if (v === 2) {
      return {
        prompt: `Ratio table: ${a}:${b}, ${2 * a}:${2 * b}, ${3 * a}:${3 * b}, ${m + 3}:?  Wait. What goes in the missing spot if the first number is ${a * (m + 3)}? (Second number of the row ${a * (m + 3)}:?)`.replace(/Ratio table.*$/, `In a ratio table the rows are ${a}:${b}, ${2 * a}:${2 * b}, ${3 * a}:${3 * b}. The row that starts with ${a * (m + 3)} has what second number?`),
        answer: b * (m + 3),
        hint1: 'Every row is the first row multiplied by the same number.',
        hint2: `${a} × ${m + 3} = ${a * (m + 3)}, so the second number is ${b} × ${m + 3} = ${b * (m + 3)}.`,
      };
    }
    return { prompt: `${a * m}:${b * m} is equivalent to ${a}:?. What is the missing number?`, answer: agree(b, (a * m * b * m) / (a * m * m) , 'scale down'), hint1: 'To find a simpler equivalent ratio, divide both numbers by the same number.', hint2: `${a * m} ÷ ${m} = ${a}, so divide ${b * m} by ${m} too: ${b * m} ÷ ${m} = ${b}.` };
  },

  '6.RP.3b': (rng, d) => {
    const v = ri(rng, 0, 2);
    if (v === 0) {
      const [one, many] = pick(rng, [['pound', 'pounds of apples'], ['pound', 'pounds of grapes'], ['gallon', 'gallons of paint'], ['bag', 'bags of rice']]);
      const n1 = byLevel(d, ri(rng, 2, 5), ri(rng, 3, 8), ri(rng, 4, 12));
      const n2 = n1 + byLevel(d, ri(rng, 1, 4), ri(rng, 2, 7), ri(rng, 3, 10));
      const unit = byLevel(d, ri(rng, 2, 8), pick(rng, [1.5, 2.5, 3.5, 4.25, 2.75]), pick(rng, [1.25, 2.4, 3.15, 4.8, 5.35]));
      const c1 = r6(unit * n1);
      const c2 = r6(unit * n2);
      return {
        prompt: `${n1} ${many} cost ${money(c1)}. At the same price, how many dollars do ${n2} ${many} cost?`,
        answer: agree(c2, r6((c1 / n1) * n2), 'price'),
        hint1: 'Find the cost of 1 first (the unit rate). Then multiply by the new amount.',
        hint2: `${money(c1)} ÷ ${n1} = ${money(unit)} for 1 ${one}. Then ${money(unit)} × ${n2} = ${money(c2)}.`,
      };
    }
    if (v === 1) {
      const h1 = byLevel(d, ri(rng, 2, 4), ri(rng, 3, 6), ri(rng, 4, 8));
      const h2 = h1 + byLevel(d, ri(rng, 1, 3), ri(rng, 2, 5), ri(rng, 3, 7));
      const s = byLevel(d, ri(rng, 10, 40), ri(rng, 12, 60), ri(rng, 15, 75));
      const d1 = s * h1;
      const d2 = s * h2;
      return {
        prompt: `A cyclist rides ${d1} miles in ${h1} hours at a constant speed. How many miles does the cyclist ride in ${h2} hours?`,
        answer: agree(d2, (d1 / h1) * h2, 'distance'),
        hint1: 'Find the speed (miles per hour) first, then multiply by the new time.',
        hint2: `${d1} ÷ ${h1} = ${s} miles per hour. Then ${s} × ${h2} = ${d2} miles.`,
      };
    }
    const r = byLevel(d, ri(rng, 5, 12), ri(rng, 8, 20), ri(rng, 12, 35));
    const t1 = byLevel(d, ri(rng, 2, 5), ri(rng, 3, 8), ri(rng, 4, 9));
    const t2 = t1 + byLevel(d, ri(rng, 2, 6), ri(rng, 3, 9), ri(rng, 4, 12));
    return {
      prompt: `A printer prints ${r * t1} pages in ${t1} minutes. How many minutes will it take to print ${r * t2} pages at the same rate?`,
      answer: agree(t2, (r * t2) / ((r * t1) / t1), 'time'),
      hint1: 'Find the pages per minute first. Then divide the new number of pages by that rate.',
      hint2: `${r * t1} ÷ ${t1} = ${r} pages per minute. Then ${r * t2} ÷ ${r} = ${t2} minutes.`,
    };
  },

  '6.RP.3c': (rng, d) => {
    const pcts = byLevel<number[]>(d, [10, 20, 25, 50], [5, 15, 30, 40, 60, 75, 80], [8, 12, 35, 45, 65, 85, 90, 95]);
    const p = pick(rng, pcts);
    const step = 100 / gcd(100, p);
    const N = step * ri(rng, 1, Math.max(1, Math.floor(byLevel(d, 200, 400, 600) / step)));
    const part = (N * p) / 100;
    const v = ri(rng, 0, 3);
    if (v === 0) {
      return { prompt: `What is ${p}% of ${N}?`, answer: agree(part, (p / 100) * N, 'percent'), hint1: 'A percent is a rate per 100. Write the percent as a fraction out of 100, then multiply.', hint2: `${p}% = ${p}/100. ${N} × ${p} ÷ 100 = ${fmt(part)}.` };
    }
    if (v === 1) {
      return { prompt: `${fmt(part)} is ${p}% of what number?`, answer: agree(N, part / (p / 100), 'whole'), hint1: 'If the part is p% of the whole, divide the part by p/100 to find the whole.', hint2: `${p}% means ${p}/100. ${fmt(part)} ÷ ${p / 100 } = ${N}.`.replace(`${p / 100 } =`, `${r6(p / 100)} =`) };
    }
    if (v === 2) {
      return { prompt: `What percent of ${N} is ${fmt(part)}? (Type just the number.)`, answer: agree(p, (part / N) * 100, 'percent of'), hint1: 'Divide the part by the whole, then multiply by 100 to get a percent.', hint2: `${fmt(part)} ÷ ${N} = ${r6(part / N)}. ${r6(part / N)} × 100 = ${p}%.` };
    }
    return {
      prompt: `A jacket costs ${money(N)}. It is on sale for ${p}% off. How many dollars is the discount?`,
      answer: agree(part, N - (N - part), 'discount'),
      hint1: 'The discount is the percent off, taken of the original price.',
      hint2: `${p}% of ${N} = ${N} × ${p}/100 = ${money(part)}.`,
    };
  },

  '6.RP.3d': (rng, d) => {
    type U = { big: string; small: string; f: number };
    const units: U[] = [
      { big: 'feet', small: 'inches', f: 12 }, { big: 'yards', small: 'feet', f: 3 }, { big: 'pounds', small: 'ounces', f: 16 },
      { big: 'gallons', small: 'quarts', f: 4 }, { big: 'quarts', small: 'pints', f: 2 }, { big: 'pints', small: 'cups', f: 2 },
      { big: 'kilometers', small: 'meters', f: 1000 }, { big: 'meters', small: 'centimeters', f: 100 }, { big: 'centimeters', small: 'millimeters', f: 10 },
      { big: 'kilograms', small: 'grams', f: 1000 }, { big: 'liters', small: 'milliliters', f: 1000 }, { big: 'hours', small: 'minutes', f: 60 }, { big: 'minutes', small: 'seconds', f: 60 },
    ];
    const chains: (U & { via: string })[] = [
      { big: 'yards', small: 'inches', f: 36, via: '1 yard = 3 feet and 1 foot = 12 inches, so 1 yard = 36 inches' },
      { big: 'gallons', small: 'cups', f: 16, via: '1 gallon = 4 quarts, 1 quart = 2 pints and 1 pint = 2 cups, so 1 gallon = 16 cups' },
      { big: 'hours', small: 'seconds', f: 3600, via: '1 hour = 60 minutes and 1 minute = 60 seconds, so 1 hour = 3,600 seconds' },
      { big: 'kilometers', small: 'centimeters', f: 100000, via: '1 kilometer = 1,000 meters and 1 meter = 100 centimeters, so 1 kilometer = 100,000 centimeters' },
    ];
    const useChain = d === 'hard' && ri(rng, 0, 2) === 0;
    const u = useChain ? pick(rng, chains) : pick(rng, units);
    const via = useChain ? (u as U & { via: string }).via : `1 ${u.big.replace(/s$/, '')} = ${u.f} ${u.small}`;
    const bigVals = byLevel<number[]>(d, [2, 3, 4, 5, 6, 8, 10], [1.5, 2.5, 3, 4.5, 6, 7.5, 12], [0.5, 0.25, 2.25, 3.5, 4.75, 7.25, 9.5]);
    const v = useChain ? pick(rng, [2, 3, 5, 0.5, 1.5]) : pick(rng, bigVals);
    const small = r6(v * u.f);
    if (d !== 'easy' && ri(rng, 0, 1) === 1 && Number.isInteger(small) && small < 100000) {
      return { prompt: `Convert ${fmt(small)} ${u.small} to ${u.big}.`, answer: agree(v, small / u.f, 'convert'), hint1: 'Going from a smaller unit to a larger unit, divide.', hint2: `${via}. ${fmt(small)} ÷ ${fmt(u.f)} = ${fmt(v)}.` };
    }
    return { prompt: `Convert ${fmt(v)} ${u.big} to ${u.small}.`, answer: agree(small, v * u.f, 'convert'), hint1: 'Going from a larger unit to a smaller unit, multiply.', hint2: `${via}. ${fmt(v)} × ${fmt(u.f)} = ${fmt(small)}.` };
  },
};
void shuffled;
void fix;
