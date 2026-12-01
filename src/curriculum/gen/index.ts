import type { GenDef } from './types';
import { UNIT1 } from './unit1'; import { UNIT2 } from './unit2'; import { UNIT3 } from './unit3'; import { UNIT4 } from './unit4';
import { UNIT5 } from './unit5'; import { UNIT6 } from './unit6'; import { UNIT7 } from './unit7'; import { UNIT8 } from './unit8';
export const ALL_GENS: GenDef[] = [...UNIT1, ...UNIT2, ...UNIT3, ...UNIT4, ...UNIT5, ...UNIT6, ...UNIT7, ...UNIT8];
export const GEN_BY_ID = new Map(ALL_GENS.map((g) => [g.id, g]));
