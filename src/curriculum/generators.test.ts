import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { ALL_SKILL_DEFS, OFFICIAL_STANDARDS, SKILL_BY_ID, UNITS, isOfficialStandard, pathOf } from './catalog';
import { ALL_GENS } from './gen';
import { F, makeG, type Diff } from './gen/kit';
import { parseRational, gradeAnswer, type AnswerSpec } from './rational';
import { coverage, DIFFS, instanceKey } from './coverage';
import { mulberry32 } from '../game/rng';

const SEEDS = 40;
const seeded = (s: number) => makeG(mulberry32(s * 7919 + 13));
const ansText = (a: unknown) => (typeof a === 'string' ? a : F(a as never));

describe('catalog', () => {
  it('ids are unique, hierarchical and every standard is an official Grade 6 code', () => {
    const ids = new Set<string>();
    for (const u of UNITS) for (const t of u.topics) {
      assert.ok(t.id.startsWith(u.id + '.'));
      for (const s of t.skills) {
        assert.ok(!ids.has(s.id), `duplicate ${s.id}`);
        ids.add(s.id);
        assert.ok(s.id.startsWith(t.id + '.'));
        assert.deepEqual(pathOf(s.id), { unit: u.id, topic: t.id, skill: s.id });
        assert.ok(s.standards.length > 0, `${s.id} has no standard`);
        for (const std of s.standards) assert.ok(isOfficialStandard(std), `${s.id}: ${std} is not an official code`);
      }
    }
    assert.equal(UNITS.length, 8);
    assert.ok(OFFICIAL_STANDARDS.includes('6.NS.7.d'));
  });
  it('each unit only claims standards from its own domain range', () => {
    const allowed: Record<string, RegExp> = { g6u1: /^6\.RP\./, g6u2: /^6\.NS\.[123]$/, g6u3: /^6\.NS\.[4-8]/, g6u4: /^6\.EE\.[1-4]/, g6u5: /^6\.EE\.[5-9]/, g6u6: /^6\.G\./, g6u7: /^6\.SP\.[123]/, g6u8: /^6\.SP\.[45]/ };
    for (const s of ALL_SKILL_DEFS) for (const std of s.standards) assert.match(std, allowed[s.unitId], `${s.id} ${std}`);
  });
});

describe('generators', () => {
  it('every catalog skill has at least two templates', () => {
    const c = coverage(5);
    const few = ALL_SKILL_DEFS.filter((s) => (c.bySkill.get(s.id)?.templates ?? 0) < 2).map((s) => s.id);
    assert.deepEqual(few, [], 'skills with fewer than two templates');
  });
  it('template ids are unique and map to catalog skills', () => {
    const ids = new Set<string>();
    for (const g of ALL_GENS) {
      assert.ok(!ids.has(g.id), `duplicate template ${g.id}`);
      ids.add(g.id);
      assert.ok(SKILL_BY_ID.has(g.skill), `${g.id}: unknown skill ${g.skill}`);
      assert.ok(g.id.startsWith(g.skill + '/'), `${g.id} should start with ${g.skill}/`);
    }
  });

  // GEN_UNIT=g6u3 runs only that unit's templates (the full coverage checks below always run on everything).
  for (const gdef of ALL_GENS.filter((g) => !process.env.GEN_UNIT || g.id.startsWith(process.env.GEN_UNIT + '.'))) {
    it(`${gdef.id}: valid, correct, deterministic, varied`, () => {
      const prompts = new Set<string>();
      for (const d of (gdef.diffs ?? DIFFS) as Diff[]) {
        for (let s = 0; s < SEEDS; s++) {
          const where = `${gdef.id} ${d} seed ${s}`;
          const q = gdef.make(seeded(s), d);
          const again = gdef.make(seeded(s), d);
          assert.deepEqual(again, q, `${where}: not deterministic`);
          assert.ok(q.prompt.length >= 12 && q.prompt.length <= 700, `${where}: prompt length ${q.prompt.length}`);
          for (const t of [q.prompt, q.hint1, q.hint2, q.explanation, ...(q.choices ?? [])]) assert.ok(!/NaN|undefined|Infinity|\[object/.test(t), `${where}: bad text "${t}"`);
          assert.ok(q.hint1.length > 5 && q.hint2.length > 5 && q.explanation.length > 5, `${where}: missing hint/explanation`);
          assert.notEqual(q.hint1, q.hint2, `${where}: hints must escalate`);
          const answer = ansText(q.answer);
          if (typeof q.answer !== 'string') {
            assert.ok(Math.abs(q.answer.n) <= 1e7 && q.answer.d <= 1e6, `${where}: answer out of bounds`);
            assert.ok(q.answer.d > 0 && Number.isInteger(q.answer.n), `${where}: invalid rational`);
          }
          // the final answer is never given away by hint 1 or hint 2 (only checked when it is distinctive enough to avoid false hits)
          if (answer.length >= 4) for (const h of [q.hint1, q.hint2]) assert.ok(!h.includes(answer), `${where}: hint reveals the answer "${answer}"`);
          if (q.choices) {
            assert.ok(q.choices.length >= 2 && q.choices.length <= 4, `${where}: ${q.choices.length} choices`);
            assert.equal(new Set(q.choices).size, q.choices.length, `${where}: duplicate choices`);
            assert.equal(q.choices.filter((c) => c === answer).length, 1, `${where}: correct choice must appear exactly once`);
            for (const c of q.choices) assert.ok(c.length > 0 && c.length <= 100, `${where}: choice length`);
          }
          // Authoritative grading agrees with the generator for both question types.
          const spec: AnswerSpec = typeof q.answer === 'string' ? { kind: 'choice', correct: q.answer } : { kind: 'rational', value: q.answer };
          assert.equal(gradeAnswer(spec, q.choices, answer), 'correct', `${where}: grader rejects the intended answer "${answer}"`);
          if (q.choices) for (const c of q.choices) if (c !== answer) assert.equal(gradeAnswer(spec, q.choices, c), 'wrong', `${where}: distractor "${c}" graded correct`);
          if (typeof q.answer !== 'string') assert.ok(parseRational(answer) !== null, `${where}: answer text "${answer}" is not parseable`);
          assert.equal(gdef.verify(q, d), true, `${where}: independent verification failed for: ${q.prompt}`);
          prompts.add(instanceKey(q)); // prompt + correct answer: a multiple-choice item may vary in its choices rather than its stem
        }
      }
      assert.ok(prompts.size >= 10, `${gdef.id}: only ${prompts.size} distinct questions across all seeds (needs real variety)`);
    });
  }
});

describe('coverage', () => {
  it('reports honest counts and meets the 400-instance target with every unit represented', () => {
    const c = coverage();
    const lines = [...c.byUnit].map(([u, r]) => `${u}: ${r.templates} templates, ${r.instances} distinct instances (E ${r.byDiff.easy}/M ${r.byDiff.medium}/H ${r.byDiff.hard})`);
    console.log(`\nGrade 6 bank: ${ALL_GENS.length} templates, ${c.total.instances} distinct instances sampled (${60} seeds/template/difficulty)\n${lines.join('\n')}`);
    assert.ok(c.total.instances >= 400, `only ${c.total.instances} distinct instances`);
    for (const [u, r] of c.byUnit) assert.ok(r.instances >= 40 && r.byDiff.easy > 0 && r.byDiff.medium > 0 && r.byDiff.hard > 0, `${u} thin: ${JSON.stringify(r)}`);
    assert.deepEqual(c.skillsWithoutTemplates, []);
  });
});
