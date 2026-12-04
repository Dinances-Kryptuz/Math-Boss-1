import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { createPreviewServer, FAKE_STUDENTS, OUTSIDER_EMAIL, TEACHER_EMAIL } from './previewServer';

describe('home preview server (fake students, mock identity)', () => {
  it('runs the real router: teacher, students, strangers and missing identity behave as in production', async () => {
    const s = await createPreviewServer();
    const who = async (email: string) => {
      s.setIdentity(email);
      return s.transport.call('whoAmI', {});
    };
    assert.equal((await who(TEACHER_EMAIL)).role, 'teacher');
    assert.equal((await who(FAKE_STUDENTS[0].email)).role, 'student');
    assert.equal((await who(OUTSIDER_EMAIL)).code, 'permission-denied');
    assert.equal((await who('')).code, 'unauthenticated');
    assert.equal((await who('student1@school.test.evil.com')).code, 'permission-denied');
  });

  it('fake classmates answer through the real service and the shared battle reflects it', async () => {
    const s = await createPreviewServer();
    const n = await s.classmatesAnswer(4);
    assert.ok(n >= 40, `answered ${n}`);
    s.setIdentity(TEACHER_EMAIL);
    const r = await s.transport.call('sync', { classroomId: 'main' });
    assert.ok(r.ok);
    assert.equal((r.campaign as { activatedCount: number }).activatedCount, 4);
  });

  it('moving the clock moves the week, and reset starts over', async () => {
    const s = await createPreviewServer();
    s.setIdentity(TEACHER_EMAIL);
    const first = (await s.transport.call('sync', { classroomId: 'main' })).campaign as { weekIndex: number };
    s.advance(14 * 24 * 3_600_000);
    const later = (await s.transport.call('sync', { classroomId: 'main' })).campaign as { weekIndex: number };
    assert.ok(later.weekIndex > first.weekIndex);
    await s.reset();
    s.useRealTime();
    const again = (await s.transport.call('sync', { classroomId: 'main' })).campaign as { weekIndex: number };
    assert.equal(again.weekIndex, first.weekIndex);
  });
});
