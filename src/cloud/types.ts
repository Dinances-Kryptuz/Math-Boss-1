// Types shared by the browser and the tests for the school edition. No Apps Script imports here: the UI talks to the
// `SchoolCloud` interface, whose only production implementation calls the server through google.script.run.
import type { Settings } from '../game/types';
import type { GameApi } from './multiplayerTypes';

export type GradeLevel = 'K' | '1' | '2' | '3' | '4' | '5' | '6' | '7' | '8' | '9' | '10' | '11' | '12' | 'Mixed';
export type MemberStatus = 'active' | 'removed';
/** Same shape as the game's Settings so a classroom's configuration can seed the rules engine. */
export type ClassroomSettings = Settings;

/** The one class a spreadsheet holds. `id` is always "main". */
export interface Classroom {
  id: string;
  name: string;
  gradeLevel: GradeLevel;
  timezone: string;
  status: 'active' | 'archived';
  settings: ClassroomSettings;
  /** TEST MODE: anyone with the link can join. Shown as a warning banner. */
  openTesting?: boolean;
  /** The code students type to join. Only sent to the teacher. */
  classCode?: string;
}

export type Role = 'teacher' | 'student' | 'none';

export interface WhoAmI {
  role: Role;
  /** The server-verified school account. Empty when the account is not on the class list. */
  email: string;
  classroom: Classroom | null;
  /** Testing mode is on: visitors are told apart by a browser token, and no school account is needed. */
  testing?: boolean;
}

export interface PlayerRecord {
  coins: number;
  lifetimeCoins: number;
  upgrades: { damage: number; speed: number; critChance: number; critDamage: number } | null;
  activeThisWeek: boolean;
}

export interface RosterEntry {
  uid: string;
  displayName: string;
  status: MemberStatus;
  addedAt: number | null;
  player: PlayerRecord | null;
}

export type AddResult = 'added' | 'exists' | 'invalid' | 'wrong-domain' | 'class-full';

export interface ClassroomPatch {
  name?: string;
  gradeLevel?: GradeLevel;
  timezone?: string;
  settings?: Partial<ClassroomSettings>;
}

export interface BonusImportResult {
  ok: boolean;
  mode: 'append' | 'replace';
  valid: number;
  problems: { row: number; message: string }[];
  total: number;
  imported: boolean;
  warnings: string[];
}

export interface TeacherService {
  /** commit=false only checks the text and reports every problem; commit=true imports it (all or nothing). */
  importBonus(text: string, mode: 'append' | 'replace', commit: boolean): Promise<BonusImportResult>;
  listRoster(): Promise<RosterEntry[]>;
  addStudents(students: { email: string; nickname?: string }[]): Promise<{ email: string; result: AddResult }[]>;
  setStudentStatus(email: string, status: MemberStatus): Promise<void>;
  updateClassroom(patch: ClassroomPatch): Promise<Classroom>;
  /** Replaces the class code. Students already in the class stay in; the old code stops working. */
  newClassCode(): Promise<Classroom>;
}

export interface SchoolCloud {
  /** TEST MODE: proves this browser is the teacher using the code in the Settings sheet. */
  claimTeacher(code: string): Promise<void>;
  /** A student joins the class by typing its class code. */
  joinClass(code: string, nickname?: string): Promise<void>;
  whoAmI(): Promise<WhoAmI>;
  /** The trusted game service. Intents in, authoritative results out. */
  game: GameApi;
  teacher: TeacherService;
}
