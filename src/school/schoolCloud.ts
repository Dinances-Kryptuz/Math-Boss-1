// The browser-side client. It sends intents (an answer, an upgrade key, a donation amount) and never results; every number it
// gets back is the server's. It does not send an identity either: the server works out who is calling.
import { CloudError, fromServer } from '../cloud/errors';
import type { GameApi } from '../cloud/multiplayerTypes';
import type { AddResult, Classroom, SchoolCloud, WhoAmI } from '../cloud/types';
import type { Transport } from './transport';

export const CLASSROOM_ID = 'main';

export const newRequestId = (): string =>
  (globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}-${Math.random().toString(36).slice(2)}`).replace(/[^A-Za-z0-9_-]/g, '-').slice(0, 64);

export function createSchoolCloud(t: Transport): SchoolCloud {
  /** Game calls return the server's reply as is, including business refusals ({ ok: false, reason }), so the UI can show them. */
  const game = <T,>(classroomId: string, name: string, args: object) => t.call(name, { classroomId, ...args }) as Promise<T>;
  /** Teacher calls throw on any refusal. */
  const strict = async (name: string, args: object): Promise<Record<string, unknown>> => {
    const r = await t.call(name, args);
    if (r.ok !== true) throw fromServer(String(r.code ?? ''), String(r.reason ?? ''));
    return r;
  };

  const api: GameApi = {
    sync: (c) => game(c, 'sync', {}),
    getDaily: (c) => game(c, 'getDaily', { requestId: newRequestId() }),
    submitDaily: (c, index, answer) => game(c, 'submitDaily', { requestId: newRequestId(), index, answer }),
    getBonus: (c) => game(c, 'getBonus', { requestId: newRequestId() }),
    submitBonus: (c, index, choice) => game(c, 'submitBonus', { requestId: newRequestId(), index, choice }),
    purchaseUpgrade: (c, key, expectedLevel, claimedRemaining) =>
      game(c, 'upgrade', { requestId: newRequestId(), key, expectedLevel, ...(claimedRemaining === undefined ? {} : { claimedRemaining }) }),
    donate: (c, project, amount) => game(c, 'donate', { requestId: newRequestId(), project, amount }),
  };
  const classroomOf = (r: Record<string, unknown>): Classroom => {
    if (!r.classroom) throw new CloudError('unknown', 'The server did not return the class.');
    return r.classroom as Classroom;
  };

  return {
    async whoAmI(classroomId?: string): Promise<WhoAmI> {
      const r = await strict('whoAmI', classroomId ? { classroomId } : {});
      return {
        role: r.role as WhoAmI['role'],
        email: String(r.email ?? ''),
        classroom: (r.classroom as Classroom | null) ?? null,
        classes: (r.classes as Classroom[] | undefined) ?? [],
        testing: r.testing === true,
      };
    },
    claimTeacher: async (code) => void (await strict('claimTeacher', { code })),
    joinClass: async (code, nickname) => {
      const r = await strict('joinClass', { code, ...(nickname ? { nickname } : {}) });
      return { classroomId: String(r.classroomId ?? ''), className: String(r.className ?? ''), joined: r.joined === true };
    },
    game: api,
    teacher: {
      listRoster: async (c) => (await strict('roster', { classroomId: c })).students as never,
      addStudents: async (c, students) => (await strict('addStudents', { classroomId: c, students })).results as { email: string; result: AddResult }[],
      importBonus: async (text, mode, commit) => (await strict('importBonus', { text, mode, commit })).result as never,
      setStudentStatus: async (c, email, status) => void (await strict('setStudentStatus', { classroomId: c, email, status })),
      newClassCode: async (c) => classroomOf(await strict('newClassCode', { classroomId: c })),
      updateClassroom: async (c, patch) => classroomOf(await strict('updateClassroom', { classroomId: c, ...patch })),
      createClass: async (name, gradeLevel, copySettingsFrom) =>
        classroomOf(await strict('createClass', { name, ...(gradeLevel ? { gradeLevel } : {}), ...(copySettingsFrom ? { copySettingsFrom } : {}) })),
      report: async (c) => {
        const r = await strict('report', { classroomId: c });
        return { report: r.report as never, enabledTopics: (r.enabledTopics as string[]) ?? [] };
      },
      bonusList: async (c) => {
        const r = await strict('bonusList', { classroomId: c });
        return { available: r.available === true, questions: (r.questions as never) ?? [] };
      },
    },
  };
}
