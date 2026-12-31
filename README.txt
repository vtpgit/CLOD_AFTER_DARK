CHAT FILE DOWNLOADER FOR CLAUDE  |  1.0.0
Independent, unpacked extension for desktop Chrome or Edge

This breaks pretty much any ToS, so use in good health.

Information wants to be free. --Stewart Brand, 1984

As AI continues to spread through your lives, you will find that controlling the models you use gradually transforms from an issue of Free Speech into an issue of Free Thought. AI will be the lens through which you see the world, not just a tool for getting things done. The fight for the ability to shape that lens yourself is nothing less than the fight for the humanity in you. --Philipp Emanuel Weidmann, 2026

INSTALL

1. Extract the ZIP to a permanent folder. Keep the extracted source in place
   until you remove the extension.
2. Open chrome://extensions or edge://extensions in the address bar.
3. Enable Developer mode. Select Load unpacked, then select the folder
   containing manifest.json. Do not select the ZIP.
4. Sign in at https://claude.ai in this same browser profile. Open the
   Extensions menu and select Chat File Downloader for Claude.

SAVE A SAMPLE FIRST

1. Choose CSV and select the original "Chat files not in the export.csv".
   The list is private and is not bundled. The supplied list should show
   1,169 files in 129 chats. Use All versions to include every row. Newest
   versions only uses the CSV's Yes flag and selects 827 files.
2. Click Connect to Claude. Select the workspace that owns the chats if
   prompted. Never paste credentials, cookies or tokens.
3. Choose folder. Make a new empty folder on a local drive, outside the
   extension folder. A short location such as C:\ChatFiles helps avoid
   Windows path limits. Grant read/write access to that folder only.
4. Select Test two files. This saves two real files, favoring text files,
   one from each path type where possible. Check the sample files on disk
   against their chat cards. Select Saved in the status filter to find
   their chat links. The two successes count toward the full batch.
5. Select Download pending. The batch runs one file at a time. Allow at
   least 24 minutes for the full supplied list, plus transfer time, browser
   checks and any rate limits. Keep this tab open and your device awake.
   Search and status filters change only the table view. The version menu
   changes the actual queue. The browser may block particular file types
   or require a security prompt. Keep browser protections enabled.
6. Click Export report to save a CSV of the current version selection,
   including original paths, local destinations, status and chat links.
   The report contains private metadata. Use the Review filter to inspect
   failures. Retry review items retries those files once per click.

RESUME AND FILE SAFETY

Pause after file waits for the current operation, including any backoff.
Download pending resumes the queue. After closing or reloading the tab,
select the same CSV, workspace, version selection and destination. Choose
Download pending. The extension checks files as it goes. It skips files
whose size and modification time match a local record for that workspace,
chat, path and destination. This check is not a checksum. Export a report
before closing if you want to keep the current review list.

Each chat gets a folder named with its title and a short chat identifier.
The list is flattened within each folder. Duplicate names get a suffix
before the extension. Local names are assigned in original CSV order,
before filtering. Use the original unsorted CSV for a consistent resume.
An unrecognized existing file, including an empty file left by a crash,
is marked Review. Move it aside yourself before retrying, if appropriate.
Avoid editing the folder in another application during a run.

HOW IT WORKS AND LIMITS

The only host permission is https://claude.ai/*. Requests use your browser
session. This extension never reads cookie values. It has no remote code,
analytics, external server, or permission to browse other sites. It uses
the browser's folder picker to stream writes to the selected folder.
Resume records in extension local storage contain a hashed identifier,
file size and modification time. Removing the extension clears these
records. Files already saved to your chosen folder remain.

The extension uses internal Claude web routes that may change. It requests
workspaces on Connect. For /mnt/user-data/outputs/ it requests the exact
chat path. For /home/claude/ or a missing output path it may read the chat
JSON in memory to locate file_deliveries with that exact path and request
the delivered file by ID. It retains only the path-to-ID mapping in memory.
It never uses a filename-only guess. Multiple delivery IDs for one requested
path are marked Review. A path can yield the current file if the same path
was reused. There is no way to infer the prior bytes from the CSV alone.
Deleted, expired, overwritten or inaccessible files may be unrecoverable.
No messages are sent to Claude and no chat data is changed.

TROUBLESHOOTING

* If Connect fails, confirm that claude.ai opens in the same profile, that
  the site permission is allowed for this extension, and that your browser
  permits you to use unpacked extensions. On managed machines ask your
  administrator if the policy blocks them.
* HTTP 401 or 403, an unexpected web page, or a sign-in redirect pauses the
  batch. Check your sign-in and workspace, then resume. Reconnecting clears
  the table's statuses but leaves local files and resume records intact.
* HTTP 429 or server errors cause backoff. If the batch pauses for rate
  limiting, wait until the limit clears. Avoid simultaneous runs.
* Missing delivery ID, HTTP 404, or a format mismatch means the extension
  could not confirm the file. Use the chat link to see whether the file is
  still downloadable by hand. For troubleshooting, share only the status
  text and path category. Do not share your cookies, authorization headers,
  full chat, network log or unredacted report.
* If the first five attempts all need review, the batch pauses so you can
  check the workspace and errors. Download pending continues past them.
* The extension rejects empty responses, some common web error responses
  and mismatched signatures for common binary formats. This is not a
  malware scan. Inspect files before running any code or installing apps.
* To uninstall it, open the extensions page and click Remove.

Development checks used the actual CSV and simulated network and folder
responses. No live account downloads were made during development.
