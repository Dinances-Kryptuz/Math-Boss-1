import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ceilScaled } from './exact';

const ref = (start: number, mul: number, level: number, d0: number, d: number): number => {
  const num = BigInt(start) * BigInt(mul) ** BigInt(level);
  const den = BigInt(d0) * BigInt(d) ** BigInt(level);
  return Number((num + den - 1n) / den);
};

test('exact price math matches BigInt for every level and growth used by the game', () => {
  for (const [mul, div] of [[6, 5], [118, 100], [3, 2], [5, 4], [11, 10], [13, 10], [2, 1]]) {
    for (const start of [1, 10, 40, 50, 120, 100_000_000, 123_456_789]) {
      for (const d0 of [1, 25]) {
        for (let level = 0; level <= 120; level++) assert.equal(ceilScaled(start, mul, level, d0, div), ref(start, mul, level, d0, div), `${start} ${mul}/${div} L${level} /${d0}`);
      }
    }
  }
});

test('prices round up, never down', () => {
  assert.equal(ceilScaled(10, 3, 1, 1, 2), 15);
  assert.equal(ceilScaled(1, 3, 1, 1, 2), 2);
  assert.equal(ceilScaled(0, 3, 5, 1, 2), 0);
});
