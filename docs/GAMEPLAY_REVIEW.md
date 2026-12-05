# Gameplay review: recommended changes

> **Status:** sections 1 (instant boss rotation) and the one-attempt answer flow are implemented on `school-edition`. The rest is still a recommendation. Simulated balance (not playtested): `trainingHours = 0`, boss attack 85/hour for a 25-student class, no per-stage attack growth.

Findings from reading the code (`src/game/*`, `apps-script/src/core/service.ts`). Nothing here is implemented. Items are ordered by value. "Verified" means I read the code; "Estimate" means I reasoned without playtesting.

## 1. Boss rotation (immediate respawn)

**Today:** `boss_dead` -> `phase = 'training'` for 24 h (`TRAINING_DURATION`, campaign.ts) -> `training_end` spawns the next boss. Attacks and student damage both pause during training. (Verified)

**Recommendation: spawn the next boss in the same settlement step as the kill.**
- In `handle('boss_dead')`, call `spawnBoss(..., bossesDefeated + 1)` right away and stay in `combat`. Make the intermission a setting (`bossIntermissionSeconds`, default 0) so teachers can restore a pause.
- Keep the "defeated!" moment purely client-side (a 5-10 s banner driven by the log entry), so the server stays instant and the UI still feels like a kill.
- Overkill: the kill time is computed from DPS, so carry leftover damage into the new boss only if the settle loop does not already. Test this; otherwise a fast class loses damage on every kill.
- **Rebalance needed (Estimate):** 24 h of paused attacks per boss is removed, so a week fits many more bosses. Boss HP targets 30 h (`bossTargetHours`) and grows x1.5 per stage, attack x1.2. Re-run `src/sim` with training = 0 before shipping; stage growth probably needs to be higher, or the castle takes more attack pressure per boss.
- Decide whether the attack clock resets on spawn (recommended: keep the running hourly clock, so a new boss cannot hit instantly and a kill does not reset the timer).
- The `noSpawnWindowHours` (30 h) rule exists only to avoid a boss that cannot be beaten before week end. Keep it, but compare against `bossTargetHours`, not the old training gap.
- Training's other job was the "spend your coins" window. Coins stay spendable at all times already, so nothing else depends on it. Update docs/GAME_DESIGN.md section 13.2 and the UI countdown labels.

## 2. Spiral review effectiveness

**Today:** each question is `pick(rng, enabledSkills)` plus a random difficulty from the preset, seeded by student/week/index (questions.ts). (Verified)
- It is mixed practice, not spiral review. Skills do not return because a student missed them, and nothing spaces repeats.
- A student who keeps missing fractions sees fractions at the same rate as one who has mastered them.
- Determinism (the question survives a refresh) is good and should be kept; selection can still be deterministic if it is a pure function of the student's saved history.

**Recommendations (Phase 2, no code yet):**
1. Per student, per skill: a small mastery state (attempts, first-try rate, last-seen time) kept in the player row.
2. Selection = weighted draw: weak skills heavier, recently seen skills lighter, a floor so every enabled skill still appears. Same seed gives the same question for the same history.
3. Re-serve a missed question's skill with a fresh variant 1-2 days later. This is what makes review "spiral".
4. Keep coin rewards independent of selection, so a struggling student is not penalized.

## 3. Data tracking

**Today:** one record per *correct* answer: week, skill, difficulty, first-try, attempts, coins, time. Capped at 300 per student and stored in one Sheets cell. (Verified)

Gaps:
- **No wrong-answer detail:** the wrong value, hint level reached and time-to-answer are not saved. Needed to tell a misconception from a slip.
- **Cap risk:** 300 records is about 33 KB, near the 49,000-character cell guard, and the same cell holds the rest of the player row. Move records to an append-only `Responses` sheet (one row per answered question) and keep only counters in the player row. Writes there are appends, so they do not need the row-rewrite lock path.
- **Teacher reporting:** `report.ts` summarizes the week. Add per-skill accuracy by student and by class (first-try rate, average attempts), with "struggling skills" at the top. Sheets users can pivot a `Responses` sheet directly.
- **Retention:** keep a rolling weekly summary per student so history survives pruning.
- **Quality of evidence:** log which selection rule served each question (random vs review) so effectiveness can be compared later.

## 4. Boss battle UI

I only smoke-tested the preview page (rendering, identity states, no console errors). I have **not** played through the battle screen, so these are code-level suggestions to confirm in the preview:
- Show a single "what to do next" line: next attack in X, boss HP %, castle %. The game currently has separate training/attack/breach countdowns (`SharedBattle.tsx`).
- With instant respawn, replace the training countdown with a short defeat/arrival animation and a "Boss N" HP bar reset.
- Show a personal contribution number so a student sees their own effect on a shared bar.
- Polling means other students' kills appear a few seconds late; interpolate the boss HP locally between polls so the bar moves smoothly.

## 5. Smaller items
- `stats.questions` is written on every correct answer, which is the largest write cost under the script-wide lock. Derive it from the Responses sheet or batch it.
- Bonus questions in the repo are public samples; replace them before real use.
- Add a teacher "pause the boss" switch for test days.

## Suggested order
1. Immediate boss rotation + simulator re-balance (small, high impact).
2. Responses sheet and richer tracking (unblocks everything else).
3. Mastery-weighted selection and review variants (Phase 2).
4. UI polish after the above change what the screen needs to show.
