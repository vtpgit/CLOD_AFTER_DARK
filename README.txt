CHAT ARCHIVE FOR CLAUDE • 3.2.0
Independent desktop extension for Brave, Chrome and Edge

Information wants to be free. --Stewart Brand, 1984

As AI continues to spread through your lives, you will find that controlling the models you use gradually transforms from an issue of Free Speech into an issue of Free Thought. AI will be the lens through which you see the world, not just a tool for getting things done. The fight for the ability to shape that lens yourself is nothing less than the fight for the humanity in you. --Philipp Emanuel Weidmann, 2026

UPDATE FROM VERSION 3 OR 3.1

Pause any running batch and close its dashboard. Extract this ZIP. Copy the
extension files into the same unpacked extension folder, replacing the old
extension files. Keep your downloaded backups separate. Open brave://extensions
and click Reload on Chat Archive for Claude. Verify version 3.2.0. Using the
same browser profile, installation and folder preserves recovery request
records. Old backup files stay where they are. Folder mode creates a fresh
copy and does not skip a chat just because it exists in a v3.1 ZIP.

NEW INSTALLATION

Extract the extension to a permanent folder. Open brave://extensions, enable
Developer mode and choose Load unpacked. Select the directory containing
manifest.json. Launch Chat Archive for Claude from the toolbar. Opening its
HTML files directly will not run the extension.

START A BACKUP

1. Sign in to claude.ai in the same browser profile and click Connect to
   Claude. Choose the workspace that owns the chats. The default source
   lists available chats automatically. All returned chats start selected.
   Search only filters the table. Use Clear selection and check individual
   chats if you want a subset.
2. Leave History + uploads + outputs and Timestamped backup folder selected.
3. Where available, use Choose parent folder once and grant access to a
   writable directory. A short path such as C:\Backups helps on Windows.
   This writes directly without a browser download dialog for each file.
   If this option is unavailable you can use the Downloads location.
4. For Downloads, temporarily turn off Ask where to save each file before
   downloading in brave://settings/downloads. This changes the preference
   for the whole profile. Restore it after the run. Keep browser safety
   protections enabled. Downloads mode needs to create subdirectories, so
   do not redirect individual files in a Save As window. The run pauses on
   cancellation or an unexpected directory. If browser policy requires
   prompts, Group chats into fewer ZIPs remains available.
5. Run Test first selected chat to check the output. Testing uses your
   selected mode, including recovery if you enabled it. The first test and
   the remaining chats share the same timestamped folder. Start Archive
   pending or Archive and recover. Leave the dashboard open during backup.
6. Open index.html at the root to browse the results after a batch. When a
   test covers just one of several selected chats the full index waits for
   the batch. Use Save index to make one manually. Later indexes have dated
   names to protect existing files. The dashboard shows the latest path.

FOLDER LAYOUT

The root uses local time at the start of the first test or batch. For
example, a start on 31 December 2026 at 14:05:09 creates
Claude_Export_Backup_31-12-2026-14-0509.

The root contains an HTML index and a direct subfolder for each chat.
Each subfolder name includes its creation date in UTC, a sanitized chat
title and a short identifier. The date falls back to a dated message or
“undated”. A title may be shortened for path length. The full source
record is preserved inside chat.json.

  chat.json                Original chat object plus backup metadata
  index.html               Readable offline transcript with branch links
  uploads/uploads.zip      Original upload bytes and extracted text copies
  artifacts/artifacts.zip  Generated outputs and available artifact source
  uploads/recovery-*.zip   Optional additional original uploads from Claude
  uploads/recovery-*.json  Optional recovery request, reply and checks

The main JSON is a snapshot before any automatic recovery message. It keeps
the original chat_messages array, branch IDs, available thinking blocks,
tool records and other returned fields. Its _backup field contains a list
of visible thinking summaries with message references, local paths and a
manifest. If _backup was already present, the extension prepends another
underscore to preserve the original field. Hidden or unreturned reasoning
cannot be recovered. No live rendering of interactive artifacts is promised.

Every saved record lists its archive and member. The two ZIPs each include
manifest.json and SHA256SUMS.txt even if the category is empty. Numbered
filenames keep duplicates distinct. Extracted text is clearly labeled and
is separate from original files. The artifacts ZIP distinguishes generated
outputs, inline source and available edit fragments. Missing files remain
listed in the manifest. The HTML transcript links to the relevant ZIP and
shows the item path inside it. Extract a ZIP to open its individual files.
ZIPs use the store method for portability and may be large.

PAUSE, RESUME AND NEW BACKUPS

Pause stops at a safe checkpoint. To continue on the same dashboard, start
the pending chats. To continue after closing the dashboard, use the same
installation, workspace, source and archive mode. If you used a picked
folder, choose that same parent again. Click Resume last backup, leave
Skip completed items on disk checked and start the pending chats. Enable
automatic recovery again if desired. The extension rechecks local receipts
and can reuse matching parts after an interruption. It cannot verify the
contents of a file changed outside the extension from download metadata
alone. Keep browser download history during the run.

New backup starts a separate timestamped directory on the next run. Use a
new backup for a new snapshot of changed chats. A fresh dashboard defaults
to a new run unless you choose Resume last backup. Existing files are not
overwritten. Browser or disk name conflicts may produce numbered filenames.
The current index and manifest link to the names actually saved.

RECOVERY AND ACCOUNT CHANGES

Automatic ZIP recovery starts off. It can be enabled for live full backups.
It cannot submit messages in local-export or transcript-only mode. Folder
mode first checks the four files of the original chat snapshot. Only
eligible named upload retrieval failures can trigger a message. Missing
generated files, local storage problems, unnamed text, login failures and
size limits alone do not trigger one. Browser receipts confirm reported
completion and byte count, not an independent hash of the whole disk copy.

The extension opens a private chat tab and checks the chat ID, current
branch, draft state and original snapshot. It attempts a single tagged
message that requests a ZIP of original uploads from this chat. This
changes the chat history and consumes Claude usage. Leave its tab alone.
The prompt asks Claude to avoid connectors and other chats. Claude controls
its own behavior. Disable unwanted connectors before unattended recovery.
No external tool approval dialogs are clicked.

A recovery attempt is recorded before clicking Send. If a response is
uncertain, Retry flagged chats can look for the matching reply without
automatically sending another prompt. A previous backup's receipt cannot
stand in for the new folder's recovery ZIP. The extension tries to fetch
the previous tagged response again. Review uncertain drafts or missing
responses manually. Reinstalling or clearing storage loses the local record.
Do not run multiple installations at once.

A valid matching ZIP goes into that chat's uploads folder. Its JSON log
keeps the new turns and integrity results. Entry CRCs, paths and available
manifest claims are checked. A missing manifest or mismatched files stay
flagged. These checks cannot prove identity against a separately held
original. The original chat.json remains unchanged after recovery.

OTHER MODES AND LIMITS

• The earlier grouped and per-chat ZIP layouts remain available under
  Archive contents. Their output and receipt history use the earlier
  Claude-Archive structure. Grouped output targets 100 chats or 256 MiB
  per part and saves recovery parts separately.
• Paste chat links accepts private chat addresses. Local conversations.json
  works with the extracted array from your export. Transcript mode works
  offline for local JSON. The original CSV adds chat output references.
  The standalone CSV tool is described in CSV-TOOL.txt.
• ZIPs and JSON are unencrypted. Keep the entire folder private. Do not
  run untrusted files. Only claude.ai receives network requests. The
  browser handles authentication. The extension uses downloads, scripting
  for its own recovery tabs and power to request wakefulness while running.
  Local storage and IndexedDB hold progress and recovery metadata.
• Internal Claude routes and the page interface can change. Missing or
  deleted content, unlisted chats and some interactive artifact versions
  may be unavailable. Limits include 256 MiB per remote file, about
  512 MiB in remote content per chat and a 1 GiB archive cap. Recovery
  checks cover standard store/deflate ZIPs up to 10,000 entries and
  512 MiB expanded. The extension may pause for throttling or sign-in.
• Tested with simulated browser and network responses and local filesystem
  checks. Your signed-in Brave profile was not used during development.
