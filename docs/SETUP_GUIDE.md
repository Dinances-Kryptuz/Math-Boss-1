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
   - **className**: the name students see.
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

Each class (each spreadsheet) has a **class code**: 6 letters and numbers, shown at the top of the teacher page's **Students** tab. Students open the Math Boss link, type the code (and an optional nickname), and they are in. You do not have to add them by email. **New code** replaces the code (students already in stay in; the old code stops working). The optional "Add students" list still exists for school mode.

One class per spreadsheet for now. For a second class, make a second spreadsheet with its own script and link, and it gets its own code.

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
