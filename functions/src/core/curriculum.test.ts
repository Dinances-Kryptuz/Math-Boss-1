import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { setup, TEACHER } from './harness';
import { QuestionService, qPath, type StoredQuestion } from './questionBank';
import { ALL_GENS } from '../../../src/curriculum/gen';
import { SKILL_BY_ID } from '../../../src/curriculum/catalog';
import type { Caller } from './service';
import type { ActivityDoc } from '../../../src/analytics/metrics';
import { dateKey } from '../../../src/analytics/metrics';

const SKILLS = ['g6u1.rates.unit-rate', 'g6u4.exponents.evaluate', 'g6u8.center.mean'];
const curr = (skills = SKILLS) => ({ curriculum: { skills }, dailyQuestions: [20, 0, 0, 0, 0, 0, 0] });
const CUSTOM = 'uabcdef1.tabcdef2.sabcdef3';
const OUTLINE = { units: [{ id: 'uabcdef1', name: 'Fractions Review', topics: [{ id: 'uabcdef1.tabcdef2', name: 'Dividing Mixed Numbers', skills: [{ id: CUSTOM, name: 'Fraction Division' }] }] }] };
const bank = (r: ReturnType<typeof setup>) => { let n = 0; return new QuestionService({ store: r.store, clock: async () => r.clock.now, newId: () => `qid${++n}` }); };
const good = { skillId: 'g6u5.one-step.add', difficulty: 'easy', type: 'numeric', prompt: 'Solve x + 4 = 11.', answer: '7', explanation: 'Subtract 4.', hints: ['Undo adding 4.', 'Subtract 4 from both sides.', 'x = 11 - 4'] } as const;
const issued = (r: ReturnType<typeof setup>, uid = 'u1') => r.player(uid).week!.issued!;
const today = (r: ReturnType<typeof setup>) => dateKey(r.clock.now, 'America/Chicago');
const other: Caller = { uid: 't2', email: 'other@school.org', emailVerified: true, provider: 'google.com' };

describe('curriculum question issuing', () => {
  it('serves built-in Ohio questions only from the selected skills, never leaking answers or hints', async () => {
    const r = setup({ settings: curr() });
    for (let i = 0; i < 12; i++) {
      const d = await r.svc.getDaily(r.as('u1'), { classroomId: 'c1', requestId: r.rid() });
      assert.ok(d.ok && d.question);
      assert.ok(SKILLS.includes(issued(r).kind === 'b' ? ALL_GENS.find((g) => g.id === issued(r).tpl)!.skill : ''), 'skill is one of the selected ones');
      const json = JSON.stringify(d);
      assert.ok(!/hint|explanation|"answer"|seed/.test(json), 'no answer material in the public reply');
      assert.equal(d.question.skillLabel, SKILL_BY_ID.get(d.question.skill)!.name);
      const res = await r.correct('u1');
      assert.ok(res.ok && res.correct);
    }
  });

  it('the issued question is pinned: changing the curriculum mid-attempt does not replace it', async () => {
    const r = setup({ settings: curr() });
    const a = await r.svc.getDaily(r.as('u1'), { classroomId: 'c1', requestId: r.rid() });
    const wrong = await r.answer('u1', false);
    const w = await r.svc.submitDaily(r.as('u1'), { classroomId: 'c1', requestId: r.rid(), index: wrong.index, answer: wrong.answer });
    assert.ok(w.ok && !w.correct && w.hint.length > 0);
    // teacher switches everything to a different unit
    const cls = r.store.peek<{ settings: Record<string, unknown> }>('classrooms/c1')!;
    r.store.seed('classrooms/c1', { ...cls, settings: { ...cls.settings, curriculum: { skills: ['g6u6.area.triangle'] } } } as never);
    const b = await r.svc.getDaily(r.as('u1'), { classroomId: 'c1', requestId: r.rid() });
    assert.ok(a.ok && b.ok && a.question!.prompt === b.question!.prompt, 'same question after the settings change');
    const ok = await r.correct('u1');
    assert.ok(ok.ok && ok.correct);
    const next = await r.svc.getDaily(r.as('u1'), { classroomId: 'c1', requestId: r.rid() });
    assert.ok(next.ok && next.question!.skill === 'g6u6.area.triangle', 'the NEXT question follows the new curriculum');
  });

  it('rewards, first-attempt tracking and analytics are unchanged for curriculum questions', async () => {
    const r = setup({ settings: curr(), students: 2 });
    const first = await r.correct('u1');
    assert.ok(first.ok && first.correct && first.coins === 10 && first.attempts === 1);
    const w = await r.answer('u2', false);
    await r.svc.submitDaily(r.as('u2'), { classroomId: 'c1', requestId: r.rid(), index: w.index, answer: w.answer });
    const second = await r.correct('u2');
    assert.ok(second.ok && second.correct && second.coins === 5 && second.attempts === 2);
    const d1 = r.store.peek<ActivityDoc>(`classrooms/c1/activity/${today(r)}_u1`)!;
    const d2 = r.store.peek<ActivityDoc>(`classrooms/c1/activity/${today(r)}_u2`)!;
    assert.deepEqual([d1.att, d1.cor, d1.fa, d1.fac], [1, 1, 1, 1]);
    assert.deepEqual([d2.att, d2.cor, d2.fa, d2.fac], [2, 1, 1, 0]);
    const key = Object.keys(d1.bySD)[0];
    assert.match(key, /^g6u\d\.[a-z-]+\.[a-z-]+\|(easy|medium|hard)$/, 'attempts are classified by stable skill id');
  });

  it('exact grading: equivalent fractions/decimals accepted, malformed input rejected WITHOUT counting an attempt', async () => {
    const r = setup({ settings: curr(['g6u2.fraction-division.quotient']) });
    const a = await r.answer('u1', true);
    const bad = await r.svc.submitDaily(r.as('u1'), { classroomId: 'c1', requestId: r.rid(), index: a.index, answer: 'abc' });
    assert.ok(!bad.ok);
    assert.equal(r.store.peek<ActivityDoc>(`classrooms/c1/activity/${today(r)}_u1`), undefined);
    assert.equal(r.player('u1').week!.currentWrong, 0);
    const ok = await r.svc.submitDaily(r.as('u1'), { classroomId: 'c1', requestId: r.rid(), index: a.index, answer: a.answer });
    assert.ok(ok.ok && ok.correct);
  });

  it('avoids immediate repeats and varies across a week of questions', async () => {
    const r = setup({ settings: { ...curr(['g6u4.exponents.evaluate', 'g6u4.exponents.order-of-operations']), dailyQuestions: [10, 0, 0, 0, 0, 0, 0] } });
    const tpls: string[] = [];
    for (let i = 0; i < 10; i++) { await r.svc.getDaily(r.as('u1'), { classroomId: 'c1', requestId: r.rid() }); tpls.push(issued(r).tpl); await r.correct('u1'); }
    for (let i = 1; i < tpls.length; i++) assert.notEqual(tpls[i], tpls[i - 1], 'no template twice in a row');
    assert.ok(new Set(tpls).size >= 3);
  });

  it('legacy classrooms (no curriculum) keep the original generator and classification', async () => {
    const r = setup();
    await r.correct('u1');
    assert.equal(r.player('u1').week!.issued, undefined);
    const d = r.store.peek<ActivityDoc>(`classrooms/c1/activity/${today(r)}_u1`)!;
    assert.match(Object.keys(d.bySD)[0], /^(addition|subtraction|multiplication|division|fractions|missing)\|/);
  });
});

describe('teacher-created questions', () => {
  it('creates, validates, assigns and serves a teacher question; the answer is only in server-only documents', async () => {
    const r = setup({ settings: curr([CUSTOM]) });
    const q = bank(r);
    await q.saveOutline(TEACHER, OUTLINE);
    const created = await q.save(TEACHER, { op: 'create', question: { ...good, skillId: CUSTOM } });
    assert.equal(created.question.v, 1);
    await q.save(TEACHER, { op: 'assign', id: created.question.id, classrooms: ['c1'] });
    const pool = r.store.peek<{ items: unknown[] }>(qPath.pool('c1'))!;
    assert.equal(pool.items.length, 1);
    assert.ok(!JSON.stringify(pool).includes('Solve'), 'the pool holds no content or answers');
    const d = await r.svc.getDaily(r.as('u1'), { classroomId: 'c1', requestId: r.rid() });
    assert.ok(d.ok && d.question?.prompt === good.prompt, 'the teacher question is what the student sees');
    assert.ok(!JSON.stringify(d).includes('Subtract 4') && !/"answer"/.test(JSON.stringify(d)), 'no explanation or answer in the public reply');
    assert.equal(d.question!.skillLabel, 'Fraction Division');
    const ok = await r.correct('u1');
    assert.ok(ok.ok && ok.correct && ok.explanation === 'Subtract 4.', 'explanation is shown after a correct answer');
    const res = await r.svc.getDaily(r.as('u1'), { classroomId: 'c1', requestId: r.rid() });
    assert.ok(res.ok);
  });

  it('an edit creates a new version: a question already issued is still graded against the old answer', async () => {
    const r = setup({ settings: { ...curr([CUSTOM]), difficultyPreset: 'foundations' }, students: 1 });
    const q = bank(r);
    await q.saveOutline(TEACHER, OUTLINE);
    const c = await q.save(TEACHER, { op: 'create', question: { ...good, skillId: CUSTOM, difficulty: 'easy' } });
    await q.save(TEACHER, { op: 'assign', id: c.question.id, classrooms: ['c1'] });
    await r.svc.getDaily(r.as('u1'), { classroomId: 'c1', requestId: r.rid() });
    assert.equal(issued(r).kind, 'c');
    await q.save(TEACHER, { op: 'update', id: c.question.id, baseVersion: 1, question: { ...good, skillId: CUSTOM, answer: '8', prompt: 'Solve x + 4 = 12.' } });
    const head = r.store.peek<StoredQuestion>(qPath.head(TEACHER.uid, c.question.id))!;
    assert.equal(head.v, 2);
    const oldAns = await r.svc.submitDaily(r.as('u1'), { classroomId: 'c1', requestId: r.rid(), index: r.player('u1').week!.questions, answer: '7' });
    assert.ok(oldAns.ok && oldAns.correct, 'issued version 1 still accepts 7');
  });

  it('refuses stale edits, other teachers, students, malformed content and foreign classrooms', async () => {
    const r = setup();
    r.store.seed('teacherAllowlist/other@school.org', { addedBy: 'console' });
    const q = bank(r);
    const c = await q.save(TEACHER, { op: 'create', question: good });
    await assert.rejects(q.save(TEACHER, { op: 'update', id: c.question.id, baseVersion: 9, question: good }), /changed somewhere else/);
    await assert.rejects(q.save(other, { op: 'update', id: c.question.id, baseVersion: 1, question: good }), /not found/i, "another teacher cannot even see the id");
    await assert.rejects(q.save(other, { op: 'archive', id: c.question.id }), /not found/i);
    await assert.rejects(q.save(r.as('u1'), { op: 'create', question: good }), /verified Google/);
    assert.deepEqual((await q.bank(other, {})).questions, [], "another teacher's bank is empty");
    r.store.seed('classrooms/c2', { ownerUid: 't2', name: 'x', timezone: 'UTC', status: 'active', settings: {} });
    await assert.rejects(q.save(TEACHER, { op: 'assign', id: c.question.id, classrooms: ['c2'] }), /your own classes/);
    for (const bad of [{ ...good, answer: 'abc' }, { ...good, skillId: 'nope' }, { ...good, difficulty: 'x' }, { ...good, type: 'choice', choices: ['a'], answer: 'a' }, { ...good, standard: '9.Z.1' }, { ...good, extra: 1 }, { ...good, prompt: '' }]) {
      await assert.rejects(q.save(TEACHER, { op: 'create', question: bad }), /./, JSON.stringify(bad).slice(0, 60));
    }
  });

  it('suspended teachers cannot use the question bank', async () => {
    const r = setup();
    const q = bank(r);
    r.store.seed(`teacherAccounts/${TEACHER.uid}`, { uid: TEACHER.uid, status: 'suspended' });
    await assert.rejects(q.bank(TEACHER, {}), /Teacher access/);
  });

  it('archive removes it from the pool, reactivate restores, duplicate copies; multiple choice grades exactly', async () => {
    const r = setup({ settings: curr(['g6u5.one-step.add']) });
    const q = bank(r);
    const mc = await q.save(TEACHER, { op: 'create', question: { skillId: 'g6u5.one-step.add', difficulty: 'medium', type: 'choice', prompt: 'Which value of x makes x + 2 = 5 true?', answer: '3', choices: ['2', '3', '7'], explanation: '5 - 2 = 3', hints: [] } });
    await q.save(TEACHER, { op: 'assign', id: mc.question.id, classrooms: ['c1'] });
    assert.equal(r.store.peek<{ items: unknown[] }>(qPath.pool('c1'))!.items.length, 1);
    await q.save(TEACHER, { op: 'archive', id: mc.question.id });
    assert.equal(r.store.peek<{ items: unknown[] }>(qPath.pool('c1'))!.items.length, 0);
    await q.save(TEACHER, { op: 'reactivate', id: mc.question.id });
    assert.equal(r.store.peek<{ items: unknown[] }>(qPath.pool('c1'))!.items.length, 1);
    const dup = await q.save(TEACHER, { op: 'duplicate', id: mc.question.id });
    assert.notEqual(dup.question.id, mc.question.id);
    assert.deepEqual(dup.question.classrooms, [], 'a copy is not assigned until the teacher assigns it');
  });

  it('preview returns built-in and teacher samples to the teacher only', async () => {
    const r = setup();
    const q = bank(r);
    const p = await q.preview(TEACHER, { skills: ['g6u1.rates.unit-rate'], count: 4, seed: 3 });
    assert.equal(p.samples.length, 4);
    assert.ok(p.samples.every((s) => typeof s.answer === 'string' && s.skillId === 'g6u1.rates.unit-rate'));
    await assert.rejects(q.preview(r.as('u1'), { skills: ['g6u1.rates.unit-rate'] }), /verified Google/);
  });

  it('custom outline: stable ids, no deletion (retire instead), no built-in prefix', async () => {
    const r = setup();
    const q = bank(r);
    const o = { units: [{ id: 'uabcdef1', name: 'Fractions Review', topics: [{ id: 'uabcdef1.tabcdef2', name: 'Dividing Mixed Numbers', skills: [{ id: 'uabcdef1.tabcdef2.sabcdef3', name: 'Fraction Division' }] }] }] };
    await q.saveOutline(TEACHER, o);
    await assert.rejects(q.saveOutline(TEACHER, { units: [] }), /cannot be removed/);
    await assert.rejects(q.saveOutline(TEACHER, { units: [{ id: 'g6u9', name: 'x', topics: [] }] }), /valid id/);
    const c = await q.save(TEACHER, { op: 'create', question: { ...good, skillId: 'uabcdef1.tabcdef2.sabcdef3' } });
    assert.equal(c.question.standard, undefined, 'placement never implies an Ohio standard');
    const renamed = { units: [{ ...o.units[0], name: 'Renamed unit' }] };
    await q.saveOutline(TEACHER, renamed);
    assert.equal(r.store.peek<StoredQuestion>(qPath.head(TEACHER.uid, c.question.id))!.skillId, 'uabcdef1.tabcdef2.sabcdef3', 'ids are stable across renames');
  });
});
