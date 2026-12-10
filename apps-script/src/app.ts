// The server's single entry point. The browser calls `handleCall(deps, name, json)` and gets JSON back; nothing else is reachable.
//
// Security rules this file enforces before any game or teacher logic runs:
//   1. Identity comes only from deps.identity (the Google account Apps Script resolved). Request bodies are parsed for intents
//      only: a field such as "email", "role" or "uid" is rejected by the strict key checks, never read.
//   2. No verified email, or an email outside the school domain(s), is refused (fail closed).
//   3. The web app must run as the spreadsheet owner. A deployment that runs as the visiting user cannot read the private sheets, and
//      an owner mismatch means someone copied the code into another account: both are refused.
//   4. Role comes from the protected Teachers and Roster sheets, read on the server for every call.
import type { BonusImporter } from './sheets/bonusSheet';
import { CODE_LENGTH, makeClassCode, normalizeCode, safeEqual } from './core/classCode';
import { PROJECT_KEYS, UPGRADE_KEYS } from '../../src/game/constants';
import { isValidTimeZone } from '../../src/game/zoned';
import { GRADE_LEVELS, NAME_MAX, validateDisplayName, validateSettings } from '../../src/cloud/validation';
import type { Fail } from '../../src/cloud/multiplayerTypes';
import { ServiceError } from './core/errors';
import { DOC_PATHS, GameService, LIMITS, UID, normalizeSettings, type Caller } from './core/service';
import type { Doc, DocStore } from './core/store';

export const CLASSROOM = 'main';
export const API_VERSION = 1;

export interface IdentitySource {
  /** The signed-in visitor, or '' when Google withholds it. */
  activeEmail(): string;
  /** The account the script runs as (the spreadsheet owner when deployed "Execute as: Me"). */
  effectiveEmail(): string;
}

export interface AppDeps {
  store: DocStore;
  service: GameService;
  identity: IdentitySource;
  now: () => number;
  /** Best-effort audit trail for teacher actions. */
  audit?: (who: string, action: string, detail: string) => void;
  log?: (msg: string) => void;
  /** Teacher question import (writes the private BonusBank sheet). Absent = import unavailable. */
  bonusImport?: BonusImporter;
  /** A fresh random class code (the server's own randomness). */
  newCode?: () => string;
}

type Json = Record<string, unknown>;
const EMAIL = /^[a-z0-9._%+'-]{1,64}@[a-z0-9.-]{1,190}\.[a-z]{2,}$/;
const GAME_CALLS = new Set(['sync', 'getDaily', 'submitDaily', 'getBonus', 'submitBonus', 'upgrade', 'donate']);
const OPEN_TESTING_CALLS = new Set(['claimTeacher']);
const TEACHER_CALLS = new Set(['roster', 'addStudents', 'setStudentStatus', 'updateClassroom', 'importBonus', 'newClassCode']);

const fail = (code: string, reason: string): Fail => ({ ok: false, code, reason });

export interface ClassroomInfo {
  id: string;
  name: string;
  gradeLevel: string;
  timezone: string;
  status: string;
  settings: ReturnType<typeof normalizeSettings>;
  /** TEST MODE flag, so the page can show a warning banner. */
  openTesting: boolean;
  /** Only sent to teachers. */
  classCode?: string;
}

const classroomInfo = (d: Doc, forTeacher = false): ClassroomInfo => ({
  id: CLASSROOM,
  name: String(d.name ?? 'Math Boss class'),
  gradeLevel: String(d.gradeLevel ?? 'Mixed'),
  timezone: String(d.timezone ?? 'UTC'),
  status: d.status === 'archived' ? 'archived' : 'active',
  settings: normalizeSettings(d.settings),
  openTesting: d.openTesting === true,
  ...(forTeacher ? { classCode: String(d.classCode ?? '') } : {}),
});

function exact(args: unknown, allowed: string[]): Json {
  if (!args || typeof args !== 'object' || Array.isArray(args)) throw new ServiceError('invalid-argument', 'Malformed request.');
  for (const k of Object.keys(args)) if (!allowed.includes(k)) throw new ServiceError('invalid-argument', `Unexpected field "${k}".`);
  return args as Json;
}

export async function handleCall(deps: AppDeps, name: string, rawArgs: string, guestId = ''): Promise<Json> {
  try {
    let args: unknown = {};
    if (typeof rawArgs === 'string' && rawArgs.length > 0) {
      if (rawArgs.length > 60_000) throw new ServiceError('invalid-argument', 'Request too large.');
      args = JSON.parse(rawArgs);
    }
    return (await dispatch(deps, String(name), args, guestId)) as Json;
  } catch (e) {
    if (e instanceof ServiceError) return fail(e.code, e.message);
    if (e instanceof SyntaxError) return fail('invalid-argument', 'Malformed request.');
    deps.log?.(`internal error: ${e instanceof Error ? e.message : String(e)}`);
    return fail('internal', 'Something went wrong. Please try again.');
  }
}

const GUEST_ID = /^[a-f0-9]{24,48}$/;

async function dispatch(deps: AppDeps, name: string, args: unknown, guestId: string): Promise<Json> {
  // The visitor's identity is read first and synchronously (one value per request).
  let email = String(deps.identity.activeEmail() ?? '').trim().toLowerCase();

  // 1. Is there a class? (Testing mode changes how visitors are identified, so it is read before identity is judged.)
  const classroom = await deps.store.runTransaction((tx) => tx.get<Doc>(DOC_PATHS.classroom(CLASSROOM)));
  const testing = !!classroom && classroom.openTesting === true;

  // 2. Who is calling? Normally only the server-resolved Google account counts. In TESTING MODE only, identity is a random token kept
  //    in the browser instead, so one person can try several students and a teacher with no Google accounts at all.
  let guest = false;
  if (testing && GUEST_ID.test(guestId)) {
    email = `guest-${guestId}@guest.mathboss.invalid`;
    guest = true;
  }
  if (!email || !EMAIL.test(email)) {
    throw new ServiceError('unauthenticated', 'Sign in with your school Google account to use Math Boss. If you are signed in, ask your teacher to check the school-domain sharing setting.');
  }
  const caller: Caller = { uid: email, email };
  if (!classroom) throw new ServiceError('failed-precondition', 'Math Boss has not been set up yet. The teacher must run Setup from the spreadsheet menu.');
  const effective = String(deps.identity.effectiveEmail() ?? '').trim().toLowerCase();
  if (!effective || effective !== String(classroom.ownerUid ?? '')) {
    throw new ServiceError('failed-precondition', 'This web app is not deployed correctly. It must be deployed by the spreadsheet owner with "Execute as: Me".');
  }
  const domains = Array.isArray(classroom.allowedDomains) ? (classroom.allowedDomains as string[]) : [];
  const domain = email.slice(email.lastIndexOf('@') + 1);
  if (!testing && (domains.length === 0 || !domains.includes(domain))) {
    throw new ServiceError('permission-denied', 'Use your school Google account (this account is not in the school domain).');
  }

  // 3. What is this person allowed to be? Read from the protected sheets, never from the request. Students are confirmed by the
  //    game service itself (it reads their roster row inside every call), so only teachers are looked up here.
  const teacher = await deps.store.runTransaction(async (tx) => {
    const t = await tx.get<Doc>(DOC_PATHS.teacher(email));
    return !!t && t.status === 'active';
  });

  if (name === 'whoAmI') {
    exact(args, []);
    const member = teacher
      ? false
      : await deps.store.runTransaction(async (tx) => {
          const m = await tx.get<Doc>(DOC_PATHS.member(CLASSROOM, email));
          return !!m && m.status === 'active';
        });
    const role: 'teacher' | 'student' | 'none' = teacher ? 'teacher' : member ? 'student' : 'none';
    return { ok: true, version: API_VERSION, role, testing, email: role === 'none' ? '' : email, classroom: role === 'none' ? null : classroomInfo(classroom, role === 'teacher') };
  }
  if (classroom.status !== 'active') throw new ServiceError('failed-precondition', 'This class is archived.');

  if (OPEN_TESTING_CALLS.has(name)) {
    // TEST MODE only: a visitor Google does not identify can prove they are the teacher with the code in the Settings sheet.
    if (!testing) throw new ServiceError('permission-denied', 'That is only available in open testing mode.');
    return claimTeacher(deps, caller, String(classroom.teacherCode ?? ''), exact(args, ['code']));
  }

  if (name === 'joinClass') {
    if (teacher) throw new ServiceError('failed-precondition', 'You are already the teacher of this class.');
    return joinClass(deps, caller, String(classroom.classCode ?? ''), guest, exact(args, ['code', 'nickname']));
  }

  if (GAME_CALLS.has(name)) {
    // The game service re-checks membership itself (students) or the Teachers sheet (teacher `sync` only).
    const a = args as Json;
    if (a && typeof a === 'object' && a.classroomId !== CLASSROOM) throw new ServiceError('not-found', 'Classroom not found.');
    const svc = deps.service;
    switch (name) {
      case 'sync': return (await svc.sync(caller, a as never)) as Json;
      case 'getDaily': return (await svc.getDaily(caller, a as never)) as Json;
      case 'submitDaily': return (await svc.submitDaily(caller, a as never)) as Json;
      case 'getBonus': return (await svc.getBonus(caller, a as never)) as Json;
      case 'submitBonus': return (await svc.submitBonus(caller, a as never)) as Json;
      case 'upgrade': return (await svc.purchaseUpgrade(caller, a as never)) as Json;
      default: return (await svc.donate(caller, a as never)) as Json;
    }
  }

  if (TEACHER_CALLS.has(name)) {
    if (!teacher) throw new ServiceError('permission-denied', 'Only teachers can do that.');
    switch (name) {
      case 'roster': return roster(deps, exact(args, []));
      case 'addStudents': return addStudents(deps, caller, domains, exact(args, ['students']));
      case 'setStudentStatus': return setStudentStatus(deps, caller, exact(args, ['email', 'status']));
      case 'importBonus': return importBonus(deps, caller, exact(args, ['text', 'mode', 'commit']));
      case 'newClassCode': exact(args, []); return newClassCode(deps, caller);
      default: return updateClassroom(deps, caller, exact(args, ['name', 'gradeLevel', 'timezone', 'settings']));
    }
  }
  throw new ServiceError('invalid-argument', 'Unknown request.');
}

// ---------------------------------------------------------------------------------------------------- teacher operations
async function importBonus(deps: AppDeps, caller: Caller, a: Json): Promise<Json> {
  if (!deps.bonusImport) throw new ServiceError('failed-precondition', 'Question import is not available here.');
  if (typeof a.text !== 'string') throw new ServiceError('invalid-argument', 'Paste or choose the questions first.');
  if (a.mode !== 'append' && a.mode !== 'replace') throw new ServiceError('invalid-argument', 'Choose add or replace.');
  if (typeof a.commit !== 'boolean') throw new ServiceError('invalid-argument', 'Malformed request.');
  const r = await deps.bonusImport.run(a.text, a.mode, a.commit);
  if (r.imported) deps.audit?.(caller.uid, 'importBonus', `${r.valid} questions, ${a.mode}`);
  return { ok: true, result: r } as unknown as Json; // the call itself succeeded even when the file has problems: they are in `result`
}

async function claimTeacher(deps: AppDeps, caller: Caller, real: string, a: Json): Promise<Json> {
  const given = typeof a.code === 'string' ? a.code.trim().toLowerCase() : '';
  if (real.length !== 16 || !safeEqual(given, real.toLowerCase())) throw new ServiceError('permission-denied', 'That teacher code is not right. It is in the Settings sheet, on the teacherCode row.');
  await deps.store.runTransaction(async (tx) => {
    tx.set(DOC_PATHS.teacher(caller.uid), { email: caller.uid, status: 'active', via: 'teacher-code' });
  }, { write: true });
  deps.audit?.(caller.uid, 'claimTeacher', 'teacher code used');
  return { ok: true };
}

/** A student joins the class by typing the class code. Identity (a school account, or a testing-mode browser) is already proven. */
async function joinClass(deps: AppDeps, caller: Caller, real: string, guest: boolean, a: Json): Promise<Json> {
  const given = normalizeCode(a.code);
  if (real.length !== CODE_LENGTH || given.length !== CODE_LENGTH || !safeEqual(given, normalizeCode(real))) {
    throw new ServiceError('permission-denied', 'That class code is not right. Check it with your teacher and try again.');
  }
  let nickname = '';
  if (a.nickname !== undefined && a.nickname !== '') {
    const v = validateDisplayName(String(a.nickname));
    if (!v.ok) throw new ServiceError('invalid-argument', v.error);
    nickname = v.value;
  }
  const path = DOC_PATHS.member(CLASSROOM, caller.uid);
  const now = deps.now();
  const out = await deps.store.runTransaction(async (tx) => {
    const m = await tx.get<Doc>(path);
    if (m) return m.status === 'active' ? { ok: true, joined: false } : fail('permission-denied', 'Your teacher removed you from this class. Ask them to add you back.');
    const members = await tx.list<Doc>(`classrooms/${CLASSROOM}/members`);
    if (members.filter(([, x]) => x.status === 'active').length >= LIMITS.maxRoster) return fail('failed-precondition', 'This class is full.');
    tx.set(path, { uid: caller.uid, displayName: nickname || (guest ? `Guest ${caller.uid.slice(6, 10)}` : defaultNickname(caller.uid)), status: 'active', approvedAt: now, joinedBy: 'class-code' });
    return { ok: true, joined: true };
  }, { write: true });
  return out as Json;
}

async function newClassCode(deps: AppDeps, caller: Caller): Promise<Json> {
  const make = deps.newCode ?? (() => makeClassCode(Array.from({ length: 12 }, () => Math.floor(Math.random() * 16).toString(16)).join('')));
  const out = await deps.store.runTransaction(async (tx) => {
    const cur = await tx.get<Doc>(DOC_PATHS.classroom(CLASSROOM));
    if (!cur) return fail('not-found', 'Classroom not found.');
    const next: Doc = { ...cur, classCode: make() };
    tx.set(DOC_PATHS.classroom(CLASSROOM), next);
    return { ok: true, classroom: classroomInfo(next, true) };
  }, { write: true });
  if ((out as Json).ok) deps.audit?.(caller.uid, 'newClassCode', 'class code replaced');
  return out as Json;
}

async function roster(deps: AppDeps, _args: Json): Promise<Json> {
  const { members, players } = await deps.store.runTransaction(async (tx) => ({
    members: await tx.list<Doc>(`classrooms/${CLASSROOM}/members`),
    players: await tx.list<Doc>(`classrooms/${CLASSROOM}/players`),
  }));
  const byId = new Map(players);
  const rows = members
    .map(([uid, m]) => {
      const p = byId.get(uid);
      return {
        uid,
        displayName: String(m.displayName ?? uid),
        status: m.status === 'active' ? 'active' : 'removed',
        addedAt: typeof m.approvedAt === 'number' ? m.approvedAt : null,
        player: p ? { coins: Number(p.coins ?? 0), lifetimeCoins: Number(p.lifetimeCoins ?? 0), upgrades: p.upgrades ?? null, activeThisWeek: !!(p.week as Doc | undefined)?.activated } : null,
      };
    })
    .sort((a, b) => a.displayName.localeCompare(b.displayName));
  return { ok: true, students: rows };
}

/** A friendly default nickname from the email: "maya.k7@school.org" -> "Maya K7". Teachers can rename in the Roster sheet. */
export function defaultNickname(email: string): string {
  const local = email.slice(0, email.indexOf('@')).replace(/[._+-]+/g, ' ').trim();
  const words = local.split(' ').filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase() + w.slice(1));
  const name = words.join(' ').slice(0, 24);
  return name.length >= 2 ? name : 'Student';
}

async function addStudents(deps: AppDeps, caller: Caller, domains: string[], a: Json): Promise<Json> {
  const list = a.students;
  if (!Array.isArray(list) || list.length < 1 || list.length > 200) throw new ServiceError('invalid-argument', 'Add between 1 and 200 students at a time.');
  const parsed = list.map((s) => {
    const o = exact(s, ['email', 'nickname']);
    const email = typeof o.email === 'string' ? o.email.trim().toLowerCase() : '';
    let nickname = '';
    if (o.nickname !== undefined && o.nickname !== '') {
      const v = validateDisplayName(String(o.nickname));
      nickname = v.ok ? v.value : '';
    }
    return { email, nickname };
  });
  const now = deps.now();
  const results = await deps.store.runTransaction(async (tx) => {
    const members = await tx.list<Doc>(`classrooms/${CLASSROOM}/members`);
    const have = new Map(members);
    let active = members.filter(([, m]) => m.status === 'active').length;
    const out: { email: string; result: string }[] = [];
    const seen = new Set<string>();
    for (const { email, nickname } of parsed) {
      if (!EMAIL.test(email) || !UID.test(email)) { out.push({ email, result: 'invalid' }); continue; }
      if (!domains.includes(email.slice(email.indexOf('@') + 1))) { out.push({ email, result: 'wrong-domain' }); continue; }
      if (have.has(email) || seen.has(email)) { out.push({ email, result: 'exists' }); continue; }
      if (active >= LIMITS.maxRoster) { out.push({ email, result: 'class-full' }); continue; }
      seen.add(email);
      active += 1;
      tx.set(DOC_PATHS.member(CLASSROOM, email), { uid: email, displayName: nickname || defaultNickname(email), status: 'active', approvedAt: now });
      out.push({ email, result: 'added' });
    }
    return out;
  }, { write: true });
  deps.audit?.(caller.uid, 'addStudents', `${results.filter((r) => r.result === 'added').length} added`);
  return { ok: true, results };
}

async function setStudentStatus(deps: AppDeps, caller: Caller, a: Json): Promise<Json> {
  const email = typeof a.email === 'string' ? a.email.trim().toLowerCase() : '';
  if (!EMAIL.test(email)) throw new ServiceError('invalid-argument', 'Invalid student.');
  if (a.status !== 'active' && a.status !== 'removed') throw new ServiceError('invalid-argument', 'Unknown status.');
  if (a.status === 'removed') {
    const r = await deps.service.removeStudent(caller, { classroomId: CLASSROOM, studentId: email });
    deps.audit?.(caller.uid, 'removeStudent', email);
    return r as Json;
  }
  const now = deps.now();
  const out = await deps.store.runTransaction(async (tx) => {
    const m = await tx.get<Doc>(DOC_PATHS.member(CLASSROOM, email));
    if (!m) return fail('not-found', 'That student is not on the class list.');
    if (m.status === 'active') return { ok: true, restored: false };
    const { removedAt: _a, removedBy: _b, ...rest } = m;
    tx.set(DOC_PATHS.member(CLASSROOM, email), { ...rest, status: 'active', approvedAt: now });
    return { ok: true, restored: true };
  }, { write: true });
  if ((out as Json).ok) deps.audit?.(caller.uid, 'restoreStudent', email);
  return out as Json;
}

async function updateClassroom(deps: AppDeps, caller: Caller, a: Json): Promise<Json> {
  const out = await deps.store.runTransaction(async (tx) => {
    const cur = await tx.get<Doc>(DOC_PATHS.classroom(CLASSROOM));
    if (!cur) return fail('not-found', 'Classroom not found.');
    const next: Doc = { ...cur };
    if (a.name !== undefined) {
      const name = typeof a.name === 'string' ? a.name.trim().replace(/\s+/g, ' ') : '';
      if (!name || name.length > NAME_MAX) return fail('invalid-argument', `Give the class a name of up to ${NAME_MAX} characters.`);
      next.name = name;
    }
    if (a.gradeLevel !== undefined) {
      if (typeof a.gradeLevel !== 'string' || !(GRADE_LEVELS as string[]).includes(a.gradeLevel)) return fail('invalid-argument', 'Choose a grade level from the list.');
      next.gradeLevel = a.gradeLevel;
    }
    if (a.timezone !== undefined) {
      if (typeof a.timezone !== 'string' || a.timezone.length > 64 || !isValidTimeZone(a.timezone)) return fail('invalid-argument', 'That time zone is not recognized (use a name like America/Chicago).');
      next.timezone = a.timezone;
    }
    if (a.settings !== undefined) {
      const merged = validateSettings({ ...normalizeSettings(cur.settings), ...(a.settings as object) } as never);
      if (!merged.ok) return fail('invalid-argument', merged.error);
      next.settings = normalizeSettings(merged.value);
    }
    tx.set(DOC_PATHS.classroom(CLASSROOM), next);
    return { ok: true, classroom: classroomInfo(next, true) };
  }, { write: true });
  if ((out as Json).ok) deps.audit?.(caller.uid, 'updateClassroom', Object.keys(a).join(','));
  return out as Json;
}

export { PROJECT_KEYS, UPGRADE_KEYS };
