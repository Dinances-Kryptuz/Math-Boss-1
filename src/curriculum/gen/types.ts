import type { Diff, GQ, G } from './kit';
export type { Diff, GQ, G };
/** One generator template. `skill` is a catalog skill id. `verify` independently recomputes the answer from `q.facts`. */
export interface GenDef {
  /** Stable template id, unique across the bank, e.g. "g6u1.rates.unit-price/total-over-count". Never change once shipped. */
  id: string;
  skill: string;
  /** Difficulties this template supports (default all three). */
  diffs?: Diff[];
  make: (g: G, d: Diff) => GQ;
  /** Must recompute the correct answer from q.facts by a DIFFERENT route than make() and return true when it agrees. */
  verify: (q: GQ, d: Diff) => boolean;
}
