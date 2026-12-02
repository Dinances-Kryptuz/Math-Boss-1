# Ohio Grade 6 classroom pilot checklist

**Before the pilot (developer, once)**
1. Merge PR #13, #14, #15 in order; run `npm run test:rules` and `npm run test:integration` locally (not run in the build environment).
2. `npm run deploy:live` deploys Hosting, Functions and Firestore rules together. Confirm the approved-school list and enrollment authorization
   for the teacher (owner dashboard). Do **not** enable public enrollment.
3. Consider disabling Anonymous sign-in once students use school Google accounts; enable App Check when ready.
4. Sign in as the teacher with a verified Google account that is approved; open the site in a Chromebook-sized window.

**Teacher setup (about 10 minutes)**
1. Classes -> create the class (name, grade 6, timezone America/New_York).
2. Curriculum -> Class practice -> pick the class -> expand the units being taught -> tick topics/skills (select earlier units too for spiral review).
3. Show sample questions (try each difficulty). Set Daily Review questions per day (start with 5), difficulty mix, Bonus on/off. Save.
4. Optional: My questions -> create a few of your own, assign them to the class, and tick their skill under Class practice.
5. Classes -> open the class -> copy the join code (or use auto-approve only if appropriate for your school).

**Students**
1. Open the site on a school device, "Sign in with Google" (school account), enter the join code. Teacher approves pending students.
2. Students answer Daily Review questions, spend coins, join the boss battle.

**Reading results**
1. Reports -> class: accuracy, first-try accuracy, participation, completion; sort the student table (lowest accuracy, first-attempt, most attempts).
2. Units, topics & skills: expand a unit; select a topic to see who practiced it and how they did; select a student for their profile.
3. Treat "limited evidence" results as preliminary; accuracy is not mastery.
4. Export CSVs if needed (no emails included).

**Day-one watch list**: reports empty before students answer (expected); a student reaching the class size or per-student class limit sees a clear
message; join-code lockout after 10 wrong attempts lasts 15 minutes.
