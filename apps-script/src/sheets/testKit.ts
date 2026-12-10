// Test support: a fully configured fake class (setup already run) with a service, a router and a controllable clock.
import { HOUR } from '../../../src/game/constants';
import { generateDailyQuestion } from '../../../src/game/questions';
import { defaultSettings } from '../../../src/game/sample';
import { handleCall, type AppDeps } from '../app';
import { GameService, normalizeSettings } from '../core/service';
import { runSetup, type SetupEnv, type SetupReport } from '../setup';
import { SHEET } from './backend';
import { FakeCache, FakeLocker, FakeSpreadsheet } from './fakes';
import { SheetsDocStore } from './sheetsStore';
import { BonusImporter, SheetsBonusBank } from './bonusSheet';
import { isValidTimezone } from '../../../src/cloud/validation';

export const OWNER = 'teacher@school.test';
export const MON_9AM = Date.UTC(2026, 0, 5, 15, 0, 0); // Monday 9:00 AM in America/Chicago

export interface Kit {
  sheet: FakeSpreadsheet;
  locker: FakeLocker;
  cache: FakeCache;
  store: SheetsDocStore;
  service: GameService;
  deps: AppDeps;
  clock: { now: number };
  who: { active: string; effective: string };
  setupEnv: SetupEnv;
  triggers: { id: string; handler: string; kind: string }[];
  /** Call the router as `email` (the mock "Google account" for this call only). */
  call: (email: string, name: string, args?: object) => Promise<Record<string, any>>;
  /** Setup was run by the owner; this adds students through the real teacher API. */
  addStudents: (n: number) => Promise<string[]>;
  rid: () => string;
  /** The correct answer to the student's current Daily Review question (the test knows the salt; the browser never does). */
  answerFor: (email: string, correct?: boolean) => Promise<{ index: number; answer: string }>;
  hours: (n: number) => void;
  rebuild: () => void;
}

export function makeKit(opts: { students?: number; tz?: string; storeOpts?: ConstructorParameters<typeof SheetsDocStore>[3]; now?: number } = {}): Promise<Kit> {
  return (async () => {
    const sheet = new FakeSpreadsheet('sheet-1');
    const clock = { now: opts.now ?? MON_9AM };
    const locker = new FakeLocker();
    const cache = new FakeCache(() => clock.now);
    const who = { active: OWNER, effective: OWNER };
    const triggers: Kit['triggers'] = [];
    const k = { n: 0 };
    let store!: SheetsDocStore;
    let service!: GameService;
    let deps!: AppDeps;
    const setupEnv: SetupEnv = {
      backend: sheet,
      runnerEmail: () => who.effective,
      scriptTimeZone: () => 'America/Chicago',
      validateTimeZone: isValidTimezone,
      triggers: {
        list: () => [...triggers],
        remove: (id) => void triggers.splice(triggers.findIndex((t) => t.id === id), 1),
        createHourly: (h) => void triggers.push({ id: `t${++k.n}`, handler: h, kind: 'CLOCK' }),
        createOnEdit: (h) => void triggers.push({ id: `t${++k.n}`, handler: h, kind: 'ON_EDIT' }),
      },
      now: () => clock.now,
      uuid: () => 'deadbeef-dead-beef-dead-beefdeadbeef',
      invalidateCache: () => store?.invalidateAll(),
    };
    if (opts.tz) sheet.tz = opts.tz;
    const build = () => {
      store = new SheetsDocStore(sheet, locker, cache, opts.storeOpts);
      service = new GameService({ store, clock: async () => clock.now, newSalt: () => 'salt', bonusBank: new SheetsBonusBank(sheet, store) });
      deps = { store, directory: store, service, identity: { activeEmail: () => who.active, effectiveEmail: () => who.effective }, now: () => clock.now, audit: (w, a, d) => void sheet.appendRows(SHEET.audit, [[new Date(clock.now).toISOString(), w, a, d]]), bonusImport: new BonusImporter(sheet, locker, () => store.invalidateAll()) };
    };
    build();
    // Seed the time zone cell before setup, the way a teacher would.
    sheet.createSheet(SHEET.settings);
    sheet.setHeader(SHEET.settings, ['setting', 'value']);
    if (opts.tz) sheet.appendRows(SHEET.settings, [['timeZone', opts.tz]]);
    runSetup(setupEnv);
    build();
    const kit: Kit = {
      sheet, locker, cache, store,
      get service() { return service; },
      get deps() { return deps; },
      clock, who, setupEnv, triggers,
      rebuild: build,
      call: async (email, name, args = {}) => {
        who.active = email;
        return (await handleCall(deps, name, JSON.stringify(args))) as Record<string, any>;
      },
      rid: () => `req-${String(++k.n).padStart(8, '0')}`,
      addStudents: async (n) => {
        const emails = Array.from({ length: n }, (_, i) => `kid${i + 1}@school.test`);
        const r = await kit.call(OWNER, 'addStudents', { students: emails.map((email, i) => ({ email, nickname: `Kid ${i + 1}` })) });
        if (!r.ok) throw new Error(JSON.stringify(r));
        return emails;
      },
      answerFor: async (email, correct = true) => {
        const d = await kit.call(email, 'getDaily', { classroomId: 'main', requestId: kit.rid() });
        if (!d.ok || !d.question) throw new Error(`no question: ${JSON.stringify(d)}`);
        const settings = normalizeSettings(defaultSettings());
        const q = generateDailyQuestion({ studentId: `${String(sheet.dump(SHEET.secrets).find((r) => r[0] === 'questionSalt')?.[1])}:${email}`, weekIndex: d.campaign.weekIndex, index: d.index, preset: settings.difficultyPreset, skills: settings.skills });
        return { index: d.index, answer: String(correct ? q.answer : q.answer + 1) };
      },
      hours: (n) => void (clock.now += n * HOUR),
    } as Kit;
    if (opts.students) await kit.addStudents(opts.students);
    return kit;
  })();
}

export const reportOf = (r: SetupReport): string => JSON.stringify(r);
