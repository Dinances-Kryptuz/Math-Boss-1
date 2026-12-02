import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { setup, TEACHER } from './harness';
import { ReportService } from './reports';
import { QuestionService } from './questionBank';
import { addDays, dateKey } from '../../../src/analytics/metrics';
import type { NodeRow } from '../../../src/analytics/reportTypes';

const SK = ['g6u1.rates.unit-rate', 'g6u1.percent.percent-of', 'g6u4.exponents.evaluate', 'g6u8.center.mean'];
const settings = { curriculum: { skills: SK }, dailyQuestions: [20, 20, 20, 20, 20, 20, 20] };
const rep = (r: ReturnType<typeof setup>) => new ReportService({ store: r.store, clock: async () => r.clock.now });
const wrong = async (r: ReturnType<typeof setup>, uid: string) => { const a = await r.answer(uid, false); return r.svc.submitDaily(r.as(uid), { classroomId: 'c1', requestId: r.rid(), index: a.index, answer: a.answer }); };
const flat = (units: NodeRow[]) => units.flatMap((u) => [u, ...u.children, ...u.children.flatMap((t) => t.children)]);
const today = (r: ReturnType<typeof setup>) => dateKey(r.clock.now, 'America/Chicago');

async function practice(r: ReturnType<typeof setup>) {
  for (let i = 0; i < 6; i++) await r.correct('u1');
  for (let i = 0; i < 3; i++) { await wrong(r, 'u2'); await r.correct('u2'); }
}

describe('unit / topic / skill reporting', () => {
  it('aggregates by stable ids; parent counts equal the sum of children and the class totals', async () => {
    const r = setup({ settings, students: 3 });
    await practice(r);
    const out = await rep(r).getReport(TEACHER, { classroomId: 'c1' });
    assert.equal(out.usesCurriculum, true);
    const nodes = flat(out.units);
    for (const u of out.units) {
      assert.equal(u.att, u.children.reduce((a, t) => a + t.att, 0));
      for (const t of u.children) assert.equal(t.att, t.children.reduce((a, s) => a + s.att, 0));
    }
    assert.equal(out.units.reduce((a, u) => a + u.att, 0), out.totals.att);
    assert.equal(out.units.reduce((a, u) => a + u.fac, 0), out.totals.fac);
    const u1 = out.units.find((u) => u.id === 'g6u1');
    assert.equal(u1?.standards, '6.RP.1–3', 'official standards come from the catalog');
    assert.ok(nodes.every((n) => n.id !== 'legacy'));
  });

  it('skills selected but never practiced show as not practiced (zero attempts), never as 0% accuracy', async () => {
    const r = setup({ settings, students: 3 });
    await r.correct('u1');
    const out = await rep(r).getReport(TEACHER, { classroomId: 'c1' });
    const never = flat(out.units).filter((n) => n.level === 'skill' && n.att === 0);
    assert.ok(never.length >= 1, 'selected skills without attempts are listed');
    assert.ok(never.every((n) => n.students === 0 && n.cor === 0 && n.fa === 0));
  });

  it('drill-down lists which students practiced a topic and their results; others count as not practiced', async () => {
    const r = setup({ settings: { curriculum: { skills: ['g6u4.exponents.evaluate'] }, dailyQuestions: [20, 0, 0, 0, 0, 0, 0] }, students: 3 });
    await practice(r);
    const out = await rep(r).getReport(TEACHER, { classroomId: 'c1', drill: 'g6u4.exponents' });
    assert.equal(out.drill!.level, 'topic');
    assert.deepEqual(out.drill!.students.map((s) => s.uid), ['u1', 'u2']);
    assert.equal(out.drill!.notPracticed, 1);
    const u2 = out.drill!.students.find((s) => s.uid === 'u2')!;
    assert.deepEqual([u2.att, u2.cor, u2.fa, u2.fac], [6, 3, 3, 0]);
    await assert.rejects(rep(r).getReport(TEACHER, { classroomId: 'c1', drill: 'g6u9.nothing.here' }), /no data/);
  });

  it('student profile: unit -> topic -> skill for that student only, with first-attempt separate from attempts', async () => {
    const r = setup({ settings: { curriculum: { skills: ['g6u4.exponents.evaluate'] }, dailyQuestions: [20, 0, 0, 0, 0, 0, 0] }, students: 3 });
    await practice(r);
    const out = await rep(r).getReport(TEACHER, { classroomId: 'c1', studentId: 'u2' });
    const mine = out.student!;
    assert.equal(mine.units.length, 1);
    const sk = mine.units[0].children[0].children[0];
    assert.equal(sk.id, 'g6u4.exponents.evaluate');
    assert.deepEqual([sk.att, sk.cor, sk.fa, sk.fac], [6, 3, 3, 0]);
    const other = await rep(r).getReport(TEACHER, { classroomId: 'c1', studentId: 'u3' });
    assert.deepEqual(other.student!.units, [], 'a student who never practiced has no rows (shown as "no data", never 0%)');
  });

  it('classification is stable: switching the curriculum later keeps earlier attempts under their original skill ids', async () => {
    const r = setup({ settings: { curriculum: { skills: ['g6u1.rates.unit-rate'] }, dailyQuestions: [20, 20, 0, 0, 0, 0, 0] }, students: 1 });
    await r.correct('u1');
    const cls = r.store.peek<{ settings: Record<string, unknown> }>('classrooms/c1')!;
    r.store.seed('classrooms/c1', { ...cls, settings: { ...cls.settings, curriculum: { skills: ['g6u6.area.triangle'] } } } as never);
    r.hours(24);
    await r.correct('u1');
    const out = await rep(r).getReport(TEACHER, { classroomId: 'c1' });
    const ids = flat(out.units).filter((n) => n.level === 'skill' && n.att > 0).map((n) => n.id).sort();
    assert.deepEqual(ids, ['g6u1.rates.unit-rate', 'g6u6.area.triangle']);
  });

  it('legacy attempts (pre-curriculum) are reported as earlier practice, not forced into units', async () => {
    const r = setup({ students: 1 });
    await r.correct('u1');
    const out = await rep(r).getReport(TEACHER, { classroomId: 'c1' });
    assert.equal(out.usesCurriculum, false);
    const legacy = out.units.find((u) => u.id === 'legacy')!;
    assert.equal(legacy.source, 'legacy');
    assert.equal(legacy.standards, '', 'no Ohio standard is claimed for legacy skills');
    assert.equal(out.units.reduce((a, u) => a + u.att, 0), out.totals.att);
  });

  it('unit / topic / skill filters and the date filter restrict the report', async () => {
    const r = setup({ settings, students: 2 });
    await r.correct('u1'); await r.correct('u1'); await r.correct('u1');
    r.hours(24 * 3);
    await r.correct('u1');
    const all = await rep(r).getReport(TEACHER, { classroomId: 'c1' });
    const recent = await rep(r).getReport(TEACHER, { classroomId: 'c1', from: today(r), to: today(r) });
    assert.equal(recent.totals.att, 1);
    assert.equal(all.totals.att, 4);
    const unit = all.units.find((u) => u.att > 0)!;
    const only = await rep(r).getReport(TEACHER, { classroomId: 'c1', unit: unit.id });
    assert.equal(only.totals.att, unit.att);
    const oldDay = await rep(r).getReport(TEACHER, { classroomId: 'c1', from: addDays(today(r), -3), to: addDays(today(r), -3) });
    assert.equal(oldDay.totals.att, 3);
    await assert.rejects(rep(r).getReport(TEACHER, { classroomId: 'c1', skill: 'calculus' }), /Unknown skill/);
  });

  it('teacher outline names and "teacher" source appear, with no Ohio standard inferred', async () => {
    const CUSTOM = 'uabcdef1.tabcdef2.sabcdef3';
    const r = setup({ settings: { curriculum: { skills: [CUSTOM] }, dailyQuestions: [20, 0, 0, 0, 0, 0, 0] }, students: 1 });
    const q = new QuestionService({ store: r.store, clock: async () => r.clock.now, newId: () => 'qa1' });
    await q.saveOutline(TEACHER, { units: [{ id: 'uabcdef1', name: 'Fractions Review', topics: [{ id: 'uabcdef1.tabcdef2', name: 'Dividing Mixed Numbers', skills: [{ id: CUSTOM, name: 'Fraction Division' }] }] }] });
    const c = await q.save(TEACHER, { op: 'create', question: { skillId: CUSTOM, difficulty: 'easy', type: 'numeric', prompt: 'What is 1 1/2 ÷ 1/2?', answer: '3', explanation: '', hints: [] } });
    await q.save(TEACHER, { op: 'assign', id: c.question.id, classrooms: ['c1'] });
    await r.correct('u1');
    const out = await rep(r).getReport(TEACHER, { classroomId: 'c1' });
    const u = out.units.find((x) => x.id === 'uabcdef1')!;
    assert.equal(u.name, 'Fractions Review');
    assert.equal(u.source, 'teacher');
    assert.equal(u.standards, '');
    assert.equal(u.children[0].children[0].name, 'Fraction Division');
    assert.equal(u.att, 1);
  });

  it('another teacher cannot read unit/topic/student reports or drill into a class they do not own', async () => {
    const r = setup({ settings });
    r.store.seed('teacherAllowlist/other@school.org', { addedBy: 'console' });
    await r.correct('u1');
    const other = { uid: 't2', email: 'other@school.org', emailVerified: true, provider: 'google.com' } as const;
    await assert.rejects(rep(r).getReport(other, { classroomId: 'c1', drill: 'g6u1' }), /do not have access/);
    await assert.rejects(rep(r).getReport(other, { classroomId: 'c1', studentId: 'u1' }), /do not have access/);
    await assert.rejects(rep(r).exportCsv(other, { classroomId: 'c1', kind: 'skills' }), /do not have access/);
  });

  it('skills CSV carries unit and topic columns and stays escaped', async () => {
    const r = setup({ settings });
    await r.correct('u1');
    const out = await rep(r).exportCsv(TEACHER, { classroomId: 'c1', kind: 'skills' });
    assert.match(out.csv, /Unit,Topic,Skill/);
    assert.ok(out.csv.includes('Ratios, Rates & Percents') === false || out.csv.includes('"Ratios, Rates & Percents"'), 'commas in names are quoted');
  });
});
