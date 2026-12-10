import type { Gen } from './helpers';
import { EXPRESSIONS } from './expressions';
import { GEOMETRY } from './geometry';
import { NUMBER } from './number';
import { RATIOS } from './ratios';
import { STATS } from './stats';

/** Every Grade 6 topic generator, keyed by Ohio standard code. */
export const GRADE6_GENERATORS: Record<string, Gen> = { ...RATIOS, ...NUMBER, ...EXPRESSIONS, ...GEOMETRY, ...STATS };
