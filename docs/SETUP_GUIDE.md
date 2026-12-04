# Setup guide (browser only)

You need a school Google Workspace account. Personal Gmail is not supported (the server cannot reliably read a consumer account's email).

## A. One-time: create the master template (admin or lead teacher)
1. Create a new Google Sheet named **Math Boss Template**.
2. **Extensions > Apps Script**. Replace the contents of `Code.gs` with `deploy/apps-script/Code.gs`.
3. **+ > HTML**, name it exactly `Index`, paste `deploy/apps-script/Index.html`.
4. **Project Settings (gear) > Show "appsscript.json"**, then paste `deploy/apps-script/appsscript.json` into that file. Save.
5. Reload the Sheet. A **Math Boss** menu appears. Do not run setup in the template.

## B. Each teacher: make a class
1. Open the template, **File > Make a copy**. Name it for your class.
2. Reload; a **Math Boss** menu appears. Choose **Math Boss > Set up**, and authorize when asked (Advanced > Go to project, if shown).
3. In the **Settings** sheet set the class name, **time zone** (e.g. `America/Chicago`) and allowed email domain(s). Run **Math Boss > Set up** again; it is safe to repeat and never erases data.
4. Optional: **Math Boss > Self test** and **Speed test** (see Limitations).
5. In Apps Script: **Deploy > New deployment > Web app**. Execute as **Me**; Who has access: **Anyone within <your domain>**. Deploy, authorize, copy the web app URL.
6. Open the URL as yourself (you are the owner, so you are the teacher). Use **Add students** to paste school emails.
7. Share the URL with students.

## C. Updating
After pasting new code: **Deploy > Manage deployments > edit > New version > Deploy**. The URL stays the same.

## D. Replacing the sample bonus questions
The hidden **BonusBank** sheet is seeded from the public sample bank. Unhide it (View > Hidden sheets) and replace the rows; keep it private from students (never share the Sheet with them).

## Troubleshooting
- "Not set up": run Math Boss > Set up.
- "Use your school Google account": the deployment's access is wrong, or the student is signed in to another account.
- Changes not visible: new code needs a new deployment version.
