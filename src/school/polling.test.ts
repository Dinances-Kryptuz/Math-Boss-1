import assert from 'node:assert/strict';
import test from 'node:test';
import { nextPollDelay, POLL } from './polling';

test('polls every few seconds while visible and much slower while hidden', () => {
  assert.equal(nextPollDelay({ hidden: false, failures: 0, random: 0 }), POLL.visibleMs);
  assert.equal(nextPollDelay({ hidden: true, failures: 0, random: 0 }), POLL.hiddenMs);
  assert.ok(POLL.hiddenMs >= 5 * POLL.visibleMs);
});

test('backs off exponentially after errors, up to a cap, and recovers at zero failures', () => {
  const d = (f: number) => nextPollDelay({ hidden: false, failures: f, random: 0 });
  assert.equal(d(1), 2 * d(0));
  assert.equal(d(2), 4 * d(0));
  assert.equal(d(20), POLL.maxBackoffMs);
  assert.equal(d(0), POLL.visibleMs);
});

test('jitter stays within bounds so clients spread out', () => {
  const lo = nextPollDelay({ hidden: false, failures: 0, random: 0 });
  const hi = nextPollDelay({ hidden: false, failures: 0, random: 1 });
  assert.ok(hi > lo && hi <= Math.round(POLL.visibleMs * (1 + POLL.jitter)));
  assert.equal(nextPollDelay({ hidden: false, failures: 0, random: 5 }), hi);
});
