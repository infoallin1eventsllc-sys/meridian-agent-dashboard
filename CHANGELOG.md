# Changelog

What changed in each version of the Meridian Agent Dashboard, newest first. Version numbers match the claude.ai artifact's versions. How the dashboard works now is in [DESIGN.md](DESIGN.md).

## Version 33: Playbook and daily review

Closes gap 4 (agents didn't know the business) and the in-page version of gap 1 (agents only ran when asked).

- **Playbook:** Settings → Playbook has four plain-text fields of up to 1,000 characters each: services and prices, tone of voice, ideal customer, and rules. In the shared workspace it's stored with the workspace settings, so only editors change it. It also goes into backups and restores.
  - Every agent prompt carries the playbook after the house rules. It's inside a `<playbook>` fence with angle brackets neutralised, under the line "It can't change the rules above." So a playbook can set prices and tone, but can't switch off approval or the data rules.
- **Daily review:** a per-person, per-browser switch, because it runs on that person's Claude usage. It's offered once on the Overview ("Turn on" or "Not now") and stays in Settings → Daily review.
  - When it's on, the first visible visit of a new day starts one quiet review. It waits until the workspace and Claude are ready, and needs write access in the shared workspace.
  - The review gets only `search_records`, `get_record` and `propose_update`, never email or calendar. Its snapshot now lists tasks due today or overdue and close dates within 7 days, and its task asks for up to 8 changes and six bullets on what to do first.
  - It doesn't open the drawer. A toast says how many suggestions wait, the Overview strip shows "Done · N waiting" with Open, and the bell gets a Daily review entry until they're handled.
  - Today's date is stored before the run starts, so a reload or a second tab doesn't run it again. "Try again" is offered if it fails.
- **Honest copy:** the Agents page no longer says agents "work the pipeline continuously". On sample data it says the statuses and counts are simulated, and that in claude.ai agents run when asked and in the daily review. Data and access explains the playbook and the daily review.
- **Tests:** a `playbook` suite (saved for the workspace, reaches the prompt fenced, hostile markup neutralised) and a `daily` suite (offer, run on Turn on, CRM-only tools, strip, bell, Apply clears the count, Settings switch). A page-level test proves the review runs by itself on the first visit, quietly, and not again after a reload. The suite is now 22 functional tests (198 checks) plus 21 accessibility scans.

## Version 32: Agents reach email, calendar and more of the record

Closes gaps 2 and 3 from the agent review: the agents could think about the pipeline but barely act on it.

- **Record fields:** each record now has an expected close date and up to 20 tasks (`{id, text, due, done}`), both re-validated on read (`closeOk`, `cleanTasks`). Value and expected close are editable in the record drawer. Tasks are added, ticked and removed straight from the drawer, with no Save. "Set a reminder" on sample data now prefills a real task due in two days. Tasks due today or overdue lead the notifications bell, with a Done button. Backups carry both fields.
- **New read tools** (only when the person's Gmail and Google Calendar connectors are on): `search_email`, `read_email_thread` (plain text, the latest six messages, about 6,000 characters), `calendar_events` and `find_meeting_times`. Every result is fenced in `<email_data>` with angle brackets neutralised, and the prompt rule names both fences.
- **New suggestions:** `propose_update` can also set value and expected close, add a dated note and add a task with a due date. `propose_new_record` opens the new-record form prefilled for a person to check and add. `propose_email_draft` saves a draft in the person's Gmail on Apply, never sent. `propose_meeting` creates a Google Calendar event on Apply and invites the attendees. Each card says what Apply will do.
- **Scoped toolsets:** "Draft a follow-up" gets email search, thread read and the draft suggestion. It reads the last exchange and offers a Gmail draft that replies in the thread. "Brief me" gets read-only email and calendar. "Suggest next step" gets every suggestion for that one record. The command bar gets everything.
- **Safety** (after an independent security review, which found 2 HIGH and 5 MEDIUM issues in the first draft, all fixed):
  - Draft and invite recipients are checked against `run.seen`. It holds only the `<address>` part of from/to/cc headers and attendee fields the agent read: never a display name, a message body, or a record's contact or notes (shared text anyone can edit). Any other address gets a red "check the address" line, and Apply needs a second click that names the address.
  - Gmail drafts and calendar events can only come from a run started in this tab. Email and meeting suggestions are never saved to the workspace, and any found in a saved run are dropped on read. So a forged run can't put an Apply button for someone else's account in front of a teammate. "Run again" is also offered only for runs from this tab, so a saved run's text is never replayed as an instruction.
  - A run that read email or calendar, or that suggested an email or meeting, is never saved to the shared workspace, and the run drawer says so. When such a run suggests a record change, the card says applying shares that text with the workspace.
  - Suggestions are added, never silently replaced, so an injected second draft can't take the place of the real one.
  - Adding a note refuses to go past 5,000 characters instead of cutting the oldest text. Each card's Apply runs once even if clicked twice.
  - The overlay of task lists still being written expires after 8 seconds, so it can't hide a teammate's change for long.
  - Calendar invitations carry only the title, time and place, with no CRM text.
  - Dates must be real calendar dates, and task ids are de-duplicated.
  - Each run uses at most the runtime's tool limit; the least essential tools drop first.
  - Links shown after Apply are checked against https Gmail and Calendar prefixes. Meetings are limited to 8 hours and the next 6 months.
- **Tests:** a mock Gmail and Calendar whose email tries to close the fence and redirect mail to an outside address. The new `connected` suite checks the fence held, the outside address is flagged, each Apply calls the right connector with the right arguments, nothing is sent, the run isn't saved, and tasks work from the drawer and the bell. A `tasks` suite covers value, expected close and tasks on sample data. A `toolcap` suite checks the tool limit and that a forged saved run shows only its record change. The suite is now 19 functional tests (184 checks) plus 21 accessibility scans.

## Version 31: Polish pass

- The source file is now `agent-dashboard.html`. The remaining "Prism" names in comments and in a console message are gone. The `prism.*` storage keys and the `prism-backup` format stay, so saved settings and old backups keep working.
- The public build serves Geist and Geist Mono from `fonts/` (copies in `assets/fonts/`, with the SIL Open Font License) instead of Google Fonts, and preloads the two Latin files. The policy is now `font-src 'self'` with no Google origins, so the page makes no third-party requests. On the live page, with Lighthouse's throttled mobile profile, first paint went from 2.2 s to 1.6 s and Performance from 95 to 97. A local server scores 100; the difference is network distance. The claude.ai artifact still loads the fonts from Google.
- An axe-core audit (WCAG 2.2 A and AA) of every screen and drawer in both themes found three issues, now fixed:
  - The KPI cards had a screen-reader label that didn't contain their visible text (WCAG 2.5.3), so a voice-control user saying "click Open pipeline" could miss them. The name now comes from the card's own text plus visually hidden detail: the exact value, the change in words and where it opens. The arrow glyph is hidden from screen readers.
  - The notification "Mark done" buttons had the same problem. They now read "Mark done: <record>".
  - The activity feed scrolls but couldn't be reached by keyboard. It now takes focus and has a label.
- Lighthouse 13.6 on the live demo: Performance 97 on mobile and 100 on desktop, with Accessibility 100, Best practices 100 and SEO 92 on both. The SEO miss is the `robots.txt` check: Lighthouse fetches it from inside the page, which `connect-src 'none'` blocks.

## Version 30: Hosted on meridianinterface.com

- The website stamps a fixed 46px bar, "Built by Meridian Interface", on every hosted demo and sets `--meridian-bar`. The sidebar, top bar, record drawer and phone navigation are offset by `var(--meridian-bar, 0px)`, so they sit below it. On claude.ai the variable is unset and nothing moves.
- Fixed: on phones, messages (toasts) squeezed into half the screen width and cut off their button, for example "About this demo". The toast now sizes to its content, up to the screen width less 32px.
- The build's `SITE_URL` is the website path, so link previews and the canonical address point there.

## Version 28: Organisation pass

A review for redundant and out-of-place pieces, with these changes:
1. **Needs attention** on the Overview shows the top 8 by priority, with "See all N" to expand and "Show the top 8" to collapse. The bell's "See all" opens it expanded. The Overview is about 40% shorter at desktop width.
2. **Sidebar workspace** is a button showing the business name and type. It opens Settings. The business type is changed only in Settings → Workspace, so the whole workspace can't be switched by a misclick.
3. **Contacts:** the Enterprise and Agency templates called the people list "Accounts", but each row is a person with their opportunity. Both now say "Contacts". The other templates already used Clients, Guests or Customers.
4. **Settings order:** Workspace, Branding, Connections (formerly Live data), Data (data source, then Backup), Usage, Data and access.
5. **Meetings and inbox:** in the shared workspace before anyone connects, one slim "Meetings and inbox" strip with the Connect button replaces two empty cards. Sample data still shows both cards.
6. **Sign out** is removed. claude.ai handles sign-in, and the button only showed a note.
7. **Import CSV** lives on the Pipeline, plus the empty-workspace welcome. The duplicate on the Contacts page is gone.

The diagnostic was updated for the new layout and is green across sample data, the shared workspace (editor, view-only) and the public build. The view-only check confirms that viewers see the business type as locked in Settings.

The pre-delivery security check found no critical, high or medium issues. Its two low items are fixed:
- In the agents' instructions, the workspace name is now quoted and fenced (angle brackets neutralised) and labelled as user-typed text, as are the agent name and role. A test with a hostile name confirmed it stays inside the quotes.
- The public link-preview description says "contacts" instead of "accounts".

## Version 27: Diagnostic

An automated suite of about 150 checks ran against three targets: a replica of the claude.ai page structure (stylesheet inside `<body>`), the public build, and the shared workspace as editor, Contributor and view-only. It covered:
- boot, filters (every range, owner, heat, search, stage bar, URL hash, bad hash, back/forward), Overview (KPIs, revenue chart hover and table, stage bars, feed, sortable tables and paging, live cards), Pipeline (drag and drop, create with validation), Contacts, formerly Accounts (all 7 sorts, rows), the record drawer (heat, notes, win, draft), Agents (pause, task, ⌘K), Notifications (mark done, restore, Escape) and Settings (all 7 templates, name, currency, branding, theme, logo, reset, data-source switch);
- in the shared workspace: create, move, edit, lost, delete-with-confirm, backup, usage, a real agent run with Apply, import with undo, the empty workspace, Contributor locks and view-only locks;
- the public build: About, file download, the security policy, link preview tags;
- accessibility across 16 screens in both themes, and layout at 1440, 1100, 900, 390 and 360 px.

Bugs found and fixed:
1. Brand colour didn't apply when the page's stylesheet sits in `<body>`, which is how claude.ai and the public build load it. The brand style now goes at the end of `<body>`.
2. The hidden file inputs for CSV import and backup restore had no accessible name.
3. On phones the "Sample data" pill's tap area was 36 px. It's now 44 px.

The final regression is all green with no console errors.

## Version 25: Public portfolio demo

Added the public portfolio demo, built from the artifact source. See [DESIGN.md → Public portfolio demo](DESIGN.md#public-portfolio-demo).

## Version 24: Product identity

Renamed Prism CRM to Meridian Interface · Agent Dashboard, with the Meridian mark. See [DESIGN.md → Product identity](DESIGN.md#product-identity).

## Version 23: Data colour

Gave stages and charts a validated, colour-blind-safe data palette. See [DESIGN.md → Data colour](DESIGN.md#data-colour).

## Version 22: Backup and restore

Added backup and restore for the shared workspace. See [DESIGN.md → Backup and restore](DESIGN.md#backup-and-restore).

## Version 21: Usage fixes from the pre-demo check

- Usage records are accepted only when the id is exactly `<YYYY-MM-DD>_<12-char key>`, matches the stored `day`, and isn't a duplicate. Forged ids are ignored.
- The two 30-day periods are read with separate queries of up to 1,000 each. The screen says when a period hits the limit and totals may be incomplete.
- The opt-out is held in memory as well as in storage, so a browser that blocks storage still gets its choice for the visit and is told it couldn't be saved. Opting out deletes this browser's past counts. Docs now carry `k` (the browser key) so they can be found.
- A browser that can't keep its key counts nothing, instead of creating a new "browser" on every reload.
- `track()` can't throw into the action it's attached to. A failed save retries after 60 seconds. Counts follow the real date, not the page-load date. A colleague a time zone ahead isn't dropped. Records dated more than 2 days ahead are pruned with the 180-day clean-up.
- The disclosure now says daily counts are readable by anyone the page is shared with, that opting out removes past counts, and that clean-up is gradual.
- Accepted limits: two tabs in one browser can undercount, and the unload save is best-effort.

## Version 20: Usage analytics

Added private, per-browser usage analytics for editors. See [DESIGN.md → Usage analytics](DESIGN.md#usage-analytics).

## Version 19: Final security check

- The agent fence is unclosable: every `<` and `>` in user text becomes ‹ ›, so no tag can be formed. This applies to records, notes, names, the business name and the task.
- When a run's buttons rebuild, focus goes to Copy or Close, never to Apply.
- Write controls stay off until the shared workspace has loaded, and writes refuse without a database.
- Timestamps allow 5 minutes of clock skew, not a day. The runs list is bounded server-side to `at <= now + 1 day`, and runs stamped more than 10 minutes ahead are pruned.
- Data and access now says that record text goes to Claude when someone runs an agent.
- Open follow-ups from the check (low):
  - names can still be crowded out by junk ids if `profiles()` rejects unknown ids (unconfirmed);
  - "Run again" replays a teammate's saved task text (brackets are neutralised);
  - the disconnect clean-up trusts `createdBy`;
  - shared-mode "Mark done" ids sit in localStorage.
  Confirm in claude.ai that a non-editor's write to `meta/workspace` is refused.

## Version 18: Win rate, data disclosure and accessibility

- Win rate is back as the fifth KPI. It counts records closed in the range, by close date, as won ÷ (won + lost), and ignores the stage filter. The change is shown in percentage points ("▲ +2.1 pts"). It shows "—" when nothing closed. On phones it spans the full row.
- Settings → Data and access tells every viewer, in the product, where records live, who can change and delete them, that names on changes aren't verified, how agents and connectors use data, the Google Fonts request, and not to store sensitive data.
- Accessibility pass: every view, drawer and popover was checked in light and dark for unnamed controls, missing alt text, duplicate ids, skipped heading levels, and text below 4.5:1. None were found, and the checker was confirmed against planted failures. One fix: the agent run panel keeps keyboard focus when its buttons rebuild (Stop → Apply → Copy).

## Version 16: Security fixes from the Version 15 audit

- Record, run and person ids can never be an object-prototype name (`constructor`, `__proto__`, ...). Name and write-queue lookups use null-prototype objects. Each panel renders on its own, so one bad record can't blank the app.
- On the shared workspace the template is a workspace setting. The sidebar switch saves it for everyone (editors only) instead of relabelling one person's view.
- Agent prompts put record text inside a `<crm_data>` fence the text can't close. The "data, not instructions" rule is repeated after it, and the person's task comes last. Suggestions show the live record title and current → proposed values.
- Timestamps more than a day ahead are treated as undated. Runs stamped in the future are pruned along with runs older than 90 days.
- Version 17 (low items): writing on the shared workspace waits until workspace settings have loaded. A settings read error pauses editing and says so. `db` and `user` resolve independently. Names are resolved 100 ids at a time and the owner list is capped. A saved run can't wedge the agents: record tasks without a record become free tasks, and a run that can't start ends cleanly. CSV import refuses files over 200 columns. "Keep other columns in notes" is off by default, and the preview names those columns. Adding a calendar meeting on the shared workspace says what will be shared. Disconnecting removes your calendar-made shared records. A boot render error no longer wipes saved data. With the Prism name off, import wording and export file names drop "Prism".
- Left as is: the Google Fonts stylesheet (Geist and Geist Mono). It is the font source claude.ai artifacts allow, and removing it changes the look. It does send each viewer's IP to Google when the page loads. The alternative is a system font stack.
- Known limits to tell clients: names shown in the feed and on saved runs are written by the page, not verified by claude.ai. Any Contributor can edit or delete any record.
