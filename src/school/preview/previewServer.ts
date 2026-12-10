// MB_PREVIEW_ONLY. A complete fake Math Boss server that runs inside the browser tab for home testing.
//
// It runs the REAL router, game service, Sheets store and setup code against an in-memory spreadsheet, with fictional students and a
// clock you can move. Its "who is signed in" switch is the mock identity: it exists only in the preview page (preview.html), is not
// imported by the production entry, and is not in Code.gs or the deployed Index.html (a test scans both for the marker above).
import { generateDailyQuestion } from '../../game/questions';
import { GameService } from '../../../apps-script/src/core/service';
import { handleCall, type AppDeps } from '../../../apps-script/src/app';
import { FakeCache, FakeLocker, FakeSpreadsheet } from '../../../apps-script/src/sheets/fakes';
import { SheetsDocStore } from '../../../apps-script/src/sheets/sheetsStore';
import { BonusImporter, SheetsBonusBank } from '../../../apps-script/src/sheets/bonusSheet';
import { SHEET } from '../../../apps-script/src/sheets/backend';
import { runSetup, type SetupEnv } from '../../../apps-script/src/setup';
import { isValidTimezone } from '../../cloud/validation';
import { normalizeSettings } from '../../../apps-script/src/core/service';
import type { Transport } from '../transport';

export const TEACHER_EMAIL = 'teacher@school.test';
export const FAKE_STUDENTS: { email: string; nickname: string }[] = [
  'Maple', 'Comet', 'Pixel', 'Otter', 'Juniper', 'Falcon', 'Nova', 'Biscuit', 'Ember', 'Willow', 'Orbit', 'Pepper',
].map((n, i) => ({ email: `student${i + 1}@school.test`, nickname: n }));
export const OUTSIDER_EMAIL = 'outsider@gmail.com';

export interface PreviewServer {
  transport: Transport;
  /** Who the (fake) Google sign-in reports. '' simulates "Google withheld the identity". */
  setIdentity(email: string): void;
  identity(): string;
  clock: { now: number };
  advance(ms: number): void;
  useRealTime(): void;
  /** Every fake student answers all of today's unlocked Daily Review questions correctly, through the real service. */
  classmatesAnswer(count: number): Promise<number>;
  reset(): Promise<void>;
}

export async function createPreviewServer(): Promise<PreviewServer> {
  let sheet!: FakeSpreadsheet;
  let deps!: AppDeps;
  let service!: GameService;
  let active = TEACHER_EMAIL;
  const clock = { now: Date.now() };
  let realTime = true;
  const nowMs = () => (realTime ? Date.now() : clock.now);

  async function build() {
    sheet = new FakeSpreadsheet('preview-sheet');
    sheet.setTimeZone('America/Chicago');
    const cache = new FakeCache(() => nowMs());
    const locker = new FakeLocker();
    const store = new SheetsDocStore(sheet, locker, cache, { now: nowMs });
    const env: SetupEnv = {
      backend: sheet,
      runnerEmail: () => TEACHER_EMAIL,
      scriptTimeZone: () => 'America/Chicago',
      validateTimeZone: isValidTimezone,
      triggers: { list: () => [], remove: () => {}, createHourly: () => {}, createOnEdit: () => {} },
      now: nowMs,
      uuid: () => `${Math.random().toString(16).slice(2)}${Math.random().toString(16).slice(2)}`.padEnd(32, '0'),
      invalidateCache: () => store.invalidateAll(),
    };
    runSetup(env);
    const bonus = new SheetsBonusBank(sheet, store);
    service = new GameService({ store, clock: async () => nowMs(), bonusBank: bonus });
    deps = { store, directory: store, service, identity: { activeEmail: () => active, effectiveEmail: () => TEACHER_EMAIL }, now: nowMs, bonusImport: new BonusImporter(sheet, locker, () => store.invalidateAll()) };
    const save = active;
    active = TEACHER_EMAIL;
    await handleCall(deps, 'addStudents', JSON.stringify({ students: FAKE_STUDENTS }));
    active = save;
  }
  await build();

  const salt = () => String(sheet.dump(SHEET.secrets).find((r) => r[0] === 'questionSalt')?.[1] ?? '');

  return {
    transport: { call: async (name, args) => (await handleCall(deps, name, JSON.stringify(args))) as Record<string, unknown> },
    setIdentity: (e) => void (active = e),
    identity: () => active,
    clock,
    advance(ms) {
      if (realTime) clock.now = Date.now();
      realTime = false;
      clock.now += ms;
    },
    useRealTime() {
      realTime = true;
    },
    async classmatesAnswer(count) {
      const settings = normalizeSettings((await service['store'].runTransaction((tx) => tx.get<Record<string, unknown>>('classrooms/main')))?.settings);
      let answered = 0;
      for (const s of FAKE_STUDENTS.slice(0, count)) {
        const caller = { uid: s.email, email: s.email };
        for (let guard = 0; guard < 30; guard++) {
          const d = await service.getDaily(caller, { classroomId: 'main', requestId: `preview-${Math.random().toString(36).slice(2)}-${guard}` });
          if (!d.ok || !d.question) break;
          const q = generateDailyQuestion({ studentId: `${salt()}:${s.email}`, weekIndex: d.campaign.weekIndex, index: d.index, preset: settings.difficultyPreset, skills: settings.skills, forceSkill: d.question.skill });
          const r = await service.submitDaily(caller, { classroomId: 'main', requestId: `preview-${Math.random().toString(36).slice(2)}-a${guard}`, index: d.index, answer: String(q.answer) });
          if (!r.ok) break;
          answered += 1;
        }
      }
      return answered;
    },
    async reset() {
      await build();
    },
  };
}
