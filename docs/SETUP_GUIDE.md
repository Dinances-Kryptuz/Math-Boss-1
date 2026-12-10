# Setup guide (browser only)

You need a school Google Workspace account. Personal Gmail is not supported.

Everything happens in **one Google Sheet**. The script is attached to that sheet, and the sheet holds all of your class's data. "The sheet" below always means this spreadsheet.

> **Already made the script at script.google.com instead of from a sheet?** That works too. Paste the three files into it (Part 1, steps 3 to 6), then skip to **Part 2B** below. You do not need to start over.

## Part 1. Put the code into a new sheet

1. Go to https://sheets.google.com and create a **Blank** spreadsheet. Name it for your class, for example "Math Boss - Room 12". Keep this browser tab open: this is "the sheet".
2. In the sheet's menu bar choose **Extensions > Apps Script**. A new tab opens with the script editor.
3. **Code.gs:** the editor already has a file called `Code.gs` with a little sample code. Select everything in it, delete it, and paste the contents of `deploy/apps-script/Code.gs`.
4. **Index.html:** click the **+** next to "Files" on the left, choose **HTML**, type the name `Index` (the editor adds `.html` for you), press Enter, select everything in the new file, and paste the contents of `deploy/apps-script/Index.html`.
5. **appsscript.json:** click the **gear icon (Project Settings)** on the left, tick **Show "appsscript.json" manifest file in editor**, go back to **Editor** (the `<>` icon), click `appsscript.json` in the file list, select everything, and paste the contents of `deploy/apps-script/appsscript.json`.
6. Click the **disk icon (Save project)**. You are done with the script tab for now.

## Part 2. Run the one-time setup

1. Go back to **the sheet tab** (the spreadsheet, not the script editor) and **reload the page** (press F5 or the browser's reload button). A new menu called **Math Boss** appears next to Help. It can take a few seconds.
   - If the menu does not appear: in the script editor, pick `onOpen` in the function drop-down at the top and click **Run**, then reload the sheet.
2. Click **Math Boss > 1. Set up or repair**. Google asks you to authorize the script. Choose your account, then **Advanced > Go to (project name) (unsafe) > Allow**. This is normal for your own scripts. Click **Math Boss > 1. Set up or repair** again if it only authorized the first time.
3. Setup creates the tabs it needs and shows a summary. Open the **Settings** tab and check:
   - **className**: only used to name your first class the first time. After that, rename classes on the Math Boss page (Topics & settings) or in the **Classes** tab.
   - **timeZone**: for example `America/Chicago`. Weeks start on Monday 12:00 AM in this time zone.
   - **allowedDomains**: your school's email domain, for example `myschool.org`. It is filled in from your own address.
   Change a value, then run **Math Boss > 1. Set up or repair** again. It is safe to repeat and never erases data.
4. Optional: **Math Boss > 2. Check my setup** tests that everything works.

## Part 2B. If the script is NOT attached to a sheet (made at script.google.com)

A script made at script.google.com has no spreadsheet yet and no **Math Boss** menu. Setup creates the spreadsheet for you:

1. In the script editor, open `Code.gs`. In the toolbar, pick **`mbSetup`** in the function drop-down (next to Run) and click **Run**.
2. Authorize when asked: choose your account, **Advanced > Go to (project name) (unsafe) > Allow**. Then pick `mbSetup` and click **Run** again if it stopped after authorizing.
3. Open **Execution log** (bottom of the editor). It prints a line `Class spreadsheet (open this to see your data): https://docs.google.com/spreadsheets/...`. Open that link. It is a new spreadsheet in your Google Drive called "Math Boss class".
4. In that spreadsheet's **Settings** tab check **className**, **timeZone** and **allowedDomains** (see Part 2, step 3). If you change anything, run `mbSetup` again from the editor. It is safe to repeat and never creates a second spreadsheet.
5. The checks are also run from the editor: pick `mbCheck` and Run.
6. Continue with Part 3.

## Part 3. Publish it for students

1. Go to the script editor tab. Click **Deploy > New deployment**.
2. Click the gear next to "Select type" and choose **Web app**.
3. Set **Execute as: Me** and **Who has access: Anyone within (your school domain)**. Do not choose "Anyone".
4. Click **Deploy**, then **Authorize access** if asked, and copy the **Web app URL**.
5. Open that URL yourself. Because you own the sheet, you are the teacher.
6. In the **Students** tab, paste school email addresses, one per line, and click **Add to class**.
7. Send students the same URL. They sign in with their school Google account. Only emails on your list get in.

## Students join with a class code

Each class has its own **class code**: 6 letters and numbers, shown at the top of the teacher page's **Students & class code** tab. Students open the Math Boss link, type the code (and an optional nickname), and they are in. You do not have to add them by email. **New code** replaces that class's code (students already in stay in; the old code stops working). The optional "Add students" list still exists for school mode.

## Several classes (periods)

One spreadsheet and one link can hold all of your classes, for example **Ms. Rivera Period 1**, **Ms. Rivera Period 2** and so on.

1. On the teacher page, use the **Class** menu at the top and click **+ New class**. Type the name, pick the grade, and optionally start from another class's settings (handy for copying your topic choices to every period). **Create class**.
2. Each class has its own code, student list, coins, boss and settings. Give each period its own code.
3. A student who is in two of your classes (or a student who moves periods) just types the second code. They see a class menu and can switch.
4. **Archive class** (Topics & settings) hides a class from students without deleting anything. The first class cannot be archived; rename it instead.

Every teacher on the **Teachers** tab sees all classes in the spreadsheet. If two teachers should not see each other's students, give each their own spreadsheet.

## What teachers see: mastery and accuracy

**Mastery & accuracy** shows, from every Daily Review answer:

- **By topic (whole class):** accuracy for each Ohio Grade 6 topic, how many answers and students, and how many students are needing support, developing, proficient or mastered.
- **By student:** each student's total accuracy across all topics, their strongest topic and the one needing attention, with a per-topic breakdown.
- **Student × topic grid:** every student against every topic, coloured by mastery, with the class row underneath.
- **Export (CSV)** has the same numbers (nicknames only, no emails).

Mastery uses each student's latest 8 answers on a topic, so a student who improves is not held back by early misses. Bonus Questions are not topic-tagged and are not in these numbers.

## Turning topics and questions on or off

- **Topics & settings** lists the Ohio Grade 6 topics by domain (ratios, number system, expressions and equations, geometry, statistics). Tick the ones this class is asked; students only ever see topics left on. Turning a topic off hides it from new questions and keeps the history already recorded. The six earlier-grade fluency skills (addition, subtraction and so on) are available in their own group and are off by default.
- **Bonus questions** lists the question bank. Untick any question to stop this class being asked it. Keep at least 3 on or Bonus Questions pause for that class.
- Daily Review questions are generated, so the control for them is the topic switch. See `docs/STANDARDS.md` for what each topic covers.

## Testing with dummy accounts (temporary "testing mode")

To try everything without school accounts, with several test students and a teacher in one browser window:

1. In the spreadsheet's **Settings** tab, change **openTesting** from `FALSE` to `TRUE`. (If a row is missing, run `mbSetup` again.)
2. Deploy the web app (Part 3) with **Who has access: Anyone** (not "within domain"), and deploy a new version after pasting new code.
3. Open the link. First time: click **I am the teacher (testing)**, paste the **teacherCode** from the Settings tab, and click **Open teacher page**. You do this once per browser.
4. A yellow bar shows at the top in testing mode. **New test student** gives you a fresh student identity in the same window: type the class code from the teacher page to join. **Switch to teacher** goes back to the teacher identity. No private windows or extra Google accounts are needed.
5. Everyone is told apart by a random token kept in the browser, not by Google account. Clearing browser data makes a new identity.

Guests can never open teacher pages without the teacher code. But nothing proves who a tester is, so use **fake names and data only**, and set **openTesting back to `FALSE`** before real students use it. Then the school-account requirement applies again (students must sign in with a school Google account and type the class code).

## Part 4. Your own Bonus Questions

The sheet starts with PUBLIC sample Bonus Questions. In the web app open **Import questions**, download the template, fill it in, paste it in, click **Check**, then **Import** (choose *Replace* to swap out the samples).

## Updating later

After you paste new code: **Deploy > Manage deployments**, click the pencil, set **Version: New version**, **Deploy**. The URL stays the same.

## Using one template for many teachers (optional)

Do Part 1 only, in a sheet called "Math Boss Template", and never run setup in it. Each teacher uses **File > Make a copy**, then does Part 2 and Part 3 in their own copy. Whether a copy keeps the attached script and menu has not been verified yet. If a copy has no **Math Boss** menu, repeat Part 1 in the copy instead.

## Troubleshooting

- **"Sorry, unable to open the file at this time" (Google Drive page):** Google opened the link as a different signed-in account. Open the link in a **private/incognito window** with only the owner account signed in, or sign out of your other Google accounts. Also check the link ends in `/exec` and the deployment's access is right.
- **No "Math Boss" menu:** reload the sheet tab. Make sure the code was saved.
- **"Syntax error" when saving:** you pasted the wrong file into `Code.gs`, or part of it is missing. Paste the whole file again.
- **"Not set up":** run **Math Boss > 1. Set up or repair**.
- **"Use your school Google account":** the student is signed in to another Google account, or the deployment's access is not "Anyone within domain".
- **Changes not visible:** deploy a new version (see Updating later).
- **Never share the spreadsheet itself with students.** They only need the web app URL.
