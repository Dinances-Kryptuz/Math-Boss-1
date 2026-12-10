// 6.SP: Statistics and Probability
import { agree, byLevel, fmt, MINUS, median, pick, quartiles, r6, ri, shuffled, sortNum, sum, type Gen } from './helpers';

const STATISTICAL = [
  'How many pets does each student in our school have?',
  'How tall are the sixth graders in our school?',
  'How many minutes does each student spend on homework each night?',
  'What are the prices of cereal at the stores in town?',
  'How many text messages do students send in a day?',
  'How long does it take students to get to school?',
];
const NOT_STATISTICAL = [
  'How old is our principal?',
  'How many students are in my math class today?',
  'What is the height of the tallest tree in the park?',
  'How many pages are in this book?',
  'What time does the school bell ring?',
  'How much does my backpack weigh?',
];

function data(rng: () => number, n: number, lo: number, hi: number): number[] {
  return Array.from({ length: n }, () => ri(rng, lo, hi));
}

export const STATS: Record<string, Gen> = {
  // Recognize statistical questions.
  '6.SP.1': (rng, d) => {
    const total = byLevel(d, 4, 5, 6);
    const k = ri(rng, 1, total - 1);
    const picked = [...shuffled(rng, STATISTICAL).slice(0, k).map((q) => [q, true] as const), ...shuffled(rng, NOT_STATISTICAL).slice(0, total - k).map((q) => [q, false] as const)];
    const mixed = shuffled(rng, picked);
    const count = mixed.filter((m) => m[1]).length;
    return {
      prompt: `A statistical question expects answers that vary. How many of these are statistical questions? ${mixed.map((m, i) => `(${i + 1}) ${m[0]}`).join(' ')}`,
      answer: agree(count, k, 'statistical count'),
      hint1: 'A statistical question anticipates variability in the data. If everyone would get the same single answer, it is not statistical.',
      hint2: `Statistical: ${mixed.map((m, i) => (m[1] ? i + 1 : 0)).filter(Boolean).join(', ')}. The others have one fixed answer. So the count is ${count}.`,
    };
  },

  // Describe a distribution: range, spread, center.
  '6.SP.2': (rng, d) => {
    const n = byLevel(d, 6, 8, 10);
    const xs = data(rng, n, byLevel(d, 1, 5, 10), byLevel(d, 20, 60, 120));
    const s = sortNum(xs);
    const v = ri(rng, 0, 1);
    if (v === 0) return { prompt: `Here are the data values: ${xs.join(', ')}. What is the range (greatest minus least)?`, answer: s[n - 1] - s[0], hint1: 'The range tells how spread out the data are: greatest value minus least value.', hint2: `Greatest = ${s[n - 1]}, least = ${s[0]}. ${s[n - 1]} ${MINUS} ${s[0]} = ${s[n - 1] - s[0]}.` };
    return { prompt: `Here are the data values: ${xs.join(', ')}. What is the median?`, answer: median(s), hint1: 'Put the values in order. The median is the middle value, or the mean of the two middle values when there is an even number.', hint2: `In order: ${s.join(', ')}. ${n % 2 ? `The middle value is ${median(s)}.` : `The two middle values are ${s[n / 2 - 1]} and ${s[n / 2]}, and their mean is ${fmt(median(s))}.`}` };
  },

  // Measures of center (mean, median) and variation.
  '6.SP.3': (rng, d) => {
    const v = ri(rng, 0, 2);
    const n = byLevel(d, 4, 5, 6);
    if (v === 0) {
      const mean = ri(rng, 4, byLevel(d, 12, 30, 80));
      const xs = Array.from({ length: n }, () => mean);
      let spread = ri(rng, 1, byLevel(d, 3, 6, 12));
      for (let i = 0; i + 1 < n; i += 2) { xs[i] += spread; xs[i + 1] -= spread; spread = ri(rng, 1, byLevel(d, 3, 6, 12)); }
      const ans = agree(sum(xs) / n, mean, 'mean');
      return { prompt: `Find the mean of ${shuffled(rng, xs).join(', ')}.`, answer: ans, hint1: 'The mean is the amount each value would be if they were all shared equally: add them, then divide by how many there are.', hint2: `${xs.join(' + ')} = ${sum(xs)}. ${sum(xs)} ÷ ${n} = ${mean}.` };
    }
    if (v === 1) {
      const mean = ri(rng, 6, byLevel(d, 20, 50, 90));
      const xs = data(rng, n - 1, Math.max(1, mean - 6), mean + 6);
      const missing = mean * n - sum(xs);
      if (missing < 0) return STATS['6.SP.3'](rng, d);
      return { prompt: `The mean of ${n} numbers is ${mean}. The first ${n - 1} numbers are ${xs.join(', ')}. What is the last number?`, answer: missing, hint1: 'The total of all the numbers is the mean times how many there are. Subtract the numbers you know.', hint2: `Total = ${mean} × ${n} = ${mean * n}. Known: ${sum(xs)}. Missing: ${mean * n} ${MINUS} ${sum(xs)} = ${missing}.` };
    }
    const xs = data(rng, n + 2, 3, byLevel(d, 20, 50, 90));
    const s = sortNum(xs);
    return { prompt: `The median of the data ${xs.join(', ')} is a measure of center. What is it?`, answer: median(s), hint1: 'Order the numbers from least to greatest, then find the middle.', hint2: `In order: ${s.join(', ')}. The median is ${fmt(median(s))}.` };
  },

  // Displays: dot plots, histograms, box plots (five-number summary).
  '6.SP.4': (rng, d) => {
    const v = ri(rng, 0, 2);
    if (v === 0) {
      const n = byLevel(d, 7, 9, 11);
      const xs = sortNum(data(rng, n, 2, byLevel(d, 30, 60, 100)));
      const [q1, , q3] = quartiles(xs);
      return { prompt: `The data are ${xs.join(', ')}. In a box plot, the box runs from the first quartile (Q1) to the third quartile (Q3). What is Q3 ${MINUS} Q1 (the interquartile range)?`, answer: r6(q3 - q1), hint1: 'Split the ordered data at the median. Q1 is the median of the lower half and Q3 is the median of the upper half. Leave out the median itself when the count is odd.', hint2: `Q1 = ${fmt(q1)} and Q3 = ${fmt(q3)}. ${fmt(q3)} ${MINUS} ${fmt(q1)} = ${fmt(q3 - q1)}.` };
    }
    if (v === 1) {
      const bins = byLevel(d, 4, 5, 6);
      const counts = data(rng, bins, 1, byLevel(d, 7, 10, 15));
      const lo = ri(rng, 0, 4) * 10;
      const labels = counts.map((c, i) => `${lo + i * 10}-${lo + i * 10 + 9}: ${c}`);
      const pickBin = ri(rng, 1, bins - 1);
      return { prompt: `A histogram shows how many students scored in each range. ${labels.join('; ')}. How many students scored ${lo + 10 * pickBin} or higher?`, answer: sum(counts.slice(pickBin)), hint1: 'Add the heights of the bars for every range that is at or above the score.', hint2: `Bars from ${lo + 10 * pickBin} up: ${counts.slice(pickBin).join(' + ')} = ${sum(counts.slice(pickBin))}.` };
    }
    const min = ri(rng, 2, 20);
    const q1 = min + ri(rng, 3, 15);
    const med = q1 + ri(rng, 2, 15);
    const q3 = med + ri(rng, 2, 15);
    const max = q3 + ri(rng, 3, 20);
    return { prompt: `A box plot has minimum ${min}, Q1 ${q1}, median ${med}, Q3 ${q3} and maximum ${max}. What is the interquartile range?`, answer: q3 - q1, hint1: 'The interquartile range (IQR) is Q3 minus Q1. It is the width of the box.', hint2: `${q3} ${MINUS} ${q1} = ${q3 - q1}.` };
  },

  // Summarize numerical data: number of observations, mean, MAD, effects of outliers.
  '6.SP.5': (rng, d) => {
    const v = ri(rng, 0, 3);
    if (v === 0) {
      const vals = [ri(rng, 1, 5), ri(rng, 6, 9), ri(rng, 10, 14)];
      const counts = [ri(rng, 1, 6), ri(rng, 1, 6), ri(rng, 1, 6)];
      const total = sum(counts);
      return { prompt: `A frequency table: the value ${vals[0]} appears ${counts[0]} times, ${vals[1]} appears ${counts[1]} times and ${vals[2]} appears ${counts[2]} times. How many observations are there in all?`, answer: total, hint1: 'The number of observations is the total of all the frequencies.', hint2: `${counts.join(' + ')} = ${total}.` };
    }
    if (v === 1) {
      const n = byLevel(d, 4, 4, 8); // an even count of pairs keeps the MAD a short decimal
      const mean = ri(rng, 16, byLevel(d, 30, 50, 90));
      const xs = Array.from({ length: n }, () => mean);
      for (let i = 0; i + 1 < n; i += 2) { const sp = ri(rng, 1, byLevel(d, 4, 8, 15)); xs[i] += sp; xs[i + 1] -= sp; }
      const mad = sum(xs.map((x) => Math.abs(x - mean))) / n;
      return { prompt: `The data are ${shuffled(rng, xs).join(', ')}. The mean is ${mean}. What is the mean absolute deviation (MAD)? (The average distance of the values from the mean.)`, answer: r6(mad), hint1: 'Find how far each value is from the mean (always positive), then find the mean of those distances.', hint2: `Distances: ${xs.map((x) => Math.abs(x - mean)).join(', ')}. Sum = ${sum(xs.map((x) => Math.abs(x - mean)))}. Divide by ${n}: ${fmt(mad)}.` };
    }
    if (v === 2) {
      const n = byLevel(d, 4, 5, 6);
      const m1 = ri(rng, 8, byLevel(d, 20, 40, 60));
      const xs = Array.from({ length: n }, () => m1);
      for (let i = 0; i + 1 < n; i += 2) { const sp = ri(rng, 1, 6); xs[i] += sp; xs[i + 1] -= sp; }
      const j = ri(rng, 3, 12);
      const outlier = m1 + (n + 1) * j;
      const m2 = agree((sum(xs) + outlier) / (n + 1), m1 + j, 'new mean');
      return { prompt: `The data ${shuffled(rng, xs).join(', ')} have mean ${m1}. An outlier of ${outlier} is added to the data. By how much does the mean increase?`, answer: j, hint1: 'Compute the new mean with the outlier included, then subtract the old mean.', hint2: `New total = ${sum(xs)} + ${outlier} = ${sum(xs) + outlier}, over ${n + 1} values: ${fmt(m2)}. Increase: ${fmt(m2)} ${MINUS} ${m1} = ${j}.` };
    }
    const n = byLevel(d, 5, 7, 9);
    const xs = data(rng, n, 2, byLevel(d, 20, 50, 90));
    const s = sortNum(xs);
    const [q1, , q3] = quartiles(s);
    return { prompt: `The data are ${xs.join(', ')}. What is the interquartile range (Q3 ${MINUS} Q1)?`, answer: r6(q3 - q1), hint1: 'The IQR measures the spread of the middle half of the data. Q1 and Q3 are the medians of the lower and upper halves (leave the median out when the count is odd).', hint2: `In order: ${s.join(', ')}. Q1 = ${fmt(q1)}, Q3 = ${fmt(q3)}. ${fmt(q3)} ${MINUS} ${fmt(q1)} = ${fmt(q3 - q1)}.` };
  },
};

void pick;
