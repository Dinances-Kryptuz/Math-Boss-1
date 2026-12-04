// When the browser asks the server for news. Pure, so the timing rules are tested without a browser.
export const POLL = {
  visibleMs: 6_000,
  hiddenMs: 60_000,
  maxBackoffMs: 120_000,
  jitter: 0.25,
};

/** Delay before the next poll: slower while the tab is hidden, exponential after failures, plus jitter so 35 clients do not align. */
export function nextPollDelay(opts: { hidden: boolean; failures: number; random: number }): number {
  const base = opts.hidden ? POLL.hiddenMs : POLL.visibleMs;
  const backoff = Math.min(POLL.maxBackoffMs, base * 2 ** Math.min(opts.failures, 6));
  return Math.round(backoff * (1 + POLL.jitter * Math.min(1, Math.max(0, opts.random))));
}
