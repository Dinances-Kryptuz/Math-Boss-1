# Privacy architecture (DRAFT for legal and district review)

> **Not legal advice and not a compliance claim.** Math Boss is not FERPA-certified, COPPA-approved or legally reviewed. This document describes technical controls and open items so a lawyer, a school district and a Data Privacy Agreement (DPA) can be built on them.

## Data collected and why

| Data | Why | Where |
|---|---|---|
| Firebase UID | account identifier | Auth, membership docs |
| School Google email (students) | held by Firebase Auth for sign-in; **not copied to Firestore for students** | Auth |
| Teacher name, email, school/organization, optional note | approval and support | `teacherAccounts` |
| Classroom nickname | shown to the class and teacher | `members`, `players` |
| Membership, answers and results, coins, upgrades, donations | run the game | `classrooms/*` |
Not collected: addresses, phone numbers, precise location, birthdates, ad profiles, Google photos. Google sign-in requests only the default sign-in scopes (a test enforces no Drive/Gmail/contacts/Classroom). OAuth tokens are not stored.

## Isolation

- Teachers read only classrooms they own (`ownerUid`); students read only their own player document and the shared campaign.
- Cross-class views must use aliases or aggregates (none exist yet).
- Administrators (`platformAdmins`) reach only teacher account metadata and the audit log through Cloud Functions. They have **no** callable that returns student records. Any future support access to student data must be a separate, logged, time-limited function.
- Private data (answer keys, bonus bank, `serverOnly/*`, admin collections) is denied to every client by rules. Admin SDK bypasses rules, so each callable checks the caller explicitly.

## School authorization

`teacherAccounts.enrollmentAuthorized` + `schoolAuth {status, dpaStatus, dpaVersion}` are set only by a platform administrator, require a *signed* agreement to authorize, and are audited. Rules refuse new student memberships for unauthorized teachers. A checkbox by the teacher is never accepted as authorization. Revocation stops new enrollment; it does not delete data.

## Student data workflows (current state)

| Workflow | Status |
|---|---|
| Export authorized records | **Roster CSV** (nickname, status, coins, upgrade levels) for the teacher's own class. Formula-injection safe. No emails. |
| Educational reports and CSV (PR #14) | Teacher-only reports built by trusted functions from per-student daily activity records (counters only: no answers, no answer keys, no emails). Exports: daily summary, student summary, skill summary. See `docs/ANALYTICS.md`. |
| Remove student from class | Implemented (trusted `mbRemoveStudent` settles combat, then deactivates). Account and history kept; reversible. |
| Archive class | Implemented (archive flag; nothing deleted). |
| Delete account / district-authorized deletion / retention schedule | **Not implemented as tooling.** Intended semantics below. |

### Intended deletion semantics (to be built and reviewed)
- **Firestore**: delete `members`, `players` (progress), `studentClassrooms/{uid}` and every `classrooms/{cid}/activity/*_{uid}` document (query: documents whose `uid` field equals the student; one per active day) for the student; the shared campaign keeps only aggregate totals (damage already folded into class numbers).
- **Authentication record**: delete the Firebase Auth user last, so the UID cannot be reused to access anything.
- **Reports/exports**: files a teacher already downloaded are outside our control.
- **Logs**: the admin audit log holds no student data. Cloud Functions/Firestore operational logs may retain UIDs for the provider's default log retention.
- **Backups**: none are configured by the app; if Firestore backups/PITR are enabled, deleted data remains until they expire. Retention periods must be agreed with schools.
- Requests need identity checks (teacher of record or school contact) and a confirmation step; no automatic destructive migrations.

## Open items for qualified review
FERPA (school official exception, DPA), COPPA (under-13 consent through the school), Ohio student data privacy law and district requirements, retention periods, incident response and notification plan, parental notice, third-party provider terms (Google Firebase), accessibility statements. No advertising, behavioral tracking or sale of student data is built or intended.
