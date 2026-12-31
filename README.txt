CHAT ARCHIVE FOR CLAUDE • 3.0.0
Independent extension for desktop Brave, Chrome and Edge

This breaks pretty much any ToS, so use in good health.
<<<<<<< HEAD
=======

Information wants to be free. --Stewart Brand, 1984

As AI continues to spread through your lives, you will find that controlling the models you use gradually transforms from an issue of Free Speech into an issue of Free Thought. AI will be the lens through which you see the world, not just a tool for getting things done. The fight for the ability to shape that lens yourself is nothing less than the fight for the humanity in you. --Philipp Emanuel Weidmann, 2026

INSTALL
>>>>>>> 5094d723b545739852598678b6ee308b6ac8a741

Information wants to be free. --Stewart Brand, 1984

As AI continues to spread through your lives, you will find that controlling the models you use gradually transforms from an issue of Free Speech into an issue of Free Thought. AI will be the lens through which you see the world, not just a tool for getting things done. The fight for the ability to shape that lens yourself is nothing less than the fight for the humanity in you. --Philipp Emanuel Weidmann, 2026

<<<<<<< HEAD
QUICK START
=======
1. Choose CSV and select your file designed after "SAMPLE_ARTIFACT_LIST.csv".
   The list is private and is not bundled. The supplied list should show
   1234 files in 789 chats. Use All versions to include every row. Newest
   versions only uses the CSV's Yes flag and selects 888 files.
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
>>>>>>> 5094d723b545739852598678b6ee308b6ac8a741

1. Extract this ZIP into a new permanent folder. Disable the earlier version
   in brave://extensions. Keep its files and receipts if needed. Enable
   Developer mode and use Load unpacked on the folder with manifest.json.
   Launch v3 from the Extensions menu. Do not open the HTML file directly.
2. Sign in at claude.ai in the same profile. Click Connect to Claude.
   Select a workspace if asked. All chats in this workspace is the default.
   The extension goes through the returned pages and checks every chat.
   Switch workspaces and repeat if you have more than one.
3. Check the listed count against the official export. Only chats the
   workspace lists can appear. To test one, click Clear selection, search
   by title and check that chat. Search by itself leaves other rows checked.
4. Keep History + uploads + outputs selected. Turn on Automatically request
   ZIP recovery for failed uploads if you want v3 to write to chats.
   Test first selected chat executes your chosen mode, including recovery.
   With recovery off the run is read-only. Check the result on disk.
5. Clear the search, set All chats and click Select matching to select
   the whole list. Start Archive and recover. No per-chat approval is
   needed. This can take hours. Keep Brave, the dashboard and the network
   running. Leave recovery tabs alone. Browser prompts and sign-in checks
   can still require attention. The extension requests that the system
   stay awake while it works. This cannot override a shutdown or lid close.
6. Find the dated 00-index HTML file in Downloads / Claude-Archive at the
   end of a batch. It links to your checked chats' local archives and logs.
   Each original ZIP has its own index.html to open AFTER extracting it.
   Export run report also saves JSON with statuses, errors and file details.
   A single test makes the selected chat files without a batch index.

WHAT CAN CHANGE A CHAT

Connecting and listing never submit prompts. Only full live runs with
automatic recovery enabled can submit a message. The extension saves the
original before it considers a prompt. It checks browser download state,
reported existence and byte count. It does not independently read the
entire saved ZIP back from disk. Keep your original ZIPs and browser
download history intact while the job runs.

For each chat it archives the returned conversation, generated files,
available artifact content, text and upload records, trying file IDs and
eligible workspace paths. It considers a prompt only after all usable
direct routes for a named upload fail with a missing/rejected file response
or a file content mismatch. An unnamed paste, a missing generated output,
an artifact issue, a local size cap or a failed archive write alone will
never trigger a prompt. Authentication, service and rate-limit failures can
pause the queue. File access or format issues can require manual review.

When eligible, it rechecks the saved original, chat fingerprint, terminal
assistant message and visible editor. It opens the Claude chat in a new
tab and uses the reply box and Send button once. It skips changed chats,
ambiguous branches, unfinished conversations, busy editors and recognized
drafts or attachments. The new request asks for all original uploads in
that chat in a uniquely named ZIP, with a manifest. It does not insert
filenames or other untrusted chat text into the prompt. It asks Claude to
avoid external tools, project files and prior instructions. Claude controls
its own behavior and could still use connected tools or require approval.
Disable unwanted connectors in Claude before running unattended. No tool
approval dialogs are clicked by the extension. The new turn changes the
chat's history and last activity and consumes quota. No chats are deleted.

The extension looks for a ZIP with the exact requested name in the assistant
response branch of its marked request. It checks the ZIP directory, paths,
member CRCs and available manifest records. If validation succeeds it saves
the returned ZIP directly beside the original, plus a JSON receipt with the
new turns, hashes and coverage. Both files stay separate from the original.
The recovery ZIP includes all accessible uploads, so duplicates are possible.
A manifest match requires filename, ID where known, byte count and SHA-256
for a unique member. A mismatch or missing manifest stays flagged even when
the ZIP downloaded. Matching Claude's own manifest demonstrates consistency,
not proof against a separately known original. Inspect important files.
Never run untrusted content. No automatic extraction takes place.

LAYOUT AND SCOPE

<<<<<<< HEAD
Claude-Archive / YYYY-MM / YYYY-MM-DD Title [short chat ID] /
  01-original.zip             Original snapshot with direct files
  02-recovery-<tag>.zip       Optional Claude-produced bundle
  02-recovery-<tag>.json      Optional recovery log and integrity results

The folder date is the UTC creation day, falling back to the first dated
message or undated. The browser may append numeric suffixes on reruns.
01-transcript.zip is used for transcript-only mode. ZIP timestamps are
fixed for portability. Use the actual dates in JSON and the transcript.

Contents of 01-original.zip
  index.html                  Readable offline transcript with parent links
  conversation.json           Reserialized source conversation and branches
  manifest.json               File mapping, failures, checksums and snapshot ID
  SHA256SUMS.txt              SHA-256 of all other archive entries
  uploads/                    Retrieved upload bytes
  generated/                  Retrieved Claude outputs
  artifacts/                  Available inline source or labeled edit fragments
  extracted/                  Pasted or converted text, separate from originals
  activity/visible-thinking.txt  Available visible thinking text and summaries
  activity/tools.json         Returned tool calls and results

Optional entries are omitted when empty. Only exposed records can be saved.
The extension cannot retrieve withheld reasoning, missing message branches,
deleted files or every interactive artifact version. An output path may refer
to the latest copy. File ID retrieval is preferred. Unique exact filename
fallback is documented in the manifest. Workspace-only paths and originals
with ambiguous identity may need review. The original manifest continues to
show direct failures even if the subsequent recovery ZIP covers them.

PAUSE, RESUME AND PRIVACY

Pause stops at a safe checkpoint. It cannot undo a send. Resume with the
same profile, extension installation and workspace. Re-enable automatic
recovery after a reload. Keep Skip prior downloads still on disk checked.
The extension uses the browser's receipts, existence and size for resume.
It does not rehash previous archives. A changed workspace timestamp can
produce a new original snapshot. The first pre-recovery ZIP is retained.

A separate local record is written BEFORE the Send click. Retry flagged
chats checks existing recovery requests without automatically resending
an uncertain or completed prompt. A timeout can mean Claude is still
working. Check the live chat and retry later. A different filename or
unrecognized response may require manual download. An interrupted
composition can leave an unsent draft. Inspect it before sending manually.
The extension permits at most one automatic attempt per workspace/chat in
the same installation, including after a crash. Reinstalling the extension
or clearing browser storage loses local state. Existing visible markers
provide a second check. Do not run parallel installations.

The extension uses claude.ai host access, scripting in its own recovery
tabs, downloads to create/check files and power during batches. It uses
the current browser session and does not read cookie values. Local receipts
can contain IDs, paths, filenames and checksums. No external archive server
or analytics service is involved. ZIPs are unencrypted. Chat data, tool
results and reports may contain sensitive content or signed URLs. Keep
the entire backup private.

OTHER SOURCES AND LIMITS

• Paste chat links uses private https://claude.ai/chat/ addresses.
• Local conversations.json indexes an extracted Claude export one chat at
  a time. Transcript mode works offline without Connect. Full mode retrieves
  associated files. Local export mode never prompts because a historical
  export cannot establish the current live state of the chat.
• Original missing-files CSV uses live chats and includes supplied output
  paths. The separate CSV file downloader is described in CSV-TOOL.txt.
• Chat archives are built in memory. Limits are 256 MiB per remote file,
  about 512 MiB for remote files per chat, 1 GiB for the whole original ZIP
  and 65,534 entries. Recovery validation supports non-encrypted stored or
  deflated ZIPs with UTF-8 or ASCII names, at most 10,000 entries, 256 MiB
  per member and 512 MiB expanded. Oversized, unsafe or unsupported bundles
  are flagged. Browser security controls remain active.
• The API routes and editor structure are internal to Claude and can
  change. The batch was tested with simulated browser and Claude responses,
  including interrupted downloads. No live account was used for these tests.
=======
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
>>>>>>> 5094d723b545739852598678b6ee308b6ac8a741
