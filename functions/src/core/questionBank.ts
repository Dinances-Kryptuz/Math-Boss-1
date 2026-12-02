// Teacher-created questions and curriculum outline. Everything here is trusted and teacher-authorized; clients have NO direct access
// to these documents (firestore.rules: default deny), so a student can never read an answer, and one teacher can never read another's.
//
//   teacherQuestions/{uid}/meta/outline              the teacher's own units/topics/skills (names only)
//   teacherQuestions/{uid}/q/{qid}                   head: latest content + status + classroom assignment
//   teacherQuestions/{uid}/q/{qid}/v/{n}             immutable snapshot of version n (what an issued question is graded against)
//   classrooms/{cid}/serverOnly/pool                 { items: [{id, v, s, d}] } active assigned questions (no content, no answers)
import { effectiveEntitlements } from '../../../src/platform/entitlements';
import { ALL_GENS } from '../../../src/curriculum/gen';
import { makeG, F, type Diff } from '../../../src/curriculum/gen/kit';
import { SKILL_BY_ID, UNIT_BY_ID } from '../../../src/curriculum/catalog';
import { LIMITS, outlineSkill, validateOutline, validateQuestion, type Outline, type QuestionInput } from '../../../src/curriculum/custom';
import { mulberry32 } from '../../../src/game/rng';
import { ServiceError } from './errors';
import { requireTeacher } from './teacherAuth';
import type { Caller } from './service';
import type { ClockSource, Doc, DocStore, Tx } from './store';

export interface StoredQuestion extends QuestionInput {
  id: string;
  v: number;
  status: 'active' | 'archived';
  classrooms: string[];
  createdAt: number;
  updatedAt: number;
}
export interface PoolItem { id: string; v: number; s: string; d: Diff }
export interface Pool { items: PoolItem[]; updatedAt: number }

export const qPath = {
  outline: (uid: string) => `teacherQuestions/${uid}/meta/outline`,
  col: (uid: string) => `teacherQuestions/${uid}/q`,
  head: (uid: string, id: string) => `teacherQuestions/${uid}/q/${id}`,
  version: (uid: string, id: string, v: number) => `teacherQuestions/${uid}/q/${id}/v/${v}`,
  pool: (cid: string) => `classrooms/${cid}/serverOnly/pool`,
};

const ID = /^[A-Za-z0-9_-]{1,64}$/;
const exact = (req: unknown, allowed: string[]): Record<string, unknown> => {
  if (!req || typeof req !== 'object' || Array.isArray(req)) throw new ServiceError('invalid-argument', 'Malformed request.');
  for (const k of Object.keys(req)) if (!allowed.includes(k)) throw new ServiceError('invalid-argument', `Unexpected field "${k}".`);
  return req as Record<string, unknown>;
};
const content = (q: StoredQuestion): Doc => {
  const { skillId, difficulty, type, prompt, answer, choices, explanation, hints, standard } = q;
  return { skillId, difficulty, type, prompt, answer, ...(choices ? { choices } : {}), explanation, hints, ...(standard ? { standard } : {}) } as Doc;
};

export class QuestionService {
  private store: DocStore;
  private clock: ClockSource;
  private newId: () => string;
  constructor(opts: { store: DocStore; clock: ClockSource; newId?: () => string }) {
    this.store = opts.store;
    this.clock = opts.clock;
    this.newId = opts.newId ?? (() => 'q' + Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4));
  }

  private async teacher(tx: Tx, caller: Caller) {
    const now = await this.clock(tx);
    const acct = await requireTeacher(tx, caller, now);
    if (!effectiveEntitlements(acct).customQuestions) throw new ServiceError('permission-denied', 'Custom questions are not included in this plan.');
    return now;
  }

  /** The teacher's own outline and questions (with answers: this is the authoring tool). Bounded to the per-teacher limit. */
  async bank(caller: Caller, req: unknown) {
    exact(req, []);
    return this.store.runTransaction(async (tx) => {
      await this.teacher(tx, caller);
      const [outline, rows] = await Promise.all([tx.get<Doc>(qPath.outline(caller.uid)), tx.list<StoredQuestion>(qPath.col(caller.uid), undefined, LIMITS.questionsPerTeacher + 1)]);
      return { ok: true as const, outline: ((outline as unknown as Outline | undefined) ?? { units: [] }), questions: rows.map(([, q]) => q).sort((a, b) => b.updatedAt - a.updatedAt), limit: LIMITS.questionsPerTeacher };
    });
  }

  async saveOutline(caller: Caller, req: unknown) {
    const r = exact(req, ['units']);
    return this.store.runTransaction(async (tx) => {
      await this.teacher(tx, caller);
      const prev = (await tx.get<Doc>(qPath.outline(caller.uid))) as unknown as Outline | undefined;
      const v = validateOutline(r, prev);
      if (!v.ok) throw new ServiceError('invalid-argument', v.error);
      tx.set(qPath.outline(caller.uid), v.value as unknown as Doc);
      return { ok: true as const, outline: v.value };
    });
  }

  /** create | update | archive | reactivate | duplicate | assign */
  async save(caller: Caller, req: unknown) {
    const r = exact(req, ['op', 'id', 'question', 'baseVersion', 'classrooms']);
    const op = r.op;
    if (!['create', 'update', 'archive', 'reactivate', 'duplicate', 'assign'].includes(op as string)) throw new ServiceError('invalid-argument', 'Unknown operation.');
    if (op !== 'create' && (typeof r.id !== 'string' || !ID.test(r.id))) throw new ServiceError('invalid-argument', 'Invalid question.');
    return this.store.runTransaction(async (tx) => {
      const now = await this.teacher(tx, caller);
      const uid = caller.uid;
      const [outline, all] = await Promise.all([tx.get<Doc>(qPath.outline(uid)), tx.list<StoredQuestion>(qPath.col(uid), undefined, LIMITS.questionsPerTeacher + 1)]);
      const byId = new Map(all.map(([id, q]) => [id, q]));
      const out = outline as unknown as Outline | undefined;
      let head: StoredQuestion;
      let touched: string[] = []; // classrooms whose pool changes

      if (op === 'create' || op === 'duplicate') {
        if (byId.size >= LIMITS.questionsPerTeacher) throw new ServiceError('resource-exhausted', `You can keep up to ${LIMITS.questionsPerTeacher} questions. Archive or reuse some first.`);
        let input: QuestionInput;
        if (op === 'create') {
          const v = validateQuestion(r.question, out);
          if (!v.ok) throw new ServiceError('invalid-argument', v.error);
          input = v.value;
        } else {
          const src = byId.get(r.id as string);
          if (!src) throw new ServiceError('not-found', 'Question not found.');
          input = { ...(content(src) as unknown as QuestionInput), prompt: `${src.prompt} (copy)`.slice(0, LIMITS.prompt) };
        }
        const id = this.newId();
        head = { ...input, id, v: 1, status: 'active', classrooms: [], createdAt: now, updatedAt: now };
        tx.set(qPath.head(uid, id), head as unknown as Doc);
        tx.set(qPath.version(uid, id, 1), content(head));
      } else {
        const cur = byId.get(r.id as string);
        if (!cur) throw new ServiceError('not-found', 'Question not found.'); // other teachers' ids are simply absent from this teacher's list
        head = { ...cur };
        touched = [...cur.classrooms];
        if (op === 'update') {
          const v = validateQuestion(r.question, out);
          if (!v.ok) throw new ServiceError('invalid-argument', v.error);
          if (r.baseVersion !== cur.v) throw new ServiceError('aborted', 'This question was changed somewhere else. Reload it and try again.');
          if (cur.v >= LIMITS.versions) throw new ServiceError('resource-exhausted', `A question can be edited ${LIMITS.versions} times. Duplicate it to keep editing.`);
          // A new immutable version: students already working on version N are graded against N, never the edit.
          head = { ...head, ...v.value, hints: v.value.hints, v: cur.v + 1, updatedAt: now };
          if (!v.value.choices) delete head.choices;
          if (!v.value.standard) delete head.standard;
          tx.set(qPath.version(uid, head.id, head.v), content(head));
        } else if (op === 'archive' || op === 'reactivate') {
          head.status = op === 'archive' ? 'archived' : 'active';
          head.updatedAt = now;
        } else if (op === 'assign') {
          const cids = r.classrooms;
          if (!Array.isArray(cids) || cids.length > LIMITS.classroomsPerQuestion || cids.some((c) => typeof c !== 'string' || !ID.test(c))) throw new ServiceError('invalid-argument', 'Invalid classrooms.');
          const list = [...new Set(cids as string[])];
          const rooms = await tx.getMany<Doc>(list.map((c) => `classrooms/${c}`));
          rooms.forEach((c) => { if (!c || c.ownerUid !== uid) throw new ServiceError('permission-denied', 'You can only assign questions to your own classes.'); });
          head.classrooms = list;
          head.updatedAt = now;
          touched = [...new Set([...touched, ...list])];
        }
        if (op === 'update' || op === 'archive' || op === 'reactivate') touched = [...cur.classrooms];
        tx.set(qPath.head(uid, head.id), head as unknown as Doc);
      }
      byId.set(head.id, head);
      // Rebuild the pool of every affected class from the teacher's active questions (bounded: <= 300 items).
      for (const cid of touched) {
        const items: PoolItem[] = [...byId.values()].filter((q) => q.status === 'active' && q.classrooms.includes(cid)).map((q) => ({ id: q.id, v: q.v, s: q.skillId, d: q.difficulty }));
        tx.set(qPath.pool(cid), { items, updatedAt: now } as unknown as Doc);
      }
      return { ok: true as const, question: head };
    });
  }

  /** Samples for the Curriculum "Preview" (teacher only; answers included because this is the teacher's authoring view). */
  async preview(caller: Caller, req: unknown) {
    const r = exact(req, ['skills', 'difficulty', 'count', 'seed']);
    if (!Array.isArray(r.skills) || r.skills.length > 200 || r.skills.some((s) => typeof s !== 'string' || s.length > 80)) throw new ServiceError('invalid-argument', 'Invalid skills.');
    const count = Math.max(1, Math.min(12, Math.floor(Number(r.count ?? 6))));
    const seed = Number.isInteger(r.seed) ? (r.seed as number) : 1;
    if (r.difficulty !== undefined && !['easy', 'medium', 'hard'].includes(r.difficulty as string)) throw new ServiceError('invalid-argument', 'Invalid difficulty.');
    const skills = r.skills as string[];
    return this.store.runTransaction(async (tx) => {
      await this.teacher(tx, caller);
      const samples: Array<Record<string, unknown>> = [];
      const rng = mulberry32(seed * 2654435761);
      const builtIn = skills.filter((s) => SKILL_BY_ID.has(s));
      const pool = ALL_GENS.filter((g) => builtIn.includes(g.skill));
      const poolSize = pool.length;
      for (let i = 0; i < count && poolSize > 0; i++) {
        const g = pool[Math.floor(rng() * poolSize)];
        const dd = (g.diffs ?? ['easy', 'medium', 'hard']) as Diff[];
        const d = (r.difficulty as Diff | undefined) && dd.includes(r.difficulty as Diff) ? (r.difficulty as Diff) : dd[Math.floor(rng() * dd.length)];
        const q = g.make(makeG(mulberry32(Math.floor(rng() * 2 ** 31))), d);
        const sk = SKILL_BY_ID.get(g.skill)!;
        samples.push({ source: 'built-in', skillId: g.skill, skillName: sk.name, unit: UNIT_BY_ID.get(g.skill.split('.')[0])?.name ?? '', standards: sk.standards, difficulty: d, prompt: q.prompt, choices: q.choices ?? null, answer: typeof q.answer === 'string' ? q.answer : F(q.answer), explanation: q.explanation });
      }
      const custom = skills.filter((s) => !SKILL_BY_ID.has(s));
      if (custom.length) {
        const [outline, rows] = await Promise.all([tx.get<Doc>(qPath.outline(caller.uid)), tx.list<StoredQuestion>(qPath.col(caller.uid), undefined, LIMITS.questionsPerTeacher + 1)]);
        for (const [, q] of rows) {
          if (samples.length >= count + 6) break;
          if (q.status !== 'active' || !custom.includes(q.skillId) || (r.difficulty && q.difficulty !== r.difficulty)) continue;
          samples.push({ source: 'teacher', skillId: q.skillId, skillName: outlineSkill(outline as unknown as Outline | undefined, q.skillId)?.skill.name ?? q.skillId, difficulty: q.difficulty, prompt: q.prompt, choices: q.choices ?? null, answer: q.answer, explanation: q.explanation, standards: q.standard ? [q.standard] : [] });
        }
      }
      return { ok: true as const, samples };
    });
  }
}
