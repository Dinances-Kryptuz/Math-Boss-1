// Coverage report: how many validated templates and DISTINCT generated instances exist per unit/topic/skill/standard.
import { ALL_SKILL_DEFS, SKILL_BY_ID, UNITS } from './catalog';
import { ALL_GENS } from './gen';
import { makeG, type Diff } from './gen/kit';
import { mulberry32 } from '../game/rng';
import { F } from './gen/kit';

export const DIFFS: Diff[] = ['easy', 'medium', 'hard'];
export const SEEDS_PER = 60;

export interface Row { templates: number; instances: number; byDiff: Record<Diff, number> }
const empty = (): Row => ({ templates: 0, instances: 0, byDiff: { easy: 0, medium: 0, hard: 0 } });

export function instanceKey(q: { prompt: string; answer: unknown }): string {
  return `${q.prompt}\u0001${typeof q.answer === 'string' ? q.answer : F(q.answer as never)}`;
}

export function coverage(seeds = SEEDS_PER) {
  const bySkill = new Map<string, Row>();
  const seen = new Set<string>();
  for (const gdef of ALL_GENS) {
    const row = bySkill.get(gdef.skill) ?? empty();
    row.templates += 1;
    for (const d of gdef.diffs ?? DIFFS) {
      const local = new Set<string>();
      for (let s = 0; s < seeds; s++) {
        const q = gdef.make(makeG(mulberry32(s * 7919 + 13)), d);
        const k = instanceKey(q);
        if (!local.has(k)) { local.add(k); if (!seen.has(k)) { seen.add(k); row.instances += 1; row.byDiff[d] += 1; } }
      }
    }
    bySkill.set(gdef.skill, row);
  }
  const sum = (rows: Row[]): Row => rows.reduce((a, r) => ({ templates: a.templates + r.templates, instances: a.instances + r.instances, byDiff: { easy: a.byDiff.easy + r.byDiff.easy, medium: a.byDiff.medium + r.byDiff.medium, hard: a.byDiff.hard + r.byDiff.hard } }), empty());
  const byTopic = new Map<string, Row>();
  const byUnit = new Map<string, Row>();
  const byStandard = new Map<string, Row>();
  for (const u of UNITS) {
    const trs: Row[] = [];
    for (const t of u.topics) {
      const rows = t.skills.map((s) => bySkill.get(s.id) ?? empty());
      byTopic.set(t.id, sum(rows));
      trs.push(byTopic.get(t.id)!);
    }
    byUnit.set(u.id, sum(trs));
  }
  for (const [sid, row] of bySkill) for (const std of SKILL_BY_ID.get(sid)?.standards ?? []) byStandard.set(std, sum([byStandard.get(std) ?? empty(), row]));
  return { bySkill, byTopic, byUnit, byStandard, total: sum([...byUnit.values()]), skillsWithoutTemplates: ALL_SKILL_DEFS.filter((s) => !bySkill.has(s.id)).map((s) => s.id) };
}
