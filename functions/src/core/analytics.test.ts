import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { setup, TEACHER, MON_9AM } from './harness';
import { ReportService } from './reports';
import { bonusForWeek } from './bonusBank';
import { DEV_BANK } from './testBank';
import { allowlistAccount } from './platform';
import { dateKey, addDays, recordAttempt, type ActivityDoc } from '../../../src/analytics/metrics';
import { toCsv, csvCell } from '../../../src/analytics/csv';
import { HOUR } from '../../../src/game/constants';
import type { Caller } from './service';

const TZ = 'America/Chicago';
const act = (r: ReturnType<typeof setup>, date: string, uid: string) => r.store.peek<ActivityDoc>(`classrooms/c1/activity/${date}_${uid}`);
const reports = (r: ReturnType<typeof setup>) => new ReportService({ store: r.store, clock: async () => r.clock.now });
const wrongSubmit = async (r: ReturnType<typeof setup>, uid: string) => {
  const a = await r.answer(uid, false);
  return r.svc.submitDaily(r.as(uid), { classroomId: 'c1', requestId: r.rid(), index: a.index, answer: a.answer });
};
const today = (r: ReturnType<typeof setup>) => dateKey(r.clock.now, TZ);

describe('activity recording (server-authoritative)', () => {
  it('records a correct first-try answer: participation, attempt, first attempt, skill and difficulty', async () => {
    const r = setup();
    const res = await r.correct('u1');
    assert.ok(res.ok && res.correct);
    const d = act(r, today(r), 'u1')!;
    assert.deepEqual([d.att, d.cor, d.fa, d.fac], [1, 1, 1, 1]);
    const slices = Object.values(d.bySD);
    assert.equal(slices.length, 1);
    assert.deepEqual(slices[0], { a: 1, c: 1, fa: 1, fc: 1 });
    assert.ok(!JSON.stringify(d).includes('answer'), 'no answer text or key is stored');
  });

  it('a wrong answer is participation but not a first-attempt success; a later correct answer is not first-attempt correct', async () => {
    const r = setup();
    await wrongSubmit(r, 'u1');
    await wrongSubmit(r, 'u1');
    await r.correct('u1'); // third attempt at the same question
    const d = act(r, today(r), 'u1')!;
    assert.deepEqual([d.att, d.cor, d.fa, d.fac], [3, 1, 1, 0], 'eventually correct must not be counted as first-attempt correct');
    await r.correct('u1'); // next question, first try
    const d2 = act(r, today(r), 'u1')!;
    assert.deepEqual([d2.att, d2.cor, d2.fa, d2.fac], [4, 2, 2, 1]);
  });

  it('rejected submissions (not a number, stale index) change nothing', async () => {
    const r = setup();
    const a = await r.answer('u1', true);
    const bad = await r.svc.submitDaily(r.as('u1'), { classroomId: 'c1', requestId: r.rid(), index: a.index, answer: 'abc' });
    assert.ok(!bad.ok);
    const stale = await r.svc.submitDaily(r.as('u1'), { classroomId: 'c1', requestId: r.rid(), index: a.index + 5, answer: a.answer });
    assert.ok(!stale.ok);
    assert.equal(act(r, today(r), 'u1'), undefined, 'no record exists after only rejected submissions');
    assert.deepEqual(r.store.paths('classrooms/c1/activity/'), []);
  });

  it('a replayed request id (retry) does not double count', async () => {
    const r = setup();
    const a = await r.answer('u1', true);
    const rid = r.rid();
    const one = await r.svc.submitDaily(r.as('u1'), { classroomId: 'c1', requestId: rid, index: a.index, answer: a.answer });
    const two = await r.svc.submitDaily(r.as('u1'), { classroomId: 'c1', requestId: rid, index: a.index, answer: a.answer });
    assert.ok(one.ok && two.ok && (two as { replayed?: boolean }).replayed === true);
    const d = act(r, today(r), 'u1')!;
    assert.deepEqual([d.att, d.cor], [1, 1]);
  });

  it('concurrent submissions from many students and a double-tap by one student never lose or duplicate counts', async () => {
    const r = setup({ students: 6 });
    const answers = await Promise.all(r.uids.map((u) => r.answer(u, true)));
    const rid = r.rid();
    await Promise.all([
      ...r.uids.map((u, i) => r.svc.submitDaily(r.as(u), { classroomId: 'c1', requestId: r.rid(), index: answers[i].index, answer: answers[i].answer })),
      r.svc.submitDaily(r.as('u1'), { classroomId: 'c1', requestId: rid, index: answers[0].index, answer: answers[0].answer }),
      r.svc.submitDaily(r.as('u1'), { classroomId: 'c1', requestId: rid, index: answers[0].index, answer: answers[0].answer }),
    ]);
    for (const [i, u] of r.uids.entries()) {
      const d = act(r, today(r), u)!;
      // u1 sent the same answer with 3 distinct request ids; the 2nd/3rd are for an already-completed index, hence rejected as stale.
      assert.deepEqual([d.att, d.cor], [1, 1], `student ${i + 1}`);
    }
  });

  it('Daily Review completion is credited once, only after the configured quota, on a scheduled day', async () => {
    const r = setup({ settings: { dailyQuestions: [2, 2, 2, 2, 2, 0, 0] } });
    await r.correct('u1');
    assert.ok(!act(r, today(r), 'u1')!.done, 'one of two questions is not completion');
    await r.correct('u1');
    const d = act(r, today(r), 'u1')!;
    assert.equal(d.done, true);
    assert.ok(typeof d.doneAt === 'number');
    const again = await r.svc.getDaily(r.as('u1'), { classroomId: 'c1', requestId: r.rid() });
    assert.ok(again.ok && again.question === null, 'no more questions today, so no further completion events');
  });

  it('weekend (zero scheduled questions) can never be a completion', async () => {
    const r = setup({ settings: { dailyQuestions: [2, 2, 2, 2, 2, 0, 0] } });
    await r.correct('u1');
    await r.correct('u1');
    r.hours(24 * 5); // Saturday 09:00; Mon+Tue+Wed+Thu+Fri backlog unlocked is 10 questions
    for (let i = 0; i < 8; i++) await r.correct('u1');
    const sat = act(r, today(r), 'u1')!;
    assert.equal(sat.done, undefined, 'the backlog is cleared on an unscheduled day: attempts count, completion does not');
    assert.equal(sat.att, 8);
  });

  it('Bonus Questions count as bonus participation, once, outside Daily Review accuracy', async () => {
    const r = setup();
    const q0 = bonusForWeek(DEV_BANK, 1)[0];
    await r.svc.submitBonus(r.as('u1'), { classroomId: 'c1', requestId: r.rid(), index: 0, choice: q0.correct });
    const locked = await r.svc.submitBonus(r.as('u1'), { classroomId: 'c1', requestId: r.rid(), index: 0, choice: q0.correct });
    assert.ok(!locked.ok);
    const d = act(r, today(r), 'u1')!;
    assert.deepEqual([d.bAtt, d.bCor, d.att, d.fa], [1, 1, 0, 0]);
  });

  it('analytics never changes the game outcome: coins and rewards equal those of a run with identical inputs', async () => {
    const r = setup();
    const res = await r.correct('u1');
    assert.ok(res.ok && res.correct && res.coins === 10 && r.player('u1').coins === 10, 'first-attempt reward is unchanged');
    await wrongSubmit(r, 'u2');
    const ok = await r.correct('u2');
    assert.ok(ok.ok && ok.correct && ok.coins === 5 && ok.attempts === 2, 'second-attempt reward is unchanged');
  });

  it('dates follow the classroom timezone: a late-night answer lands on the local date, and DST does not shift days', async () => {
    // 2026-03-08 is the US spring-forward day. 01:30 CST == 07:30 UTC; 23:30 CDT same day == 04:30 UTC next day.
    assert.equal(dateKey(Date.UTC(2026, 2, 8, 7, 30), TZ), '2026-03-08');
    assert.equal(dateKey(Date.UTC(2026, 2, 9, 4, 30), TZ), '2026-03-08');
    assert.equal(dateKey(Date.UTC(2026, 2, 9, 5, 30), TZ), '2026-03-09');
    // fall back 2026-11-01: 12:30 UTC and 05:30 UTC are the same local date
    assert.equal(dateKey(Date.UTC(2026, 10, 1, 5, 30), TZ), '2026-11-01');
    assert.equal(dateKey(Date.UTC(2026, 10, 2, 5, 30), TZ), '2026-11-01'); // the 25-hour day: 23:30 CST
    assert.equal(dateKey(Date.UTC(2026, 10, 2, 6, 30), TZ), '2026-11-02');
    assert.equal(addDays('2026-03-07', 2), '2026-03-09');
    const r = setup({ start: Date.UTC(2026, 0, 6, 5, 30) }); // 23:30 Monday Jan 5 in Chicago, but already Tue in UTC
    await r.correct('u1');
    assert.ok(act(r, '2026-01-05', 'u1'), 'recorded on the classroom-local date, not the UTC date');
    assert.equal(act(r, '2026-01-06', 'u1'), undefined);
  });

  it('historical statistics survive a weekly boss reset', async () => {
    const r = setup();
    await r.correct('u1');
    const before = act(r, today(r), 'u1')!;
    r.hours(24 * 8); // a new campaign week
    await r.correct('u1');
    assert.deepEqual(act(r, before.date, 'u1'), before, "last week's record is untouched");
  });
});

describe('metrics unit', () => {
  it('recordAttempt is pure and never mutates its input', () => {
    const base = recordAttempt(undefined, { uid: 'a', now: MON_9AM, tz: TZ, kind: 'daily', correct: true, first: true, skill: 'addition', difficulty: 'easy' });
    const frozen = JSON.stringify(base);
    recordAttempt(base, { uid: 'a', now: MON_9AM + HOUR, tz: TZ, kind: 'daily', correct: false, first: false, skill: 'addition', difficulty: 'easy' });
    assert.equal(JSON.stringify(base), frozen);
  });
});

describe('teacher reports', () => {
  async function seeded() {
    const r = setup({ students: 4, settings: { dailyQuestions: [2, 2, 2, 2, 2, 0, 0] } });
    await r.correct('u1');
    await r.correct('u1'); // u1 completes
    await wrongSubmit(r, 'u2');
    await r.correct('u2'); // u2: 2 attempts, first-try wrong
    r.hours(24); // Tuesday
    await r.correct('u1');
    return r;
  }

  it('reports participation, completion and both accuracy measures without conflating them', async () => {
    const r = await seeded();
    const rep = await reports(r).getReport(TEACHER, { classroomId: 'c1' });
    assert.equal(rep.enrolled, 4);
    assert.equal(rep.participating, 2);
    assert.equal(rep.completing, 1);
    const u1 = rep.students.find((s) => s.uid === 'u1')!;
    const u2 = rep.students.find((s) => s.uid === 'u2')!;
    assert.deepEqual([u1.att, u1.cor, u1.fa, u1.fac, u1.activeDays, u1.doneDays], [3, 3, 3, 3, 2, 1]);
    assert.deepEqual([u2.att, u2.cor, u2.fa, u2.fac], [2, 1, 1, 0]);
    assert.equal(rep.totals.att, 5);
    assert.equal(rep.totals.cor, 4);
    assert.equal(rep.totals.fac, 3);
    assert.equal(rep.totals.fa, 4);
    const u3 = rep.students.find((s) => s.uid === 'u3')!;
    assert.equal(u3.att, 0);
    assert.equal(u3.lastDate, null, 'a student with no activity has no last participation (and no fabricated 0% accuracy: att is 0)');
  });

  it('skill and difficulty tables sum to the totals; skills with no attempts have zero attempts (UI shows no percentage)', async () => {
    const r = await seeded();
    const rep = await reports(r).getReport(TEACHER, { classroomId: 'c1' });
    assert.equal(rep.skills.reduce((a, s) => a + s.att, 0), rep.totals.att);
    assert.equal(rep.difficulties.reduce((a, s) => a + s.att, 0), rep.totals.att);
    assert.equal(rep.skills.reduce((a, s) => a + s.fac, 0), rep.totals.fac);
    const some = rep.skills.find((s) => s.att > 0)!;
    const filtered = await reports(r).getReport(TEACHER, { classroomId: 'c1', skill: some.key });
    assert.equal(filtered.totals.att, some.att);
    assert.equal(filtered.completing, null, 'completion is not skill-specific, so it is not shown under a skill filter');
  });

  it('student detail, period selection, and never counts future dates', async () => {
    const r = await seeded();
    const rep = await reports(r).getReport(TEACHER, { classroomId: 'c1', studentId: 'u1', to: '2030-01-01' });
    assert.equal(rep.period.to, today(r), 'future end dates are clamped to today');
    assert.equal(rep.student!.row.uid, 'u1');
    assert.equal(rep.student!.days.length, rep.period.days);
    assert.ok(rep.days.every((d) => d.date <= today(r)));
    const one = await reports(r).getReport(TEACHER, { classroomId: 'c1', from: today(r), to: today(r) });
    assert.equal(one.participating, 1, 'only u1 answered today');
    assert.equal(one.activeToday, 1);
  });

  it('empty classroom: honest empty state, no records, no fabricated numbers', async () => {
    const r = setup({ students: 2 });
    const rep = await reports(r).getReport(TEACHER, { classroomId: 'c1' });
    assert.equal(rep.firstRecordedDate, null);
    assert.equal(rep.participating, 0);
    assert.equal(rep.totals.att, 0);
    assert.ok(rep.students.every((s) => s.eligibleDays === 0), 'no completion denominator before any data exists');
  });

  it('missing history: days before the first recorded activity are not turned into zero-accuracy or missed days', async () => {
    const r = await seeded();
    const rep = await reports(r).getReport(TEACHER, { classroomId: 'c1', from: addDays(today(r), -13), to: today(r) });
    assert.equal(rep.firstRecordedDate, addDays(today(r), -1));
    const u3 = rep.students.find((s) => s.uid === 'u3')!;
    assert.ok(u3.eligibleDays <= 2, 'only days since reporting began can be eligible');
  });

  it('removed students are not reported; their records are retained', async () => {
    const r = await seeded();
    await r.svc.removeStudent(r.as(TEACHER.uid), { classroomId: 'c1', studentId: 'u2' }).catch(() => undefined);
    r.store.seed('classrooms/c1/members/u2', { uid: 'u2', displayName: 'Kid u2', status: 'removed' });
    const rep = await reports(r).getReport(TEACHER, { classroomId: 'c1' });
    assert.equal(rep.enrolled, 3);
    assert.ok(!rep.students.some((s) => s.uid === 'u2'));
    assert.ok(act(r, addDays(today(r), -1), 'u2'), 'the underlying record is retained');
    await assert.rejects(reports(r).getReport(TEACHER, { classroomId: 'c1', studentId: 'u2' }), /not enrolled/);
  });

  it('follow-up flag needs enough evidence', async () => {
    const r = setup({ students: 1 });
    for (let i = 0; i < 4; i++) { await wrongSubmit(r, 'u1'); await r.correct('u1'); }
    let rep = await reports(r).getReport(TEACHER, { classroomId: 'c1' });
    assert.equal(rep.students[0].followUp, false, '4 first attempts is below the evidence threshold');
    await wrongSubmit(r, 'u1'); await r.correct('u1');
    rep = await reports(r).getReport(TEACHER, { classroomId: 'c1' });
    assert.equal(rep.students[0].followUp, true);
  });
});

describe('report authorization', () => {
  const google = (uid: string, email: string): Caller => ({ uid, email, emailVerified: true, provider: 'google.com' });

  it('other teachers, students, anonymous users and unverified accounts are refused', async () => {
    const r = setup();
    r.store.seed('teacherAllowlist/other@school.org', { addedBy: 'console' });
    await assert.rejects(reports(r).getReport(google('t2', 'other@school.org'), { classroomId: 'c1' }), /do not have access/);
    await assert.rejects(reports(r).getReport(r.as('u1'), { classroomId: 'c1' }), /verified Google/);
    await assert.rejects(reports(r).getReport({ uid: 'x' } as Caller, { classroomId: 'c1' }), /verified Google/);
    await assert.rejects(reports(r).getReport({ ...TEACHER, emailVerified: false }, { classroomId: 'c1' }), /verified Google/);
    await assert.rejects(reports(r).getReport(google('t2', 'other@school.org'), { classroomId: 'nope' }), /do not have access/, 'a missing classroom looks the same as someone else\'s');
    await assert.rejects(reports(r).exportCsv(google('t2', 'other@school.org'), { classroomId: 'c1', kind: 'students' }), /do not have access/);
  });

  it('a suspended or rejected teacher loses report and export access', async () => {
    const r = setup();
    for (const status of ['suspended', 'rejected'] as const) {
      r.store.seed(`teacherAccounts/${TEACHER.uid}`, { ...allowlistAccount(TEACHER.uid, TEACHER.email!, r.clock.now), status });
      await assert.rejects(reports(r).getReport(TEACHER, { classroomId: 'c1' }), /Teacher access/);
      await assert.rejects(reports(r).exportCsv(TEACHER, { classroomId: 'c1', kind: 'students' }), /Teacher access/);
    }
  });

  it('a platform administrator who is not the owner gets no student records', async () => {
    const r = setup();
    r.store.seed('platformAdmins/admin@school.org', { addedBy: 'console' });
    r.store.seed('teacherAllowlist/admin@school.org', { addedBy: 'console' });
    await assert.rejects(reports(r).getReport(google('adm', 'admin@school.org'), { classroomId: 'c1' }), /do not have access/);
  });

  it('rejects unknown fields and bad filters', async () => {
    const r = setup();
    await assert.rejects(reports(r).getReport(TEACHER, { classroomId: 'c1', bogus: 1 } as never), /Unexpected field/);
    await assert.rejects(reports(r).getReport(TEACHER, { classroomId: 'c1', skill: 'calculus' }), /Unknown skill/);
    await assert.rejects(reports(r).getReport(TEACHER, { classroomId: 'c1', from: '2026-13-45' }), /YYYY-MM-DD/);
  });

  it('the period is bounded', async () => {
    const r = setup();
    const rep = await reports(r).getReport(TEACHER, { classroomId: 'c1', from: '2020-01-01' });
    assert.equal(rep.period.capped, true);
    assert.equal(rep.period.days, 92);
  });
});

describe('CSV export', () => {
  it('escapes commas, quotes and newlines and neutralizes formulas', () => {
    assert.equal(csvCell('a,b'), '"a,b"');
    assert.equal(csvCell('say "hi"'), '"say ""hi"""');
    assert.equal(csvCell('two\nlines'), '"two\nlines"');
    for (const bad of ['=1+1', '+SUM(A1)', '-2', '@cmd', '\t=x', ' =x']) assert.ok(csvCell(bad).startsWith("'") || csvCell(bad).startsWith('"\''), bad);
    assert.equal(csvCell(null), '');
    assert.equal(csvCell(12.5), '12.5');
    assert.equal(toCsv([['a', 1], ['b', null]]), 'a,1\r\nb,\r\n');
  });

  it('exports respect filters, contain no emails, and neutralize hostile student names', async () => {
    const r = setup({ students: 2 });
    r.store.seed('classrooms/c1/members/u1', { uid: 'u1', displayName: '=HYPERLINK("http://evil")', status: 'active', requestedAt: r.clock.now - 1000, email: 'kid@school.org' });
    await r.correct('u1');
    const out = await reports(r).exportCsv(TEACHER, { classroomId: 'c1', kind: 'students' });
    assert.match(out.filename, /^math-boss-students-\d{4}-\d{2}-\d{2}_to_\d{4}-\d{2}-\d{2}\.csv$/);
    assert.ok(!out.csv.includes('@'), 'no email addresses');
    assert.ok(out.csv.includes(`"'=HYPERLINK(""http://evil"")"`), 'formula neutralized and quoted');
    for (const kind of ['participation', 'skills'] as const) {
      const o = await reports(r).exportCsv(TEACHER, { classroomId: 'c1', kind });
      assert.ok(o.csv.startsWith('Classroom:'));
    }
    await assert.rejects(reports(r).exportCsv(TEACHER, { classroomId: 'c1', kind: 'emails' as never }), /Unknown export/);
  });
});
