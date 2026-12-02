# Platform architecture (Math Boss)

Four experiences share one Firebase project and one design token set (`src/theme.css`).

| Experience | Entry | Who | Where authorization is enforced |
|---|---|---|---|
| Public website | `/` (hash routes `#/privacy`, `#/terms`, `#/pricing`, `#/faq`, `#/support`) | anyone | nothing sensitive is shown |
| Teacher dashboard | "Teacher sign in" | approved teachers | `firestore.rules` + Functions |
| Student game | "Student login" | active classroom members | `firestore.rules` + Functions |
| Platform owner dashboard | "Platform sign in" (footer) | platform administrators | Functions only (`platformAdmins`) |
| Dev tools | Vite dev server only | developers | excluded from production bundles (`import.meta.env.DEV`) |

Hiding a screen is never the security boundary. Every privileged action is re-checked on the server.

## Roles (derived, never stored as a client-editable field)

- **Teacher**: Google sign-in + verified email + `teacherAccounts/{uid}.status == 'approved'`. The legacy `teacherAllowlist/{email}` still works for the pilot teachers unless their account document is `suspended` or `rejected`. A Google email alone grants nothing.
- **Platform administrator**: Google sign-in + verified email + a `platformAdmins/{lowercased email}` document, created only in the Firebase console / Admin SDK.
- **Student**: any other signed-in user with an `active` membership.

## Teacher lifecycle

`registerTeacher` (callable) creates `pending`. A platform administrator moves it through `approved` / `rejected` / `suspended` (restore = back to `approved`) with `adminSetTeacherStatus`. Allowed transitions: pending→approved|rejected, approved→suspended, suspended→approved, rejected→approved. Administrators cannot change their own status. Every decision is written to `adminAudit`.
Suspension takes effect in both `firestore.rules` (`isTeacher()`) and the Functions (`isAllowlistedTeacher`).

## Firestore schema changes (all additive)

| Path | Written by | Read by |
|---|---|---|
| `teacherAccounts/{uid}` (status, school, plan, limits, `enrollmentAuthorized`, `schoolAuth`) | Functions only | the teacher themself (get only) |
| `platformAdmins/{email}` | console only | nobody |
| `platform/settings`, `platform/registrationCounter` | Functions only | nobody (read through admin callable) |
| `adminAudit/{id}` | Functions only | nobody (read through admin callable) |

Existing collections are unchanged. `members` creation additionally requires `studentEnrollmentAllowed(ownerUid)`: true if the owning teacher has no account document yet (pre-registration pilot teacher) or `enrollmentAuthorized == true`.

## Entitlements (`src/platform/entitlements.ts`)

Free / Professional / School are a concept only. Approved teachers start on `school` (every feature). Plan and limits are written only by an administrator, and `isTeacherActive` takes no plan argument, so teacher status cannot depend on a subscription field. No billing, checkout or payment storage exists.

## New callables

`mbTeacherStatus`, `mbRegisterTeacher`, `mbAdminListTeachers`, `mbAdminSetTeacherStatus`, `mbAdminSetSchoolAuth`, `mbAdminSetLimits`, `mbAdminGetSettings`, `mbAdminSetSettings`, `mbAdminAudit`. No scheduled functions were added.

## Abuse and cost controls

- Registration: one account document per UID, platform-wide per-day cap (`maxRegistrationsPerDay`, default 50, adjustable), `registrationOpen` switch.
- Maintenance mode pauses student state-changing calls (one extra read of `platform/settings` per game call).
- Existing: per-player rate limit (40 ops/min), idempotent request ids, roster cap 200, no per-hit writes, Functions capped at 5 instances.
- Not yet added: join-code attempt throttling (joins are direct rules writes; wrong codes cost one read), class-creation throttling (see limitations).
- **App Check** (not enabled): recommended rollout is reCAPTCHA Enterprise/v3 provider → register the web app → run in *monitor* mode for a week in the console → enable enforcement for Functions first, Firestore later. Enforcing before real users have the SDK token locks them out, so never start with enforcement. This does not stop a determined attacker and is not a substitute for the checks above.
- **Billing alerts** notify, they do not cap spending. Set a budget with alert thresholds in the Google Cloud billing console (no billing settings were changed). The `maxInstances` cap in `functions/src/config.ts` is the real throttle.

## Migration

- Existing pilot teachers: nothing to do. First sign-in creates an `approved` `teacherAccounts` document (`source: 'allowlist'`, `enrollmentAuthorized: true`), so their classes and students are untouched. Keep their allowlist entries until you confirm each has signed in once.
- Existing anonymous students: keep working (their session persists). To keep progress across devices they use "Keep my account with Google" (`linkWithPopup`), which preserves the same UID and therefore all progress. No data is moved or deleted. New production students sign in with Google first; the anonymous account button exists only against the emulators.
- Make yourself the first administrator in the console: create `platformAdmins/<your lowercased google email>` with any field (e.g. `createdBy: "console"`).

## Local testing

```powershell
npm test                 # unit + service tests (no Java needed)
npm run test:rules       # Firestore rules (needs Java + firebase-tools)
npm run emulators:dev    # emulators with a test clock
npm run dev:emulator     # frontend against emulators
```
In the emulator, seed an admin: Firestore UI → `platformAdmins` → document id = your emulator account's email (lower-case).

## Server-side hardening (PR #13)

Classroom creation and joining moved from direct Firestore writes to trusted callables (`ClassroomService`, `functions/src/core/classrooms.ts`).

| Callable | Does |
|---|---|
| `mbCreateClassroom` | Teacher check, `maxClasses` (counted inside the transaction), duplicate-name refusal, 10 creates/hour/teacher, idempotent by `requestId` (deterministic id), writes classroom + join code atomically |
| `mbRegenerateJoinCode` | Owner only, 20/hour/teacher, swaps the code atomically |
| `mbRestoreClassroom` | Un-archive re-checks the class limit (archiving stays a direct write) |
| `mbPreviewJoinCode` / `mbJoinClassroom` | Code lookup is server-only. Wrong codes: 10 failures per 15 min lock that student out for 15 min (`joinAttempts/{uid}`). Join checks owner status and `enrollmentAuthorized`, class size (`maxStudentsPerClass`, counting active + pending), a 10-class cap per student, and is idempotent per student |

Rules now refuse client creates of `classrooms`, `members`, `studentClassrooms` and `joinCodes`, any read of `joinCodes`, any change to `classrooms.joinCode`, and un-archiving. Contention is serialized by writing `teacherAccounts/{uid}` (creates) or `classrooms/{id}/serverOnly/enrollment` (joins) in the transaction. Existing teachers, classes, students and gameplay are untouched (no data migration). Pilot allowlist teachers without an account document are handled in memory.

**Deploy order:** deploy functions and rules together. Cached old web clients that create or join directly will be refused until reloaded.

**Remaining limits:** no per-IP throttling (anonymous accounts can multiply identities; after migration consider disabling the Anonymous provider outside test use, and enable App Check once monitored). Teacher approvals of pending students are not limit-checked beyond the join-time count.

## Known limitations (not done in this PR)


- (Resolved in PR #13: class-count and class-size limits, join throttling and creation throttling are now server-enforced; see "Server-side hardening" below.)
- Teacher dashboard: Curriculum is a per-class settings editor (no separate topic picker, no Easy/Medium/Hard distribution beyond the preset, no custom teacher questions). Reports: roster CSV and live Battle Report only; no accuracy-by-skill/difficulty, history or participation trend because those are not recorded.
- Overview shows enrolled/waiting counts and boss and castle status. Daily participation, daily-review completion and a recent-activity feed need data that is not recorded yet and are not shown.
- Owner dashboard: Overview (teacher counts), Teachers, Security (audit log), Settings are functional. Classrooms (disable), Question Bank (read-only listing of built-in skills), Game Content (read-only approved tuning) and Platform Usage (links only) are deliberately limited; no usage counters exist and none are invented. Audit listing reads the oldest 1,000 entries sorted client-side of the function, so very old logs need pagination.
- Student navigation (Battle / Daily Review / Upgrades / Castle / Leaderboard / Profile) was not restructured; the existing single-page game is unchanged. No leaderboard exists.
- Student data export, deletion-request and retention workflows are documented (`PRIVACY_ARCHITECTURE.md`) but not implemented as tooling. Only roster CSV export and remove-from-class exist.
- District authorization is a record on the teacher account (agreement status/version, authorize/revoke), not a separate organization entity with several representatives.
- Rules tests, integration tests, `vite build`, lint and the real `tsc` could not be run in the authoring environment (no Java, no npm registry access).

## Production deployment checklist

1. Review and merge; rebase if main moved.
2. `npm run test:rules` and `npm run test:integration` locally on Windows (PR #13 rewrote the creation/join rules tests without being able to run them).
3. Create `platformAdmins/<your email>` in the console **before** first use of the owner dashboard.
4. `npm run deploy:check`, then deploy rules **and** functions together (rules reference `teacherAccounts`; functions write it).
5. Sign in as each pilot teacher once so their account document is created.
6. Confirm `platform/settings` (optional): leave `registrationOpen` as you want; requests only create `pending` accounts.
7. Set a Google Cloud budget alert. Do not enable App Check enforcement until monitored.
8. Do not authorize any new school (`enrollmentAuthorized`) until the privacy documents have been reviewed and an agreement is signed.
