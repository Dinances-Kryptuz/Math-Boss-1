// Issues, pins and grades curriculum questions. Pure of storage except through the small `Reader` interface.
//
//  * A question is chosen deterministically from the classroom's selected skills (seeded by the secret per-classroom salt, student,
//    week and index), then PINNED on the player's week as a reference (template id + seed, or teacher question id + version). From then
//    on that reference alone decides the question, so changing the curriculum or editing a teacher question never replaces a question
//    a student is already working on.
//  * Built-in questions are regenerated from (template, seed); nothing about the answer is stored in the player document, which the
//    student can read. Teacher questions are graded against an immutable server-only version snapshot.
import { ALL_GENS, GEN_BY_ID } from '../../../src/curriculum/gen';
import { makeG, type Diff, type GQ } from '../../../src/curriculum/gen/kit';
import { CONTENT_VERSION, SKILL_BY_ID } from '../../../src/curriculum/catalog';
import { outlineSkill, type Outline } from '../../../src/curriculum/custom';
import { gradeAnswer, parseRational, type Verdict } from '../../../src/curriculum/rational';
import { pickDifficulty } from '../../../src/game/questions';
import { mulberry32, pick, rngFor } from '../../../src/game/rng';
import type { DifficultyPreset } from '../../../src/game/types';
import type { IssuedRef } from '../../../src/cloud/multiplayerTypes';
import { qPath, type Pool, type StoredQuestion } from './questionBank';
import type { Doc } from './store';

export interface Reader { get<T = Doc>(path: string): Promise<T | undefined> }

export interface IssuedQuestion {
  skill: string;
  skillLabel: string;
  difficulty: Diff;
  type: 'numeric' | 'choice';
  prompt: string;
  choices?: Array<string | number>;
  grade(raw: string): Verdict;
  hint(wrongCount: number): string;
  explanation: string;
  ref: IssuedRef;
}

const RECENT = 4;
const DIFFS: Diff[] = ['easy', 'medium', 'hard'];
const FALLBACK_HINT = 'Read the question again slowly, then try a different way to work it out.';

export const isCurriculumOn = (s: { curriculum?: { skills: string[] } }): boolean => !!s.curriculum && s.curriculum.skills.length > 0;

function builtIn(ref: IssuedRef): IssuedQuestion | null {
  const gdef = GEN_BY_ID.get(ref.tpl);
  if (!gdef) return null;
  const q: GQ = gdef.make(makeG(mulberry32(ref.seed)), ref.d);
  // Hint 3 is a worked example of the SAME kind of problem with different numbers; it never reveals this question's answer.
  let ex: GQ = q;
  for (let i = 1; i <= 6 && ex.prompt === q.prompt; i++) ex = gdef.make(makeG(mulberry32((ref.seed + i * 40503) >>> 0)), ref.d);
  const hint3 = ex.prompt === q.prompt ? q.hint2 : `Here is a similar problem with different numbers: ${ex.prompt} ${ex.explanation} Now try your problem again!`;
  const hints = [q.hint1, q.hint2, hint3];
  const sk = SKILL_BY_ID.get(gdef.skill);
  const choices = q.choices;
  return {
    skill: gdef.skill,
    skillLabel: sk?.name ?? gdef.skill,
    difficulty: ref.d,
    type: choices ? 'choice' : 'numeric',
    prompt: q.prompt,
    choices,
    grade: (raw) => (q.type === 'choice' ? gradeAnswer({ kind: 'choice', correct: q.answer as string }, choices, raw) : gradeAnswer({ kind: 'rational', value: q.answer as never }, choices, raw)),
    hint: (w) => hints[Math.min(Math.max(w, 1), 3) - 1],
    explanation: q.explanation,
    ref,
  };
}

function custom(ref: IssuedRef, snap: StoredQuestion, outline: Outline | undefined): IssuedQuestion {
  const hints = snap.hints ?? [];
  const sk = SKILL_BY_ID.get(snap.skillId)?.name ?? outlineSkill(outline, snap.skillId)?.skill.name ?? 'Teacher question';
  return {
    skill: snap.skillId,
    skillLabel: sk,
    difficulty: snap.difficulty,
    type: snap.type === 'choice' ? 'choice' : 'numeric',
    prompt: snap.prompt,
    choices: snap.type === 'choice' ? snap.choices : undefined,
    grade: (raw) => {
      if (snap.type === 'choice') return gradeAnswer({ kind: 'choice', correct: snap.answer }, snap.choices, raw);
      const v = parseRational(snap.answer);
      return v ? gradeAnswer({ kind: 'rational', value: v }, undefined, raw) : 'invalid';
    },
    hint: (w) => hints[Math.min(Math.max(w, 1), 3) - 1] ?? hints[hints.length - 1] ?? FALLBACK_HINT,
    explanation: snap.explanation ?? '',
    ref,
  };
}

/** Resolves a pinned reference. Null only when it cannot be resolved (deleted data); the caller then issues a fresh question. */
export async function resolve(ref: IssuedRef, ownerUid: string, store: Reader): Promise<IssuedQuestion | null> {
  if (ref.kind === 'b') return builtIn(ref);
  const snap = await store.get<StoredQuestion>(qPath.version(ownerUid, ref.tpl, ref.v));
  if (!snap) return null;
  const outline = await store.get<Outline>(qPath.outline(ownerUid));
  return custom(ref, { ...(snap as StoredQuestion), id: ref.tpl, v: ref.v }, outline);
}

/** Chooses (does not persist) the next question for this student from the classroom's selected skills. */
export async function choose(opts: {
  salt: string; uid: string; weekIndex: number; index: number; preset: DifficultyPreset; skills: string[]; classroomId: string; ownerUid: string; recent: string[]; store: Reader;
}): Promise<IssuedRef | null> {
  const rng = rngFor('curr', `${opts.salt}:${opts.uid}`, opts.weekIndex, opts.index);
  const wanted = pickDifficulty(rng, opts.preset) as Diff;
  const sel = [...new Set(opts.skills)];
  const needPool = sel.some((s) => !SKILL_BY_ID.has(s));
  const poolDoc = needPool ? await opts.store.get<Pool>(qPath.pool(opts.classroomId)) : undefined;
  const pool = (poolDoc?.items ?? []).filter((i) => sel.includes(i.s));

  type Cand = { skill: string; id: string; kind: 'b' | 'c'; v: number; d: Diff };
  const cands = (d: Diff): Cand[] => [
    ...ALL_GENS.filter((g) => sel.includes(g.skill) && (g.diffs ?? DIFFS).includes(d)).map((g) => ({ skill: g.skill, id: g.id, kind: 'b' as const, v: CONTENT_VERSION, d })),
    ...pool.filter((i) => i.d === d).map((i) => ({ skill: i.s, id: i.id, kind: 'c' as const, v: i.v, d })),
  ];
  // Prefer the wanted difficulty, then the nearest others, so a thin skill never leaves the student without a question.
  const order = [wanted, ...DIFFS.filter((x) => x !== wanted).sort((a, b) => Math.abs(DIFFS.indexOf(a) - DIFFS.indexOf(wanted)) - Math.abs(DIFFS.indexOf(b) - DIFFS.indexOf(wanted)))];
  for (const d of order) {
    let list = cands(d);
    if (!list.length) continue;
    const fresh = list.filter((c) => !opts.recent.includes(c.id));
    if (fresh.length) list = fresh;
    // Equal chance per selected SKILL (not per template), so a skill with many templates does not crowd out the others.
    const skills = [...new Set(list.map((c) => c.skill))];
    const skill = pick(rng, skills);
    const c = pick(rng, list.filter((x) => x.skill === skill));
    return { index: opts.index, kind: c.kind, tpl: c.id, seed: Math.floor(rng() * 2 ** 31), d: c.d, v: c.v, recent: [...opts.recent, c.id].slice(-RECENT) };
  }
  return null;
}
