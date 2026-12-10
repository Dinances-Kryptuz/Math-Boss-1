// Independent checks: each question is re-solved here from the TEXT of its prompt, with code that shares nothing with the generators.
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { rngFor } from '../rng';
import { GRADE6_GENERATORS } from './index';
import type { QuestionDifficulty } from '../types';

const LEVELS: QuestionDifficulty[] = ['easy', 'medium', 'hard'];
const num = (s: string): number => Number(s.replace(/−/g, '-').replace(/[$,]/g, ''));
const close = (a: number, b: number, ctx: string) => assert.ok(Math.abs(a - b) < 1e-6, `${ctx}: got ${b}, expected ${a}`);
const list = (s: string): number[] => s.split(',').map((x) => num(x.trim()));
const sorted = (xs: number[]) => [...xs].sort((a, b) => a - b);
const med = (s: number[]) => (s.length % 2 ? s[(s.length - 1) / 2] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2);
const sup: Record<string, string> = { '⁰': '0', '¹': '1', '²': '2', '³': '3', '⁴': '4', '⁵': '5', '⁶': '6' };
const unsup = (s: string) => Number([...s].map((c) => sup[c]).join(''));
const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : a);

type Check = (m: RegExpMatchArray, answer: number) => number;
/** For one topic: [prompt pattern, a function that computes the right answer from the match]. */
const CHECKS: Record<string, [RegExp, Check][]> = {
  '6.RP.2': [
    [/^(\d+) [a-z ]+ cost \$([\d.]+)\. How many dollars does 1/, (m) => num(m[2]) / num(m[1])],
    [/^A car travels ([\d.]+) miles in ([\d.]+) hours/, (m) => num(m[1]) / num(m[2])],
  ],
  '6.RP.3b': [[/^A cyclist rides ([\d.]+) miles in ([\d.]+) hours.*in ([\d.]+) hours\?/, (m) => (num(m[1]) / num(m[2])) * num(m[3])]],
  '6.RP.3c': [
    [/^What percent of ([\d.]+) is ([\d.]+)\?/, (m) => (num(m[2]) / num(m[1])) * 100],
    [/^([\d.]+) is ([\d.]+)% of what number\?/, (m) => num(m[1]) / (num(m[2]) / 100)],
    [/^What is ([\d.]+)% of ([\d.]+)\?/, (m) => (num(m[1]) / 100) * num(m[2])],
  ],
  '6.NS.1': [
    [/^What is (\d+)\/(\d+) ÷ (\d+)\/(\d+)\?/, (m) => num(m[1]) / num(m[2]) / (num(m[3]) / num(m[4]))],
    [/^You have (\d+) .* uses (\d+)\/(\d+) of/, (m) => num(m[1]) / (num(m[2]) / num(m[3]))],
  ],
  '6.NS.2': [
    [/^(\d+) ÷ (\d+) = \?$/, (m) => num(m[1]) / num(m[2])],
    [/^(\d+) ÷ (\d+) has a whole-number quotient and a remainder\./, (m) => num(m[1]) % num(m[2])],
  ],
  '6.NS.3': [
    [/^([\d.]+) \+ ([\d.]+) = \?$/, (m) => num(m[1]) + num(m[2])],
    [/^([\d.]+) − ([\d.]+) = \?$/, (m) => num(m[1]) - num(m[2])],
    [/^([\d.]+) × ([\d.]+) = \?$/, (m) => num(m[1]) * num(m[2])],
    [/^([\d.]+) ÷ ([\d.]+) = \?$/, (m) => num(m[1]) / num(m[2])],
  ],
  '6.NS.4': [
    [/^What is the greatest common factor \(GCF\) of (\d+) and (\d+)\?/, (m) => gcd(num(m[1]), num(m[2]))],
    [/^What is the least common multiple \(LCM\) of (\d+) and (\d+)\?/, (m) => (num(m[1]) * num(m[2])) / gcd(num(m[1]), num(m[2]))],
    [/^Use the distributive property: (\d+) \+ (\d+) = (\d+)\(\? \+ (\d+)\)/, (m) => num(m[1]) / num(m[3])],
  ],
  '6.NS.7': [
    [/^What is the absolute value of (\S+)\?/, (m) => Math.abs(num(m[1]))],
    [/^How many integers are there from (\S+) to (\S+), counting both ends\?/, (m) => num(m[2]) - num(m[1]) + 1],
  ],
  '6.NS.8': [
    [/^Point A is at \((\S+), (\S+)\) and point B is at \((\S+), (\S+)\)/, (m) => Math.abs(num(m[2].replace(')', '')) - num(m[4]))],
  ],
  '6.EE.1': [
    [/^What is (\d+)([⁰¹²³⁴⁵⁶]+)\?/, (m) => num(m[1]) ** unsup(m[2])],
    [/^What is (\d+)([⁰¹²³⁴⁵⁶]+) \+ (\d+)([⁰¹²³⁴⁵⁶]+)\?/, (m) => num(m[1]) ** unsup(m[2]) + num(m[3]) ** unsup(m[4])],
    [/^What is (\d+) × (\d+)([⁰¹²³⁴⁵⁶]+)\?/, (m) => num(m[1]) * num(m[2]) ** unsup(m[3])],
  ],
  '6.EE.2': [
    [/^Evaluate (\d+)x \+ (\d+) when x = (\d+)\./, (m) => num(m[1]) * num(m[3]) + num(m[2])],
    [/^Evaluate (\d+)x − (\d+)y when x = (\d+) and y = (\d+)\./, (m) => num(m[1]) * num(m[3]) - num(m[2]) * num(m[4])],
  ],
  '6.EE.7': [
    [/^Solve for x: x \+ ([\d.]+) = ([\d.]+)$/, (m) => num(m[2]) - num(m[1])],
    [/^Solve for x: ([\d.]+)x = ([\d.]+)$/, (m) => num(m[2]) / num(m[1])],
    [/^Solve for x: x ÷ ([\d.]+) = ([\d.]+)$/, (m) => num(m[2]) * num(m[1])],
  ],
  '6.EE.8': [
    [/^What is the smallest whole number that makes x \+ (\d+) > (\d+) true\?/, (m) => num(m[2]) - num(m[1]) + 1],
    [/^What is the largest whole number that makes x \+ (\d+) < (\d+) true\?/, (m) => num(m[2]) - num(m[1]) - 1],
    [/^What is the largest whole number x such that (\d+)x < (\d+)\?/, (m) => Math.ceil(num(m[2]) / num(m[1])) - 1],
  ],
  '6.G.1': [
    [/^A triangle has a base of (\d+) units and a height of (\d+) units/, (m) => (num(m[1]) * num(m[2])) / 2],
    [/^A parallelogram has a base of (\d+) units and a height of (\d+) units/, (m) => num(m[1]) * num(m[2])],
    [/^A trapezoid has parallel sides of (\d+) and (\d+) units and a height of (\d+) units/, (m) => ((num(m[1]) + num(m[2])) * num(m[3])) / 2],
    [/^An L-shaped room is a (\d+) by (\d+) rectangle with a (\d+) by (\d+) rectangle cut out/, (m) => num(m[1]) * num(m[2]) - num(m[3]) * num(m[4])],
  ],
  '6.G.2': [
    [/^A rectangular prism is ([\d.]+) units long, ([\d.]+) units wide and ([\d.]+) units high/, (m) => num(m[1]) * num(m[2]) * num(m[3])],
    [/^A box is (\d+) units long, (\d+) units wide and (\d+) units high\. How many cubes with edges of ½/, (m) => num(m[1]) * num(m[2]) * num(m[3]) * 8],
  ],
  '6.G.4': [
    [/^A rectangular prism is (\d+) by (\d+) by (\d+)\./, (m) => 2 * (num(m[1]) * num(m[2]) + num(m[1]) * num(m[3]) + num(m[2]) * num(m[3]))],
    [/^What is the surface area of a cube with edges of (\d+) units/, (m) => 6 * num(m[1]) ** 2],
    [/^A square pyramid has a base (\d+) units on each side\. Each of its 4 triangular faces has base \d+ and slant height (\d+)/, (m) => num(m[1]) ** 2 + 4 * 0.5 * num(m[1]) * num(m[2])],
  ],
  '6.SP.2': [
    [/^Here are the data values: ([\d, ]+)\. What is the range/, (m) => Math.max(...list(m[1])) - Math.min(...list(m[1]))],
    [/^Here are the data values: ([\d, ]+)\. What is the median/, (m) => med(sorted(list(m[1])))],
  ],
  '6.SP.3': [
    [/^Find the mean of ([\d, ]+)\./, (m) => list(m[1]).reduce((a, b) => a + b, 0) / list(m[1]).length],
    [/^The mean of (\d+) numbers is (\d+)\. The first \d+ numbers are ([\d, ]+)\./, (m) => num(m[1]) * num(m[2]) - list(m[3]).reduce((a, b) => a + b, 0)],
  ],
  '6.SP.5': [
    [/^The data are ([\d, ]+)\. The mean is (\d+)\. What is the mean absolute deviation/, (m) => list(m[1]).reduce((a, x) => a + Math.abs(x - num(m[2])), 0) / list(m[1]).length],
    [/^The data ([\d, ]+) have mean (\d+)\. An outlier of (\d+) is added to the data\./, (m) => (list(m[1]).reduce((a, b) => a + b, 0) + num(m[3])) / (list(m[1]).length + 1) - num(m[2])],
  ],
};

describe('questions re-solved independently from their wording', () => {
  for (const [topic, checks] of Object.entries(CHECKS)) {
    it(`${topic}: ${checks.length} question shape(s) check out`, () => {
      const hits = checks.map(() => 0);
      for (const d of LEVELS) {
        for (let seed = 0; seed < 500; seed++) {
          const c = GRADE6_GENERATORS[topic](rngFor('verify', topic, d, seed), d);
          checks.forEach(([re, solve], i) => {
            const m = c.prompt.match(re);
            if (!m) return;
            hits[i] += 1;
            close(solve(m, c.answer), c.answer, `${topic} ${d} #${seed}: ${c.prompt}`);
          });
        }
      }
      hits.forEach((n, i) => assert.ok(n > 20, `${topic}: pattern ${i} (${checks[i][0]}) only matched ${n} questions, so it is not really checking anything`));
    });
  }
});
