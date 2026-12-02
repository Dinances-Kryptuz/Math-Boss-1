// Cloud Functions entry point: thin callable wrappers around the trusted game service (functions/src/core/service.ts).
// Runs in the Firebase Emulator Suite locally and is deployed to Cloud Functions with `npm run deploy:live` (see docs/LIVE_DEPLOYMENT.md).
// Identity (uid, email, sign-in provider) is taken from the verified auth token, never from the request body.
import { initializeApp } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import { HttpsError, onCall, type CallableRequest } from 'firebase-functions/v2/https';
import { clockFor, controlDevClock, devClockEnabled, type DevClockCommand } from './core/clock';
import { ServiceError } from './core/errors';
import { GameService, type Caller } from './core/service';
import { functionOptions } from './config';
import { cachedBonusBank } from './core/bonusBank';
import { firestoreBonusBank } from './firestoreBonusBank';
import { FirestoreStore } from './firestoreStore';
import { PlatformService } from './core/platform';
import { ClassroomService } from './core/classrooms';
import { ReportService } from './core/reports';
import { QuestionService } from './core/questionBank';

initializeApp();
const store = new FirestoreStore(getFirestore());
const env = process.env;
const service = new GameService({ store, clock: clockFor(env), bonusBank: cachedBonusBank(firestoreBonusBank(getFirestore())) });

const platform = new PlatformService({ store, clock: clockFor(env) });
const classrooms = new ClassroomService({ store, clock: clockFor(env) });
const reports = new ReportService({ store, clock: clockFor(env) });
const questionBank = new QuestionService({ store, clock: clockFor(env) });

// Region, instance cap, memory and timeout come from ./config (see the cost notes there). No scheduled functions exist in this package.
const opts = functionOptions(env);

function callerOf(req: CallableRequest<unknown>): Caller {
  if (!req.auth) throw new HttpsError('unauthenticated', 'Please sign in.');
  const t = req.auth.token as { email?: string; email_verified?: boolean; firebase?: { sign_in_provider?: string } };
  return { uid: req.auth.uid, email: t.email, emailVerified: t.email_verified, provider: t.firebase?.sign_in_provider };
}

async function guard<T>(fn: () => Promise<T>): Promise<T> {
  try {
    return await fn();
  } catch (e) {
    if (e instanceof ServiceError) throw new HttpsError(e.code, e.message);
    if (e instanceof HttpsError) throw e;
    console.error('mb internal error', e);
    throw new HttpsError('internal', 'Something went wrong. Please try again.');
  }
}

export const mbSync = onCall(opts, (req) => guard(() => service.sync(callerOf(req), req.data)));
export const mbGetDaily = onCall(opts, (req) => guard(() => service.getDaily(callerOf(req), req.data)));
export const mbSubmitDaily = onCall(opts, (req) => guard(() => service.submitDaily(callerOf(req), req.data)));
export const mbGetBonus = onCall(opts, (req) => guard(() => service.getBonus(callerOf(req), req.data)));
export const mbSubmitBonus = onCall(opts, (req) => guard(() => service.submitBonus(callerOf(req), req.data)));
export const mbPurchaseUpgrade = onCall(opts, (req) => guard(() => service.purchaseUpgrade(callerOf(req), req.data)));
export const mbRemoveStudent = onCall(opts, (req) => guard(() => service.removeStudent(callerOf(req), req.data)));
export const mbDonate = onCall(opts, (req) => guard(() => service.donate(callerOf(req), req.data)));

// Classrooms: creation, join-code management and student enrollment. These replaced direct browser writes, so limits, throttling and
// duplicate prevention cannot be bypassed (firestore.rules deny the direct writes).
export const mbCreateClassroom = onCall(opts, (req) => guard(() => classrooms.createClassroom(callerOf(req), req.data)));
export const mbRegenerateJoinCode = onCall(opts, (req) => guard(() => classrooms.regenerateJoinCode(callerOf(req), req.data)));
export const mbRestoreClassroom = onCall(opts, (req) => guard(() => classrooms.restoreClassroom(callerOf(req), req.data)));
export const mbPreviewJoinCode = onCall(opts, (req) => guard(() => classrooms.previewJoinCode(callerOf(req), req.data)));
export const mbJoinClassroom = onCall(opts, (req) => guard(() => classrooms.joinClassroom(callerOf(req), req.data)));

// Teacher reports and CSV export (read-only; the owning, active teacher only). Activity documents are not readable by any client.
export const mbClassroomReport = onCall(opts, (req) => guard(() => reports.getReport(callerOf(req), req.data)));
export const mbExportReport = onCall(opts, (req) => guard(() => reports.exportCsv(callerOf(req), req.data)));

// Teacher question bank, custom outline and curriculum preview (active teachers only; answers never reach a client that is not the author).
export const mbQuestionBank = onCall(opts, (req) => guard(() => questionBank.bank(callerOf(req), req.data)));
export const mbSaveQuestion = onCall(opts, (req) => guard(() => questionBank.save(callerOf(req), req.data)));
export const mbSaveOutline = onCall(opts, (req) => guard(() => questionBank.saveOutline(callerOf(req), req.data)));
export const mbPreviewQuestions = onCall(opts, (req) => guard(() => questionBank.preview(callerOf(req), req.data)));

// Platform: teacher registration (any Google account may ASK; nothing is granted) and administrator-only operations. Every
// administrator callable re-checks the platformAdmins/{email} document inside the transaction; the UI hiding a screen is not security.
export const mbTeacherStatus = onCall(opts, (req) => guard(() => platform.myTeacherStatus(callerOf(req))));
export const mbRegisterTeacher = onCall(opts, (req) => guard(() => platform.registerTeacher(callerOf(req), req.data)));
export const mbAdminListTeachers = onCall(opts, (req) => guard(() => platform.adminListTeachers(callerOf(req), req.data ?? {})));
export const mbAdminSetTeacherStatus = onCall(opts, (req) => guard(() => platform.adminSetTeacherStatus(callerOf(req), req.data)));
export const mbAdminSetSchoolAuth = onCall(opts, (req) => guard(() => platform.adminSetSchoolAuthorization(callerOf(req), req.data)));
export const mbAdminSetLimits = onCall(opts, (req) => guard(() => platform.adminSetLimits(callerOf(req), req.data)));
export const mbAdminGetSettings = onCall(opts, (req) => guard(() => platform.adminGetSettings(callerOf(req))));
export const mbAdminSetSettings = onCall(opts, (req) => guard(() => platform.adminSetSettings(callerOf(req), req.data)));
export const mbAdminAudit = onCall(opts, (req) => guard(() => platform.adminListAudit(callerOf(req), 50)));

// Development-only test clock (callable name "mbDevClock"). It is defined only inside the emulator with an explicit opt-in, so a
// production deployment of this package has no such endpoint at all. controlDevClock re-checks the same condition.
export const mbDevClock = devClockEnabled(env)
  ? onCall(opts, (req) => {
      callerOf(req);
      return guard(() => controlDevClock(store, env, req.data as DevClockCommand));
    })
  : undefined;
