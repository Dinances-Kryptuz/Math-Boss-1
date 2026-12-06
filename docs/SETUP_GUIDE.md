# Setup guide (browser only)

You need a school Google Workspace account. Personal Gmail is not supported.

Everything happens in **one Google Sheet**. The script is attached to that sheet, and the sheet holds all of your class's data. "The sheet" below always means this spreadsheet.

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

## Part 3. Publish it for students

1. Go to the script editor tab. Click **Deploy > New deployment**.
2. Click the gear next to "Select type" and choose **Web app**.
3. Set **Execute as: Me** and **Who has access: Anyone within (your school domain)**. Do not choose "Anyone".
4. Click **Deploy**, then **Authorize access** if asked, and copy the **Web app URL**.
5. Open that URL yourself. Because you own the sheet, you are the teacher.
6. In the **Students** tab, paste school email addresses, one per line, and click **Add to class**.
7. Send students the same URL. They sign in with their school Google account. Only emails on your list get in.

## Part 4. Your own Bonus Questions

The sheet starts with PUBLIC sample Bonus Questions. In the web app open **Import questions**, download the template, fill it in, paste it in, click **Check**, then **Import** (choose *Replace* to swap out the samples).

## Updating later

After you paste new code: **Deploy > Manage deployments**, click the pencil, set **Version: New version**, **Deploy**. The URL stays the same.

## Using one template for many teachers (optional)

Do Part 1 only, in a sheet called "Math Boss Template", and never run setup in it. Each teacher uses **File > Make a copy**, then does Part 2 and Part 3 in their own copy. Whether a copy keeps the attached script and menu has not been verified yet. If a copy has no **Math Boss** menu, repeat Part 1 in the copy instead.

## Troubleshooting

- **No "Math Boss" menu:** reload the sheet tab. Make sure the code was saved.
- **"Syntax error" when saving:** you pasted the wrong file into `Code.gs`, or part of it is missing. Paste the whole file again.
- **"Not set up":** run **Math Boss > 1. Set up or repair**.
- **"Use your school Google account":** the student is signed in to another Google account, or the deployment's access is not "Anyone within domain".
- **Changes not visible:** deploy a new version (see Updating later).
- **Never share the spreadsheet itself with students.** They only need the web app URL.
