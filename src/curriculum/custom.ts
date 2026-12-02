// Teacher-created curriculum structure and questions: shared validation (pure; used by the trusted functions and the editor UI).
// Custom ids are teacher-scoped and can never collide with built-in Ohio ids (those start with "g6"). A custom question claims an
// official Ohio standard ONLY if the teacher explicitly picks one; placement alone never implies alignment.
import { formatRat, parseRational } from './rational';
import { SKILL_BY_ID, isOfficialStandard } from './catalog';

export type Diff = 'easy' | 'medium' | 'hard';
export interface CustomSkill { id: string; name: string; retired?: boolean }
export interface CustomTopic { id: string; name: string; retired?: boolean; skills: CustomSkill[] }
export interface CustomUnit { id: string; name: string; retired?: boolean; topics: CustomTopic[] }
export interface Outline { units: CustomUnit[] }

export const LIMITS = { units: 20, topicsPerUnit: 20, skillsPerTopic: 20, totalSkills: 150, name: 60, questionsPerTeacher: 300, classroomsPerQuestion: 20, versions: 40, prompt: 400, choice: 60, explanation: 500, hint: 300 };

const SEG = /^[a-z][a-z0-9]{5,11}$/;
export const isCustomSkillId = (id: string): boolean => {
  const p = id.split('.');
  return p.length === 3 && p.every((s) => SEG.test(s)) && !id.startsWith('g6');
};

const clean = (s: unknown, max: number): string | null => (typeof s === 'string' && s.trim().length >= 1 && s.trim().length <= max ? s.trim().replace(/\s+/g, ' ') : null);

export function validateOutline(raw: unknown, previous?: Outline): { ok: true; value: Outline } | { ok: false; error: string } {
  const bad = (error: string) => ({ ok: false as const, error });
  const r = raw as { units?: unknown } | null;
  if (!r || !Array.isArray(r.units)) return bad('Malformed outline.');
  if (r.units.length > LIMITS.units) return bad(`At most ${LIMITS.units} units.`);
  const seen = new Set<string>();
  let skills = 0;
  const units: CustomUnit[] = [];
  for (const u of r.units as Array<Record<string, unknown>>) {
    const uid = u?.id;
    const uname = clean(u?.name, LIMITS.name);
    if (typeof uid !== 'string' || !SEG.test(uid) || uid.startsWith('g6') || !uname || !Array.isArray(u.topics)) return bad('Each unit needs a valid id and a name.');
    if (seen.has(uid)) return bad('Duplicate unit id.');
    seen.add(uid);
    if (u.topics.length > LIMITS.topicsPerUnit) return bad(`At most ${LIMITS.topicsPerUnit} topics per unit.`);
    const topics: CustomTopic[] = [];
    for (const t of u.topics as Array<Record<string, unknown>>) {
      const tid = t?.id;
      const tname = clean(t?.name, LIMITS.name);
      if (typeof tid !== 'string' || !tname || !Array.isArray(t.skills) || tid.split('.').length !== 2 || !tid.startsWith(uid + '.') || !SEG.test(tid.split('.')[1])) return bad('Each topic needs a valid id and a name.');
      if (seen.has(tid)) return bad('Duplicate topic id.');
      seen.add(tid);
      if (t.skills.length > LIMITS.skillsPerTopic) return bad(`At most ${LIMITS.skillsPerTopic} skills per topic.`);
      const sks: CustomSkill[] = [];
      for (const s of t.skills as Array<Record<string, unknown>>) {
        const sid = s?.id;
        const sname = clean(s?.name, LIMITS.name);
        if (typeof sid !== 'string' || !sname || !isCustomSkillId(sid) || !sid.startsWith(tid + '.')) return bad('Each skill needs a valid id and a name.');
        if (seen.has(sid)) return bad('Duplicate skill id.');
        seen.add(sid);
        skills += 1;
        sks.push({ id: sid, name: sname, ...(s.retired === true ? { retired: true } : {}) });
      }
      topics.push({ id: tid, name: tname, ...(t.retired === true ? { retired: true } : {}), skills: sks });
    }
    units.push({ id: uid, name: uname, ...(u.retired === true ? { retired: true } : {}), topics });
  }
  if (skills > LIMITS.totalSkills) return bad(`At most ${LIMITS.totalSkills} custom skills.`);
  // Ids that already exist are never deleted (reports and issued questions refer to them): retire them instead.
  if (previous) {
    const now = new Set<string>(); for (const u of units) { now.add(u.id); for (const t of u.topics) { now.add(t.id); for (const s of t.skills) now.add(s.id); } }
    for (const u of previous.units) { if (!now.has(u.id)) return bad('A unit that already has an id cannot be removed; retire it instead.'); for (const t of u.topics) { if (!now.has(t.id)) return bad('A topic cannot be removed; retire it instead.'); for (const s of t.skills) if (!now.has(s.id)) return bad('A skill cannot be removed; retire it instead.'); } }
  }
  return { ok: true, value: { units } };
}

export function outlineSkill(o: Outline | undefined, id: string): { unit: CustomUnit; topic: CustomTopic; skill: CustomSkill } | null {
  for (const u of o?.units ?? []) for (const t of u.topics) for (const s of t.skills) if (s.id === id) return { unit: u, topic: t, skill: s };
  return null;
}

export interface QuestionInput {
  skillId: string;
  difficulty: Diff;
  type: 'numeric' | 'choice';
  prompt: string;
  answer: string;
  choices?: string[];
  explanation: string;
  hints: string[];
  standard?: string;
}

export function validateQuestion(raw: unknown, outline?: Outline): { ok: true; value: QuestionInput } | { ok: false; error: string } {
  const bad = (error: string) => ({ ok: false as const, error });
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return bad('Malformed question.');
  const q = raw as Record<string, unknown>;
  const allowed = ['skillId', 'difficulty', 'type', 'prompt', 'answer', 'choices', 'explanation', 'hints', 'standard'];
  for (const k of Object.keys(q)) if (!allowed.includes(k)) return bad(`Unexpected field "${k}".`);
  if (typeof q.skillId !== 'string') return bad('Choose a skill.');
  const sk = q.skillId;
  const okSkill = SKILL_BY_ID.has(sk) || (isCustomSkillId(sk) && !!outlineSkill(outline, sk) && !outlineSkill(outline, sk)!.skill.retired);
  if (!okSkill) return bad('Choose a skill from the curriculum or your own outline.');
  if (q.difficulty !== 'easy' && q.difficulty !== 'medium' && q.difficulty !== 'hard') return bad('Choose a difficulty.');
  const prompt = clean(q.prompt, LIMITS.prompt);
  if (!prompt) return bad(`Write the question (up to ${LIMITS.prompt} characters).`);
  if (q.type !== 'numeric' && q.type !== 'choice') return bad('Choose a question type.');
  const explanation = typeof q.explanation === 'string' ? q.explanation.trim() : '';
  if (explanation.length > LIMITS.explanation) return bad(`Explanation is limited to ${LIMITS.explanation} characters.`);
  const hintsIn = Array.isArray(q.hints) ? q.hints : [];
  if (hintsIn.length > 3 || hintsIn.some((h) => typeof h !== 'string' || h.length > LIMITS.hint)) return bad(`Up to 3 hints of ${LIMITS.hint} characters.`);
  const hints = (hintsIn as string[]).map((h) => h.trim()).filter(Boolean);
  let standard: string | undefined;
  if (q.standard !== undefined && q.standard !== '') {
    if (typeof q.standard !== 'string' || !isOfficialStandard(q.standard)) return bad('That is not an Ohio Grade 6 standard code.');
    standard = q.standard;
  }
  if (typeof q.answer !== 'string') return bad('Enter the correct answer.');
  let answer: string;
  let choices: string[] | undefined;
  if (q.type === 'numeric') {
    const v = parseRational(q.answer);
    if (!v) return bad('The answer must be a number: integer, decimal, fraction (3/4) or mixed number (1 1/2).');
    answer = formatRat(v);
    if (q.choices !== undefined && !(Array.isArray(q.choices) && q.choices.length === 0)) return bad('Numeric questions have no answer choices.');
  } else {
    if (!Array.isArray(q.choices) || q.choices.length < 2 || q.choices.length > 5) return bad('Give 2 to 5 answer choices.');
    choices = [];
    for (const c of q.choices) {
      const t = clean(c, LIMITS.choice);
      if (!t) return bad(`Each choice needs text (up to ${LIMITS.choice} characters).`);
      choices.push(t);
    }
    if (new Set(choices.map((c) => c.toLowerCase())).size !== choices.length) return bad('Answer choices must all be different.');
    const a = clean(q.answer, LIMITS.choice);
    if (!a || !choices.includes(a)) return bad('The correct answer must be one of the choices.');
    answer = a;
  }
  return { ok: true, value: { skillId: sk, difficulty: q.difficulty, type: q.type, prompt, answer, ...(choices ? { choices } : {}), explanation, hints, ...(standard ? { standard } : {}) } };
}
