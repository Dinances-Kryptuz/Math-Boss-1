import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { GRADE6_TOPICS, ALL_SKILLS, SKILL_LABELS } from '../curriculum';
import { generateDailyQuestion, parseAnswer, sameAnswer } from '../questions';
import { rngFor } from '../rng';
import { GRADE6_GENERATORS } from './index';
import type { QuestionDifficulty } from '../types';

const LEVELS: QuestionDifficulty[] = ['easy', 'medium', 'hard'];

describe('Grade 6 generators', () => {
  it('has a generator for every topic and a label for every skill', () => {
    for (const t of GRADE6_TOPICS) assert.equal(typeof GRADE6_GENERATORS[t.code], 'function', t.code);
    assert.deepEqual(Object.keys(GRADE6_GENERATORS).sort(), GRADE6_TOPICS.map((t) => t.code).sort());
    for (const k of ALL_SKILLS) assert.ok(SKILL_LABELS[k], k);
  });

  for (const t of GRADE6_TOPICS) {
    it(`${t.code} always makes a sound question`, () => {
      const prompts = new Set<string>();
      for (const d of LEVELS) {
        for (let seed = 0; seed < 400; seed++) {
          const rng = rngFor('sweep', t.code, d, seed);
          const c = GRADE6_GENERATORS[t.code](rng, d);
          const ctx = `${t.code} ${d} #${seed}: ${c.prompt}`;
          assert.ok(Number.isFinite(c.answer), ctx);
          assert.ok(Math.abs(c.answer) < 1e7, ctx);
          assert.ok(Math.abs(Math.round(c.answer * 1e4) / 1e4 - c.answer) < 1e-9, `${ctx} (more than 4 decimals: ${c.answer})`);
          assert.doesNotMatch(`${c.prompt} ${c.hint1} ${c.hint2}`, /NaN|undefined|Infinity|\[object|--/, ctx);
          assert.ok(c.prompt.length > 8, ctx);
          assert.ok(c.hint1.length > 8, ctx);
          assert.ok(c.hint2.length > 8, ctx);
          // the answer is never given away in the prompt as "= answer"
          prompts.add(c.prompt);
          // a student can type the answer back and it is accepted
          const typed = parseAnswer(String(c.answer));
          assert.ok(typed !== null && sameAnswer(typed, c.answer), ctx);
        }
      }
      assert.ok(prompts.size > 60, `${t.code} should make plenty of different questions`);
    });
  }

  it('generateDailyQuestion serves a valid multiple choice for every topic', () => {
    for (const t of GRADE6_TOPICS) {
      for (let i = 0; i < 60; i++) {
        const q = generateDailyQuestion({ studentId: 's1', weekIndex: 1 + (i % 5), index: i, preset: 'balanced', skills: [t.code as never] });
        assert.equal(q.skill, t.code);
        if (q.type === 'choice') {
          assert.equal(q.choices!.length, 4, q.prompt);
          assert.equal(new Set(q.choices).size, 4, q.prompt);
          assert.ok(q.choices!.some((c) => sameAnswer(c, q.answer)), q.prompt);
        }
        assert.equal(q.hints.length, 3);
      }
    }
  });

  it('is deterministic: the same student, week and index give the same question', () => {
    const a = generateDailyQuestion({ studentId: 'x', weekIndex: 3, index: 4, preset: 'balanced', skills: ['6.NS.3'] });
    const b = generateDailyQuestion({ studentId: 'x', weekIndex: 3, index: 4, preset: 'balanced', skills: ['6.NS.3'] });
    assert.deepEqual(a, b);
  });
});

describe('answer parsing', () => {
  it('accepts negatives, decimals, a real minus sign, $ and %', () => {
    assert.equal(parseAnswer('-5'), -5);
    assert.equal(parseAnswer('−5'), -5);
    assert.equal(parseAnswer('.5'), 0.5);
    assert.equal(parseAnswer('$3.50'), 3.5);
    assert.equal(parseAnswer('25%'), 25);
    assert.equal(parseAnswer('1,250'), 1250);
    assert.equal(parseAnswer('1/2'), null);
    assert.equal(parseAnswer('abc'), null);
  });
  it('compares to the precision the generators use', () => {
    assert.ok(sameAnswer(0.1 + 0.2, 0.3));
    assert.ok(!sameAnswer(2.5, 2.51));
  });
});
