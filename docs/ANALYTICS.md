# Classroom analytics & teacher reporting (PR #14)

Analytics is **observational**. It never changes an answer outcome, coins, damage, progression or the campaign. All of it is written
by the trusted submit functions and read through teacher-authorized report functions.

## What the server already knew (review)

| Fact | Where it was known | Recorded before? |
|---|---|---|
| Student UID, classroom id | `run()` in `GameService` | membership only |
| Question skill + difficulty | generated server-side for the current index | **no** (computed, then discarded) |
| Correct / incorrect | `submitDaily` / `submitBonus` | only running totals on the player doc (`week.questions`, `week.firstTry`, `lifetimeQuestions`) |
| Attempt number | `week.currentWrong` | temporary (reset after a correct answer) |
| Daily Review quota | `dailyUnlocked()` vs `week.questions` | not as a completion event |
| Timestamps | server clock `now` | only in `recentOps` (bounded, last few ops) |

Existing player totals are weekly or lifetime and carry no date, skill or difficulty, so they cannot support date-based reports.
That is why one new collection was necessary; nothing else was added.

## Schema (additive)

`classrooms/{cid}/activity/{YYYY-MM-DD}_{uid}`: one document per student per **classroom-local date** (the classroom's IANA timezone,
so midnight and DST follow the class, not the device).

```
uid, date, att, cor, fa, fac, bAtt, bCor, done?, doneAt?, firstAt, lastAt,
bySD: { "<skill>|<difficulty>": { a, c, fa, fc } }   // <= 6 x 3 keys
```
No answer text, no answer keys, no emails, no question ids. Documents are small and bounded; no arrays grow.

Rules: `allow read, write: if false`. No client can read or write it (students cannot inflate counters; removed or suspended users keep
nothing). Teachers read via `mbClassroomReport` / `mbExportReport`, which re-check the caller on every call.

Index strategy: queries are a single-field range on `date` (and an equality-free list), which Firestore indexes automatically.
`firestore.indexes.json` needs no entry. The first-activity probe is `orderBy(date) limit 1`.

## Metrics

- **Attempt**: an accepted answer submission (right or wrong). Rejected (non-numeric, stale index, locked bonus), duplicate (replayed
  `requestId`) and failed submissions are never counted.
- **Participation**: >= 1 attempt on a classroom-local date. A wrong attempt counts; viewing a question does not.
- **Attempt accuracy** = correct / attempts. **First-attempt accuracy** = questions correct on their first accepted attempt / questions
  that received a first attempt (`week.currentWrong === 0` before the attempt). A question solved on try 3 is *not* first-attempt correct.
  Neither is derived from coins.
- **Daily Review completion**: on a day the teacher scheduled questions (`dailyQuestions[weekday] > 0`), the accepted correct answer
  after which every question unlocked so far is answered. Stored once per student per date (`done`). If a backlog is cleared on a day with
  no scheduled questions, the attempts count but no completion is credited.
- **Bonus practice**: `bAtt`/`bCor`, one attempt per question; bonus questions have no skill/difficulty tags, so they are excluded from
  Daily Review accuracy figures.
- **Mastery is never claimed.** Reports show observed accuracy. "Needs practice" appears only with >= 5 first attempts and < 50% first-attempt
  accuracy and is labelled as observed accuracy.
- **Scheduled days / completion rate**: shown as counts ("4 of 10 scheduled") using the class's *current* weekly schedule, only for days since
  reporting began and since the student joined. Schedule history is not stored, so no standalone percentage is shown.

## Deduplication and consistency

The activity document is read and written **inside the same Firestore transaction** as the player/campaign update. The existing
`recentOps` idempotency check returns the first outcome for a repeated `requestId` *before* any body runs, so replays write nothing.
Business rejections return before the write. A transaction conflict retries the whole body, so counters cannot be applied twice.

Contention: each student writes only their own student-day document (no shared hot document). The report side never writes.

## Cost

Per accepted attempt: **+1 read, +1 write** (the student-day document). Wrong attempts already rewrote the player document, so that is
the only addition. No per-question global aggregate, no roster scan, no listeners, no battlefield writes.

Per report (teacher-initiated, no listeners): 1 classroom read + roster list (<= 201) + 1 probe + the activity documents in the period
(<= 92 days, hard cap 6000 documents, `truncated` flag if exceeded). A 14-day report for a 30-student class is roughly 30 + 420 reads.
The Teacher Overview runs one 14-day report per active class (max 10) when opened. Larger rollups would need pre-aggregated per-class
daily documents; that was deliberately not added because it creates a hot document (see Limitations).

## Backward compatibility and data quality

- Nothing is reset, rewritten or migrated. Existing players, campaigns and weekly totals are untouched.
- There is **no reconstruction** of past activity. `firstRecordedDate` (earliest activity document) is shown to teachers: earlier days are
  blank, never 0%. Students with no attempts show an em dash, not 0%.
- Removed students are excluded from reports (records are retained for retention/deletion workflows). Rejoining keeps the same UID, so
  their history continues.
- Week resets and preparation periods do not affect activity: reporting dates are calendar dates, not campaign weeks.

## Security

Teacher access = active teacher (approved account or non-suspended pilot allowlist), Google + verified email, and **owner of the class**.
Suspended/rejected teachers, other teachers, students, anonymous users and platform administrators (who are not the owner) are refused;
a missing class and someone else's class return the same error. CSV export is built on the server, with the same checks and the plan's
`csvExport` entitlement; student emails are never included; cells starting with `= + - @ TAB CR` are prefixed with `'`; commas, quotes
and newlines are quoted.

## Platform owner statistics

Not added. A platform-wide "daily active students / attempts" figure needs either a global scan (expensive) or a global counter document
written on every submission (a hot document at scale). The owner dashboard keeps its honest empty state. Teacher and classroom counts that
already exist from PR #12 are unchanged. A future option is a per-day shard-counter collection updated outside the submit path.

## Limitations

- No event-level history (no recent-activity feed); only daily aggregates.
- "Last active" is limited to the selected period.
- Combined skill + difficulty filters are supported; per-question drill-down is not.
- Completion percentage is not shown (schedule history not stored); counts and scheduled-day counts are.
- Report reads scale with period length x roster size; periods are capped at 92 days.
- Reports for removed students are not shown; no tooling yet to export or delete a single student's activity (see PRIVACY_ARCHITECTURE).
