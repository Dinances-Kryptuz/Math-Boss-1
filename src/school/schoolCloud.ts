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
  const game = <T,>(name: string, args: object) => t.call(name, { classroomId: CLASSROOM_ID, ...args }) as Promise<T>;
  /** Teacher calls throw on any refusal. */
  const strict = async (name: string, args: object): Promise<Record<string, unknown>> => {
    const r = await t.call(name, args);
    if (r.ok !== true) throw fromServer(String(r.code ?? ''), String(r.reason ?? ''));
    return r;
  };

  const api: GameApi = {
    sync: () => game('sync', {}),
    getDaily: () => game('getDaily', { requestId: newRequestId() }),
    submitDaily: (_c, index, answer) => game('submitDaily', { requestId: newRequestId(), index, answer }),
    getBonus: () => game('getBonus', { requestId: newRequestId() }),
    submitBonus: (_c, index, choice) => game('submitBonus', { requestId: newRequestId(), index, choice }),
    purchaseUpgrade: (_c, key, expectedLevel, claimedRemaining) =>
      game('upgrade', { requestId: newRequestId(), key, expectedLevel, ...(claimedRemaining === undefined ? {} : { claimedRemaining }) }),
    donate: (_c, project, amount) => game('donate', { requestId: newRequestId(), project, amount }),
  };

  return {
    async whoAmI(): Promise<WhoAmI> {
      const r = await strict('whoAmI', {});
      return { role: r.role as WhoAmI['role'], email: String(r.email ?? ''), classroom: (r.classroom as Classroom | null) ?? null, testing: r.testing === true };
    },
    claimTeacher: async (code) => void (await strict('claimTeacher', { code })),
    joinClass: async (code, nickname) => void (await strict('joinClass', { code, ...(nickname ? { nickname } : {}) })),
    game: api,
    teacher: {
      listRoster: async () => (await strict('roster', {})).students as never,
      addStudents: async (students) => (await strict('addStudents', { students })).results as { email: string; result: AddResult }[],
      importBonus: async (text, mode, commit) => (await strict('importBonus', { text, mode, commit })).result as never,
      setStudentStatus: async (email, status) => void (await strict('setStudentStatus', { email, status })),
      newClassCode: async () => {
        const r = await strict('newClassCode', {});
        if (!r.classroom) throw new CloudError('unknown', 'The server did not return the class.');
        return r.classroom as Classroom;
      },
      updateClassroom: async (patch) => {
        const r = await strict('updateClassroom', patch);
        if (!r.classroom) throw new CloudError('unknown', 'The server did not return the class.');
        return r.classroom as Classroom;
      },
    },
  };
}
