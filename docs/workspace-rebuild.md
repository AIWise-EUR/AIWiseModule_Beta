# Workspace rebuild — 2026-12-11

The owner authorised starting the rebuild after the review of `1078ff5`, requested
recoverability before changes, and selected **AI-Wise Workspace** as the name.
Decisions 25–43 in `workspace-remodel-direction.md` are the target; the earlier
personal-draft/proposal/administrator-approval demonstration is not the target.

## Status

| Step | State |
| --- | --- |
| New workspace tutorial | Each guide example opens its practice action on the sample. WebKit and Chromium check live editing. Team saves and final review are simulated in memory. |
| Control pad | One screen-centered row aligned with the header controls or at the bottom, one column at either side. Versions opens wording or layout. |
| Preserve starting point | Complete: GitHub annotated tag and verified full local Git bundle |
| Name | AI-Wise Workspace for the whole; the place where Beta is previewed and commented on is **AI-Wise Preview** (owner, 2026-12-11: “그건 프리뷰로 해줘”), where the first renaming had given it the Workspace's own name |
| Sidebar and account entry | Editor palette, responsive navigation and direct sign-in and registration choices. Authentication and role checks are unchanged. |
| Workspace home | Daily AI update lists and all-member filtering. Account opens directly while My page is paused. Course Profiler hidden from home and navigation. Course maps and reviewer access remain separate. |
| [Drag and resize boxes](#drag-and-resize-boxes) | Deferred for the next update. No implementation started. |
| Editor release checks | Two-member page saves across all Editor routes and concurrent wording writes, two-browser handoff, random structure checks across all routes, C2 card histories, two shuffled rewrites per field across all routes and six interaction suites on CI branches and development. See [Editor release checks](#editor-release-checks). |
| Editor popup | Formatted paragraphs in one field, explicit team Save, local recovery status, Cancel and close confirmation |
| Editor integration | Chapter drafts open in Editor. Chapter options and star previews installed for team members. Page wording stays separate (decision 45). |
| Home page | The module's first page (`common/lobby.html`) is a page of the Editor: wording options, stars and team layouts in English. Awaits two Edge Function deployments and owner SQL ([setup note](../supabase/HOME_PAGE_SETUP.md)). Dutch wording closed. |
| Editor controls | Folding toolbar and compact editing timer with help and snooze choices |
| AI Dock, first version | On `development` since 2026-12-17; not yet tried with a signed-in account. Wording goes to a member's own AI and back by copy and paste; [record](#2026-12-17--ai-dock-first-version-claude). Trial for C2 English: an AI fills in a file on the branch `ai-fill`; [record](#2026-12-17--ai-dock-filling-in-on-github-claude) |
| Browser recovery foundation | Source conflicts offer archive or discard for the affected chapter and language in `workspace/editor.html`. |
| Shared options, immutable revisions, team saves | Installed 2026-12-12, permissions checked; two-account live verification pending |
| Block editing keys, expiry/revocation and recovery as unstarred options | Installed and verified. Two isolated browser profiles tested against disposable PostgreSQL. |
| Item options, shared stars and cross-language notices | Wording and team layout options installed. Independent stars verified. Unified page versions await owner SQL. Structural publication and cross-language notices remain separate work. |
| Closing, immutable publication snapshot, archive and summary | Review & publish connects chapter requests, wording selection, Beta review and the existing site-wide release. Verified with disposable data. No student release performed. |
| Review sheet in AI-Wise Preview | On branch `review-chunks` (2026-12-25), not pushed. “Review changes” opens a wide sheet: changes grouped by page, before beside after, one button checks a page. The side panel is unchanged. No SQL: each item is still checked by its own request. 82 test files pass; walked through in Chrome with sample data, not with a signed-in account. |

## Restore points

- Source baseline: `1078ff510f6db5caef676ff4189e5e357e0292bf`.
- Remote tag: `backup/pre-workspace-rebuild-2026-12-11`.
- Local bundle: `aiwise-pre-rebuild-2026-12-11.bundle`, outside the checkout, in the
  `backups` folder beside Codex's working copy
  (`~/.codex/.chatgpt-projects/…/backups/`), not beside `Desktop/AIWiseModule_Beta`.
  `git bundle verify` passed and reports a complete history.
- To inspect the original without disturbing work, clone the bundle into a new
  directory and check out the backup tag. To roll the deployed branch back, make a
  reviewed revert commit on `development`; do not force-push or reset others' work.
- This is a code/history backup, **not a database backup**. No database, Edge
  Function or published content was changed in this foundation step. Before the
  server phase, capture and verify a database backup separately.

## First working slice

`workspace/editor.html` reuses the Lab editing surface but does not load
`together.js` or fabricate colleagues or sample options. The original Lab stays
available and keeps its no-storage behavior. The new page is explicitly labelled
an editor preview, with browser-only recovery, not shared or published storage.

`workspace/recovery-session.js` stores a versioned recovery envelope with language
visits, operations, formatting scopes, bookmarks, structural options and baseline
fingerprints. Closing the editing window, refreshing or reopening the same browser
restores these. Undo begins a new history after reopening; recovery snapshots are
not presented as a server version archive. Both languages are retained separately.

The controller uses an exclusive browser lock to keep a second tab from overwriting
the first, compares the stored envelope before writing, flushes on visibility and
page lifecycle changes, and reports storage failures rather than claiming success.
Unsaved work can be exported and imported; imports validate the envelope and archive current work before replacing the active copy. Archive/restart retains the prior recovery copy;
restoring a browser archive first retains the current copy. Source fingerprints
are checked before replay; changed source or malformed recovery is preserved and
blocked, never silently applied to a different part or replaced by a blank state.
Mixed cached editor files fail closed if the required recovery bridge is absent.

Browser storage is tied to this browser profile and origin, can be cleared by its
owner, and does not travel to another device or account. This is a foundation for
unsaved recovery (decisions 28, 38 and 43), not a replacement for shared team saves.
Automatic reopening in this preview is not the final post-key-loss workflow: once
shared keys exist, recovery must offer a new **unstarred** option or discard, per
item, and must not overwrite the shared choice (decision 43).

The two review defects are addressed: choosing an arrangement no longer clears
unrelated Undo history, and the student-site column gets titles from the original
model rather than the edited DOM.

Follow-up (Claude, 2026-12-11): keeping Undo across a change of option left the star
on the option that Undo had just taken off the page. The star now follows the page:
after any change it sits on the option whose arrangement the row has, in the Lab and
in this editor alike (`lab/options.js`, `lab-3`).

Follow-up (Claude, 2026-12-11, at the owner's word): archived recovery copies can be
deleted from the Recovery archive, one at a time, after a second press. The editor
stays open without sign-in for now (“일단 그대로 두고”); accounts come next.

## Server phase boundary

Reuse existing account/team membership and publishing integrations; do not store
new operation snapshots in the older draft tables merely because they already
exist. Introduce stable item/block identity and revisioned options with an explicit
language/scope boundary; Common options and stars are shared across bachelors.
Every overwrite retains the prior revision. A block key needs server-side expiry,
owner checks and a revocation token; client-only timers cannot enforce exclusivity.

Before implementing closing, choose an immutable set of option revisions and
recheck every selected revision/star against the closing baseline. Publish the
validated snapshot atomically across affected courses; do not collect mutable
rows one by one during publication. The source IDs and inserted-item ordering
must survive publishing and renumbering independently of display numbers.

SQL and Edge Functions are applied by the owner per `AGENTS.md`; prepare a tested
installer, setup status capability and exact rollback/verification instructions
before requesting that step. There is no server migration to apply in this phase.

## Validation

All 70 repository test files passed. All four existing Lab Chrome suites and the new recovery suite passed. Browser scenarios cover reopen, EN/NL separation,
structural options, two tabs, quota failure, export, archive restore and source
mismatch. The existing Lab suites cover compatibility with the original preview.

## 2026-12-12 — wording storage preparation

Latest `development` (14f05cb) incorporated, including the arrangement-star Undo fix. Complete Git bundle verified at `../backups/aiwise-pre-wording-2026-12-12.bundle`. This is code only; a live DB backup must still be confirmed by the owner before applying SQL. Live metadata was inspected read-only.

[Owner setup](../supabase/WORDING_SETUP.md): additive private storage, membership-gated RPC, immutable wording revisions, optimistic item versions, idempotent requests, per-language Common/bachelor stars. New editor offers explicit team wording saves and refresh; existing local recovery remains separate. No live SQL, account change, publication or lock deployment was performed.

Validation: the new disposable PostgreSQL test passed (including installer rerun, revoked/pending/anonymous access, stale versions, language/scope separation and immutable history); mock-RPC Chrome flow passed (save, overwrite, star, conflict, SQL missing). Repository checks passed. Live writes were not exercised.


## 2026-12-12 — block editing keys

The owner installed wording options. The read-only live check passed 10/10.
The next installer adds timed server leases by source block and locale, including
embedded bachelor fields, guarded saves, independent stars and admin revocation.
The editor keeps unsaved wording locally after release and limits recovered items
to new unstarred options or discard. Until installation the previous editor
contract remains available. Actual two-account verification is pending.

## 2026-12-12 — wording closing and archive

[Setup](../supabase/WORDING_SETUP.md) adds a single review candidate over
the existing release pipeline, keyed by language and bachelor with Common shared.
Only final approval creates an archive. Late team edits and Beta changes invalidate
the candidate. Publication remains site-wide. Structural drafts remain local.
Tests cover preparation, cancellation, late changes, approval, archive, restore
permissions and the browser review. Live two-account verification is deferred to
the owner's combined final check.

### 2026-12-12 · Team layouts

[Owner setup](../supabase/ARRANGEMENTS_SETUP.md) adds immutable chapter and
language options and a team star. The editor saves structural actions and
plain Common wording on new items. Loading is explicit and undoable. Row
comparisons remain browser-local. Structural closing and publication remain
future work. Owner SQL and combined live verification pending.

### 2026-12-12 · Dashboard

The starting point is commit `e075bdc`, tag `backup/pre-dashboard-2026-12-12`.
A full Git bundle was verified in the adjacent backups directory as
`aiwise-pre-dashboard-2026-12-12.bundle`. This backup covers repository files.
The dashboard puts editing, closing and review first, retains the original
management destinations and groups published course links in a disclosure.
The hidden campus supplies the separate course maps in courses.js.
Account and review gates are unchanged. No SQL or student deployment is required.

### 2026-12-12 · Review of the server work (Claude)

Read the four installers, ran them on a temporary database and probed the live
project without signing in. Found and fixed two defects:

- Moving a star raised the item version, so the key holder's next save was refused.
  The star now has its own counter (`star_version`).
- Running `WORDING_OPTIONS_SETUP.sql` again handed saving to the writer without keys,
  and a rerun of the keys installer after it left closed items unfiltered while Setup
  status showed everything installed. The three installers are now one,
  [WORDING_SETUP.sql](../supabase/WORDING_SETUP.sql), safe to run again; Setup status
  checks `installer` and the closing `overlay`.

**Owner SQL pending:** apply `WORDING_SETUP.sql` (the live database still has the three
earlier installers) and `ARRANGEMENTS_SETUP.sql` (not on the live database:
`workspace_arrangement` is missing). Until the first is applied Setup status shows
"An earlier installer is in place"; saving keeps working as before.

Not changed, for the owner to decide: a closing covers one bachelor and one language,
one prepared closing at a time (decision 40 reads as one publication for everything);
the server does not check the source hash when a closing is prepared, only the closing
screen does; one key covers a block across bachelors; earlier revisions of an option
are kept but cannot be read; a prepared closing rides along with any Publish and, once
stale, blocks every Publish until cancelled.

### 2026-12-12 · Sidebar and account entry

The shared sidebar and account dialog use the dashboard palette on Workspace
and Course Profiler. The entry screen opens sign-in and registration separately.
Invitation and confirmation pages use the same account styles. The dashboard
destinations, Supabase authentication and student site are unchanged.
The previous dashboard release is `ec079bf`. The sidebar and sign-in changes require no new SQL.

### 2026-12-12 · Editor Home button and loading screen (Claude)

The editor banner starts with a dark Home button to the Workspace dashboard; the
"Workspace home" link at the end of the row is gone. While the module page loads
(first open, course, language or chapter change) the Erasmus logo is written over
the empty frame and repeats until the page is ready. A load that finishes within
0.8 seconds shows no logo.

`workspace/loading-screen.js` cuts `common/assets/erasmus-logo.png` into short
pieces along the pen's way and changes only their opacity, so the writing stays
smooth while the page is busy loading. The logo is 180px wide, which keeps the
image sharp on dense screens. Styles are in `workspace/editor-shell.css`. It
follows the frame's existing `data-loading` mark, so `lab/` is unchanged. With
reduced motion the logo shows without movement. No SQL.

### 2026-12-12 · Popup saves

The editor alone loads popup-save.js. Cancel restores the opening draft,
including local wording and style changes made before opening. The close
button and Escape offer to save, keep locally, discard or continue editing
when changes are present. Other navigation keeps browser recovery.
Save opens the existing wording choices for each edited part in order.
Each confirmed save commits independently. New options start unstarred,
and overwriting preserves the existing star. A failed save retains local
edits. Added parts use the full chapter layout dialog. Formatting and local
scope changes remain browser-only. No SQL or student site change.

### 2026-12-12 · Editor space and inline wording

The editor toolbar folds to a return tab. Recovery actions live in a menu
and the status button shows both local recovery and team wording details.
The editing timer starts compact. It expands beside the horizontal dock and
below the vertical dock. The last five minutes reveal the warning even when
collapsed. The server's editing rules and duration choices are unchanged.

Workspace joins the text runs in a paragraph into one plain-text editing
surface with styled spans. The team save still sends the original number
of strings. Source spacing at the edges of these fields is template-owned.
New formatting is local. The standalone Lab keeps its old fields.
No SQL or student site changes.

### 2026-12-12 · Unified editor entry

Before the navigation change, verified a complete local Git bundle at
`../backups/pre-editor-integration-04f8c67.bundle` (HEAD `04f8c67`).
This backs up tracked code and its history only. Browser storage and team
records are unchanged.

Home opens the recovered editing view. The sidebar offers C1–C3 and each
registered course opens C2 for its full bachelor.course ID. Shortcuts consume
`launch=1` after restoring both languages. An unavailable course stops the
launch to avoid editing a different course during a deployment.

Course Profiler Manager is hidden from the primary menus. The teacher's
Course Profiler remains, as do the prompt and activity links. The previous
Studio routes are still used for existing drafts and Control Tower requests.
Tools in the editor links to the system map, interface wording and prior
chapter forms. Complex examples open their specific form in another tab.
These forms still use their own draft and submission process. No conversion
to wording options, SQL changes or student publication in this step.

### 2026-12-12 · Chapter fields in the Editor

The verified local backup is `../backups/pre-editor-fields-a759012.bundle`.
The starting commit is `a759012`. Revert the integration commit to restore
the previous launchers. Draft keys and record formats are unchanged.

Tools opens bachelor examples, shared text and navigation, and the system
map without leaving the current editing session. A complex example in the
wording popup opens its specific slot. A same-origin frame isolates the
existing chapter renderer and administrator checks from the parent editor.
On narrow screens Preview and Edit fields switch between the two panes.

Save draft persists a browser copy. Send for review uses the existing
chapter submission flow. These changes do not migrate drafts into team
options or change the approval process, database or published site.

The repository suite passed. Browser tests with simulated accounts and
server responses covered chapter fields, shared courses, wording options
and recovery. The field test covers English and Dutch, restoring a C2
draft in catalog order, cross-tab conflicts, cancelled edits, access
rechecks, a narrow screen and a simulated map submission. No review
request was written to the live database.

### 2026-12-12 · Review of the editor integration (Claude)

Reviewed `04f8c67`, `a759012` and `fcbe6d9`: repository tests and eleven browser
checks pass, and the launch links, chapter fields, joined paragraph field, folding
toolbar and status menu were tried by hand. Key timers and team saves were not
tried against the live database. Three small fixes, no SQL:

- A shortcut to a course that is not deployed no longer ends in an empty page. The
  last view opens in Read mode with the reason, the course menu works, and the
  address keeps the shortcut so a reload tries again.
- In a joined paragraph the space between two styled runs cannot be deleted with
  the caret. It belongs to the template and stays on the page, so the field no
  longer shows words joined that the page keeps apart.
- The folded toolbar keeps a 24px strip for its return tab, so the tab does not
  lie over the module page.

Left for the owner: the same sentence can be changed by two routes (chapter fields
through Control Tower, wording options through closing) and neither knows about
the other.

### 2026-12-12 · Team chapter options

Starting point `fc34486` is preserved in the verified local bundle
`../backups/pre-team-fields-fc34486.bundle`. This backs up Git history only.
The [owner setup](../supabase/CHAPTER_OPTIONS_SETUP.md) is pending.

Administrators can explicitly share an existing saved chapter from its field
panel. Each save makes a named, immutable option for a chapter, scope and
language. A separate star selects the team preview. Browser copies, recovery
archives and review metadata are excluded. Existing local drafts win on
entry. Loading another option is an edit which the user must save or discard.
The local save backs up the previous draft when replacing it this way.

Decision 45 resolves the overlap identified above. Double-click a sentence
on the page for wording options. Tools → Navigation & labels now omits
ordinary page text. Bachelor examples excludes plain titles and prompt
pairs edited on the page. The system map keeps its own fields. The new RPC
rejects changes to page wording. Previous Studio routes remain available.
In the Editor, earlier drafts with changed page text must be separated
before sharing or sending for review. Team options shows those changes.
The user can copy them into the wording editor. Save draft backs up the
original, and discarding the separation leaves the original in place.

Refresh team preview displays matching navigation labels and complex
examples alongside the independent wording stars. Check the full layout,
formatting and map in the chapter panel. Control Tower approval and the
wording archive remain separate. No live SQL or student site change.
The pre-integration Git backup is `../backups/pre-chapter-options-c9d7870.bundle`.
The browser tests use two isolated profiles and a disposable PostgreSQL
database. They do not verify the live Supabase project.

Rollback by reverting the UI change and disabling the two new functions
as described in the setup note. Keep the private event history intact.

### 2026-12-13 · Team members use the Tools panels (Claude)

Decision 44: the chapter panels under Tools (Navigation & labels, Bachelor examples,
System map) and their Team options were open to administrators only. Now every
active team member opens them, edits, saves a browser draft, saves and loads team
chapter options and moves their star. Sending a chapter for review stays with
administrators: Control Tower submission and approval are unchanged.

- `workspace/field-editor.js` no longer asks for the administrator role.
- `supabase/CHAPTER_OPTIONS_SETUP.sql` drops the administrator check and reports
  `members: 1`. **Owner: run it again.** Until then Setup status shows an earlier
  installer and a team member sees "Administrator required" in Team options.
- Checked with a simulated team member in the field editor and chapter options
  browser checks and in the database test. Not tried with a real member account on
  the live project.

### 2026-12-13 · Review & publish

The verified Git bundle `../backups/pre-review-4039cd1.bundle` contains the
development history before this change. Revert this integration commit to
restore the previous UI. No SQL, Edge Function or student files changed.

- The editor passes the course, page and language into the administrator
  review. Returning from the approval queue refreshes the overview. The
  archive remains available to team members.
- View chapters lists pending team requests site-wide and opens the existing
  field forms for the selected language and bachelor. Use Save draft and Send
  for review, then review the submission in Control Tower. Approval updates
  Beta. Pending requests, browser drafts and team layouts stay out of a release.
- Wording choices cover C1–C3 for the selected bachelor and language,
  including Common. Staging shows the prepared summary and preview. A later
  edit invalidates the prepared selection. Cancel it to review again.
- Final review opens the site-wide publication page with the reviewed content
  fingerprint. Immediately before approval the client compares content,
  review marks and open memo count again. The existing database transaction
  enforces candidate freshness and the wording closing check. Review marks
  and memo counts are advisory and are checked in the browser.

Read-only checks confirmed the member-enabled chapter installer, the closing
overlay and archive trigger. All ten live checks passed. The browser tests
exercise admin and member views, chapter requests, changed stars, responsive
layout, cancellation and recovery against local fixtures. The release tests
also cover changed reviews and account changes before final confirmation.
No production approval or publication was used for testing.

## 2026-12-13 · Independent layout and chapter stars (Codex)

A local Git bundle preserves the code at `7c22ad2`. The owner should check a
recent database backup, run the current [layout](../supabase/ARRANGEMENTS_SETUP.md)
and [chapter](../supabase/CHAPTER_OPTIONS_SETUP.md) installers and reload open
editors. Both checks are in Setup status under Editing features.

Saving an immutable option checks only the save version. Moving or clearing
the star checks only the star version. A second writer changing the same
thing must still refresh. Source checks, review and publication are unchanged.
The previous event number becomes the initial save version. The sum of both
counters orders the event history. Keep the upgraded functions during a UI
rollback.

Verified with the repository suite, two browser profiles and a temporary
database upgraded from the previous installers with saved and starred options.
Running the installers again preserved the new and existing records.
Live verification follows owner installation.

## 2026-12-13 · Page versions (Codex)

Verified the previous star upgrade against the live function bodies and ten
live checks. Created and verified the local pre-page-versions-bdaf259 Git
bundle before this change. Both old event tables were empty at inspection.

A page version references the immutable layout and each included field copy.
One PostgreSQL transaction validates everything and records the version.
The team star points to one version per chapter and language. Saving and
starring use independent counters with request replay protection. A version
inherits unchanged fields from its selected parent. Examples remain scoped
to a bachelor. The map uses its own page. Page wording stays independent.

This design keeps the existing layout replay and chapter validation. It
avoids reconstructing every version from a sequence of team edits. See
[PostgreSQL transactions](https://www.postgresql.org/docs/current/tutorial-transactions.html),
[Contentful versioning](https://www.contentful.com/help/faq/versioning/) and
[Microsoft's event sourcing tradeoffs](https://learn.microsoft.com/en-us/azure/architecture/patterns/event-sourcing).

The page dialog can include selected browser drafts. The field form can
save its own draft and the current layout together. Loading the whole page
changes the editor preview and supports Undo. Loading fields in a form
remains a local edit. Release review reads the same star. Existing chapter
approval and the exclusion of layout operations from publication still apply.

Disposable database tests cover importing old stars, failed saves, retries,
permissions, concurrency and repeat installation. Browser tests cover combined
loading, Undo and Redo, recovery, field editing and release review. The owner
runs [the new installer](../supabase/PAGE_VERSIONS_SETUP.md) before live verification.

## 2026-12-13 · The home page joins the Editor (Claude)

Owner: "맨 첫 로비페이지 … 그부분도 편집할 수 있어야 돼", for "문장과 카드 글자, 그리고
레이아웃도 가능하다면". Until now the text of `common/lobby.html` was written in the
file, its Dutch in `common/lobby-language.js`, and the student site's copy was kept
by hand in `AIWise-EUR/AI-Wise`.

The page is now Common content with the page name `home`, beside C1–C3 and the
system map.

- **Page.** `lobby.html` is cut into ten blocks (opening, tutorial link, the label
  over the cards, three cards, video title, video fallback, last-updated line,
  footer) by giving its parts `section` elements; `data-blocks` on the card grid
  makes each card a block. It looks the same. It loads the content scripts and shows
  approved text when there is any; with none it shows what the file says.
- **Editor.** `lab/group-model.js` lists Home first. Map → Home, or
  `editor.html?page=home`. A double-click on a card text edits it and does not follow
  the card's link. Card tag, title, description, footer and button are separate items.
  A course name inside a sentence is filled in by the page and is not part of the
  wording, so the sentence shows as the text before and after it.
- **Server.** `supabase/HOME_PAGE_SETUP.sql` (new) and the wording, layout and
  page versions installers accept `home`. A page version of the home page holds a
  layout and no fields; `PAGE_VERSIONS_SETUP.sql` is run after
  `ARRANGEMENTS_SETUP.sql`, which would otherwise reopen the earlier endpoint. Order and limits are in
  [the setup note](../supabase/HOME_PAGE_SETUP.md).
- **Publication.** Wording chosen at closing is approved into Beta as for a chapter.
  `aiwise-release` then writes `lobby.html` and `lobby-language.js` to the student
  site (thirteen files instead of eleven); a version without a home row still writes
  eleven. `github-publish` accepts `common/home`.
- **Studio list unchanged.** `AIWiseCommonContent.chapters` still names the four
  pages Content Studio edits; `pages` adds `home`. A cached Studio script beside the
  new content script therefore keeps working.

Limits, each said to the person where it applies:

- Dutch wording on the home page cannot be shared. The Dutch page has no approved
  copy to close against, and one option saved there would stop every Dutch closing.
  The server refuses it and the Editor says so. The Dutch page keeps its own Dutch,
  also after English is approved. Open: a first approval route for Dutch.
- No text formatting or added boxes on the home page.
- Team layouts are Editor previews, as on C1–C3.
- Page title, image descriptions and the two arrow icons have no panel yet: Tools
  hides Navigation & labels and Bachelor examples on Home.

Anyone who changes `common/lobby.html` must run
`node pipelines/build-orientation-schema.cjs` (publishing compares the file's hash),
and must keep the ten blocks and their fields: the stored source text and every
approved copy are matched to them field by field.

Checked: `supabase/tests/home_page.cjs` installs on a temporary database and goes
from a team member's saved wording through closing and release approval to the
approved Beta row; `workspace/tests/home-page.browser.cjs` covers the page with and
without approved text, the Dutch page, a mismatching copy, the Editor's items, a
double-click and a team save; release and worker tests cover thirteen and eleven
files. Not checked: anything on the live project. Nothing was installed or
deployed, and no student release was made.

- 2026-12-14 (Codex) Hid Course Profiler from Workspace tools, the shared
  sidebar, recent pages and the home guide. Direct access and saved profiles remain available.

- 2026-12-14 (Codex) Added hover and keyboard descriptions to Tools. Discard
  and load latest requires confirmation, checks the active browser copy and
  editor lock, then reopens the current course, chapter and language. It clears
  the whole active recovery session across languages and chapters. Existing
  archives and team records are untouched. Archive and start fresh remains available.

- 2026-12-14 (Codex) Supersedes the whole-session restart above. When a
  source changes, a dialog shows the chapter and language automatically.
  Resume editing reopens it after Cancel. Both choices reset the current
  language’s local chapter operations, scope selections and layout options.
  Shared edits are shared across courses. Other Bachelor-specific edits,
  other chapters and languages, bookmarks and team records survive.
  Archive keeps the original complete session for recovery. Unreadable copies
  can only be archived as a whole. Verified in Chromium and recovery unit tests.

- 2026-12-14 (Codex) Show edits in Edit mode marks visible parts with saved
  team wording options. Open the count badge for a comparison, or use Page
  layout at the top of the page to preview the whole layout and chapter fields.
  Swipe the card, drag it or use the arrows. Closing restores the previous
  layout. Comparison replays into a read-only frame without adding operations
  to Undo or recovery. Only the star changes the team selection. Selecting
  Original clears it. Local edits and explicitly loaded versions keep priority.
  Existing wording and page version requests handle both choices.

- 2026-12-15 (Codex) The corner control targets an item, a supported standalone
  box or its section, including the opening hero. Hover padding or select a part
  and choose its scope. Confirmation explains that layout changes are shared
  across courses in the same language. The existing off operation keeps Undo,
  recovery and page version replay together. The General home preview collapses
  the empty card area when Orientation is removed. Removing the guide section
  also hides its jump link. Interactive slide and table internals remain protected.

## 2026-12-16 · A new section on the home page is made, not copied (Claude)

Owner added a section after the footer of the home page in the Editor, typed text,
and saw nothing. Add a section copies the section chosen. On C1–C3 every section
opens with a tag, a title and a paragraph, so the copy can be read. The home page
has no two sections alike: the copy of the page end is a second "Last updated"
line (11px, 55% grey) and a second footer, the copy of the video section a second
video, the copy of the cards three more cards.

On the home page `lab/actions.js` now makes the section: an `h3` (Section title) and
a `p` (Body), as wide as the cards, styled on the element. Asked for after the page
end, it is placed before it, so the footer stays last. C1–C3 are unchanged. The
operation recorded is the same (`add`, `as: section`), so the server is unchanged.

It remains a layout change: an Editor preview, not part of what is published.
A section that reaches the student site's first page is separate work.

Checked: `workspace/tests/home-section.browser.cjs` (new). Not checked on the live
Editor with a team account. `home-page`, `lab-view` and `wording-options` browser
tests fail on `fbcc699` before this change and are not addressed here.

## General lobby · 2026-12-16

- 2026-12-16 (Codex) General home keeps the brand, AI Orientation, a short
  introduction, a single start action and three expandable questions. No
  eyebrow, tutorial link or video. Other courses retain their tutorial.
  The questions are General-specific static copy. Shared home fields and
  layout references stay in place. Regenerated the home HTML digest.

### 2026-12-16 · Text types in the popup

Editable text fields with multiple supported kinds now use a type selector.
Each selection uses the existing local kind operation for one part. New lobby
sections offer Section title, Sub-heading, Body and Note with lobby sizing.
The selector preserves wording and does not change the HTML tag. Save locally
keeps a type change in browser recovery. Team wording and page versions still
exclude typography. Cancel restores the popup checkpoint.

## Drag and resize boxes

2026-12-16 · The owner deferred this request for the next update. Editors
should be able to drag a box to reposition it and drag a corner to resize
the box and its text proportionally, including shrinking the font.

Proposed interactions to review before implementation

- Snap to nearby edges and centres with visible guides.
- Scale padding with the corner handles. Side handles change width and
  reflow text at the current font size. Top and bottom handles adjust spacing.
- Offer Reset and treat each drag as one Undo/Redo step.

Check narrow screens for overlap, clipping and readable minimum font sizes.
Decide how position, size and text scale survive recovery, shared Page
versions and publishing. Assess any database changes at that point.

### 2026-12-16 · General English team note

The English lobby hides the introduction and first two questions for now.
The right-aligned team disclosure starts collapsed. It keeps the supplied
teaching and acknowledgement paragraphs, with mail links on both contacts.
Opening and closing use the same transition and respect reduced motion.
The Dutch lobby, course-specific lobbies and stored page versions are unchanged.

### 2026-12-16 · General lobby in both languages

The General lobby places an ESSB credit under Start. Both languages use the
right-aligned team disclosure. The Dutch note uses the supplied paragraphs
with contact names linked to email addresses. Both introductions and the two
learning questions stay hidden. Other courses keep their existing lobbies.

### 2026-12-16 · General footer

The General page end sticks to the bottom of the viewport in both languages.
It retains its own space so the acknowledgements can scroll above the footer.
The home browser test compares both label positions before and after the
disclosure changes and checks the last line on mobile.

### 2026-12-16 · Copy team email addresses

Selecting either lecturer’s name copies the address and announces success
in the lobby language. If clipboard access fails, the address appears selected
in a read-only field for manual copying. Closing the note clears the field.

### 2026-12-16 · Contact hints

Hovering or tabbing to a lecturer's name displays a localised copy hint.
Escape dismisses it. Only activating the button requests clipboard access.

### 2026-12-16 · Editor toolbar and Tools

The toolbar keeps Home, Tools, local status, refresh, the review or archive
link and the collapse button. Submit for review opens the existing process
in a new tab. Members see Archive when the permissions check returns.
Tools groups page and text variations, chapter tools and recovery. Load latest
version lets editors archive or discard local changes for the current chapter
and language. Unreadable sessions still require a full archive. Backup files
contains import and export. Recovery warnings expand the recovery controls.
Loading and menu transitions respect reduced motion. No schema change.

### 2026-12-16 · Workspace home shortcuts

Removed the Preview and Published site cards from the administrator dashboard.
The release link now sits in Workspace tools alongside Control Tower. The editor
review link, member landing page, course maps and sidebar remain available.

### 2026-12-16 · System map paused

Tools hides the System map shortcut and omits the empty Chapter tools group
on the lobby. Existing map drafts, review access and saved data remain intact.


### 2026-12-16 · Editor submissions

Local restore point `backup/pre-unified-review-44a0e84`. The administrator's
Submit for review action previews the current page and language, then creates
frozen team requests in Control Tower. A shared change and a bachelor change
produce two requests in one transaction. A changed selection requires a new
preview. Submitting the same selection again reuses matching pending requests.
Local formatting and drafts remain local. Members keep their Archive link.

Only approval changes the release candidate. The layout is a separate checklist
item. Final review and publication remain site-wide. Frozen previews and the
student bundle reuse the structural replay from the editor without mounting its
controls. Navigation and bachelor examples remain directly accessible in
Tools. Variations still manages saved versions.

[Owner setup](../supabase/EDITOR_REVIEW_SETUP.md) is pending. Until the new
RPC is available, Review & publish opens the existing overview. No production
approval or student publication was performed.

### 2026-12-17 · AI Dock, first version (Claude)

The owner chose this after a comparison of ways to connect a member's own AI. The team
uses personal ChatGPT plans. OpenAI documents connectors of one's own (custom MCP
servers) for Business, Enterprise and Edu only, and ChatGPT's GitHub connection reads
but does not write. So wording travels by copy and paste, and the repository holds a
guide the AI can read.

- [ai-guide.md](ai-guide.md) is for the AI: what AI-Wise is, the answer format, general
  wording rules, where to look for technical questions. **Team rules** there is empty
  and waits for the owner.
- `workspace/ai-dock.js` adds a row **Your AI** to the editing popup. **Ask ChatGPT**
  copies the block's present wording with the rules and opens ChatGPT; **Copy** is for
  another AI. **Paste answer** shows now and new per part, and fills the fields on
  **Use this wording**.
- The answer goes through the fields as if typed. The editing key, Undo, browser
  recovery, Save and the star are unchanged. The AI has no access to the Workspace.
- An answer is used whole or not at all. It is refused when it is for another block,
  language or bachelor, is cut off, or misses, repeats or invents a line.
- One block at a time. Examples edited under Tools, layouts and labels are not covered.

No SQL, function or stored format changed. `popup-save.js` works without the new file.
To take it out, remove the script line from `workspace/editor.html`.

Checked: `sh checks/run-tests.sh`, all files passed; in headless Chrome, real clicks on
both copy buttons, and an unchanged answer for each of the 133 blocks on the four pages,
in English and Dutch, for Psychology and General. Not checked: a signed-in account with
an editing key on the live project, Safari and Firefox, and an answer written by ChatGPT.

### 2026-12-17 · Editor review fixes (Claude)

The owner asked for nine findings of a review of the toolbar, Tools and text types
to be fixed in order.

1. Text types. Text in a card, row or panel is offered the types that sort of card
   already has (`typeChoices`, `around` in `lab/actions.js`). Text standing free in a
   section keeps the full list. Labels, buttons and drawings keep their type. The look
   is read from the same sort of card, and a title that is also a row keeps its spacing
   and its open and close sign.
2. A changed type says "Preview only". The button reads "Done" when nothing in the
   window can go to the team, as the browser copy is already kept. Sharing types with
   Page variations still needs a server change and was not started.
3. Notices take a free corner, or a row of their own under the toolbar where no corner
   is free. They no longer cover the editing window or the controls.
4. "Page variations", "Text variations" and "Recovery history" are the names on every
   page. Function, table, file and setup code names keep "page versions".
5. The review link waits for the permission answer, four seconds at most, so its name
   no longer changes in view. ↗ marks the two names that open a tab. Submit for review
   keeps the Control Tower dialog added the same day.
6. Tools is one open list with group names. Only Backup files is folded. "Other text"
   names the text that cannot be double-clicked on the page.
7. Text variations also stands beside Edit selected part. Both ways in are closed, with
   the reason, when the chosen part has none.
8. Types always come in the same order, from section title to notice.
9. The toolbar state comes from `data-state` on the recovery and team status, not from
   the first words of a sentence. ✓, … and ! differ in shape, and a lost team
   connection is named.

Checked by `workspace/tests/editor-tools.browser.cjs` at 1440, 1100 and 390 pixels.
Not checked with a signed-in account or a touch screen. No SQL or Edge Function change.

### 2026-12-17 · Edit labels and examples on the page

Restore point `backup/pre-direct-edit-d2efd3c`. Tools contains Recovery only.
In edit mode, double-click a chapter link, label, image or structured example
to open its field. The page catalogue supplies the shared keys. A course slot
supplies the bachelor, example and language context. Shared labels remain
shared across courses. The field popup keeps draft recovery, page variations
and star selection. Submit through the main editor. The paused system map
does not have a shortcut.

Page variations stays next to Show edits even before the first save.
Select a text item for Text variations. Normal reading mode keeps its links.
No SQL or Edge Function installation is required.

### 2026-12-17 · AI Dock, filling in on GitHub (Claude)

The owner asked for editing through GitHub, as members already have access to this
repository, and limited it to what a person does in the editor: “실제 유저가 직접 편집하는
것과 동일한 fill out 인데 깃허브에서 하고 ai 가 할 뿐”. Trial for C2 in English.

- The branch `ai-fill` has no shared history with `development` and is never merged or
  deployed. It holds `AGENTS.md` for the AI, `c2-en.txt` to edit, and
  `original/c2-en.txt`, the page as it was. The repository is public, so these files are too.
- **Load from GitHub**, next to Page variations in edit mode (`workspace/ai-dock.js`) reads both files and lists the
  blocks the AI changed, with now and new. **Fill in this block** opens the block, waits
  for the editing key and types the wording in. Saving stays with the person.
- Only lines that differ from the original count, so wording saved since then is not put
  back. A changed line whose present wording has moved on is marked. Wording already saved
  as a variation is left out.
- The files hold Common wording only. `AIWiseDock.fillFile()` writes the text of the page
  shown; use it signed out, so that no unpublished team wording gets into a public file.
  Nothing refreshes the files by itself: do it when the page's source wording changes.

Writing directly to the module pages was set aside: Beta reads approved wording from
Supabase, a changed source breaks the saved variations of that text, and a push deploys.

No SQL, function or stored format changed. Checked: the repository tests; in headless
Chrome, the file made from the live page, a load with real clicks, and all 45 blocks (155
parts) changed and filled in. The answers from GitHub were simulated there. Not checked:
a run by Codex, and a signed-in account with an editing key.

### 2026-12-17 · First approval of unedited Dutch (Claude)

The owner asked for the Dutch General C2 and C3 to be approved. That was not possible:
Dutch examples are only released from an approved copy, the editor sends changes only, and
an approval without a change was recorded without writing that copy. Any course added with
seeded Dutch examples had the same gap.

- Submit for review now offers a bachelor's Dutch C2 or C3 as it stands while it has no
  approved copy. It is a request of its own, so shared changes on the page stay separate.
- The first approval writes the Beta row with the wording unchanged. A second approval of
  the same text stays a recorded no-op. English and Common behave as before.
- The change is in `EDITOR_REVIEW_SETUP.sql`. The owner runs the whole file again; see
  [the note](../supabase/EDITOR_REVIEW_SETUP.md). No Edge Function or stored format changed.

General was also put on the student site on this day, at the owner's request, by a direct
commit (`7823449` on `AIWise-EUR/AI-Wise`) instead of Publish. The rest of V26 is unchanged.
Until Dutch C2 and C3 are approved, the next Publish would show English there.

Checked: the repository tests, with the new case failing on the previous SQL and passing on
a new and on an updated database; and submit, compare and approve for C2 and C3 with real
clicks in headless Chrome against a disposable database. Not checked: the live project.

### 2026-12-20 · Workspace home is a feed of saved wording (Claude)

The owner asked for the first screen to show what the team changed, newest first, with
nothing else beside the editor link and the share links.

- The home screen now has the title, Open editor, Share course links and the feed
  (`workspace/home-feed.js`, `home-feed.css`). The illustration, the tool list, the tips
  row and the greeting are gone. Review history and Publication history moved to the
  sidebar, under Setup status. The tips and activity dialog, which also lists drafts kept
  in the browser, is still at `#updates` but has no link on the home screen.
- An entry is one saved text variation that is still open: who saved it, where, when, the
  item's whole block as it looks with that wording, the changed words marked, and the
  wording it replaced struck through below. Approved and closed variations leave the feed,
  because the page then carries them.
- No SQL. The feed reads `workspace_wording` (action `page`) once per chapter, language
  and bachelor, 19 calls with four bachelors, and `workspace_beta_people` for names. One
  call that lists saves across pages, with earlier revisions, would need owner SQL and is
  not made.
- The block is drawn from the module page itself: the page is loaded out of sight,
  described with `lab/group-model.js` as the editor does, and the block is copied into a
  shadow root with the page's own styles. A block the page no longer has, or whose number
  of text fields differs, is shown as plain text.
- An entry links to `editor.html?…&item=<id>`. `workspace/editor-tools.js` reads `item`
  and calls `AIWiseLab.go({item})` once the page is read; a part on a step of the four-step
  slides has its step opened first. `lab/group-view.js` is unchanged.
- The word comparison is our own, about twenty lines. It splits text the way
  `kpdecker/jsdiff` does for `diffWords`; no library was added.

- Share course links opens a popup over the page instead of unfolding below (owner's
  request, same day). Close, Escape or a click beside it closes it.
- Share course links is a button to the left of Open editor (owner's request, 2026-12-21);
  the full-width bar is gone. On a narrow screen the two buttons wrap under the title.
- The home title is text only; the mark beside it is gone (owner's request, 2026-12-21).
- The other Workspace pages use the home screen's look (owner's request, 2026-12-21): the
  home palette in `workspace/dashboard.css` now applies whenever `#home` or `#room` is shown,
  and `workspace/room-theme.css` gives panels, buttons, fields and labels the same shapes.
  Team management and Setup status sit in a 760px column like the feed. Layout rules stay in
  each page's own stylesheet.
- Courses is one plain row per course (owner's request, 2026-12-21): short name and full
  name, with "Register with team" only on a course that still needs it. The coloured covers,
  the badge, the course id, "Open course", the help text and the "up to date" message are
  gone; Add course is a button beside Refresh. `workspace/courses.js` `dashboardCards()`.
- No guide opens by itself on the home screen (owner's request, same day). A first
  welcome waits for the next area the person opens; the other areas' guides are unchanged.
- Above the feed, a filter button opens a small popup of tick boxes (owner's request, same
  day): each member with a save in the feed, ticked, then Claude and Codex, not ticked.
  Unticking a member leaves their saves out for this visit. Ticking Claude or Codex mixes
  in what that assistant changed in the Workspace, and that choice is kept in the browser.
  The notes are read from the Log in `docs/course-structure.md` the first time one is
  ticked: the date and the first one or two sentences of the line, text only, placed after
  the saves of the same day.

Checked: the repository tests, with new cases in `workspace/tests/home-feed.test.cjs`; the
feed with sample saves against the real module pages in a browser, at desktop and phone
widths; and the editor link for a shared paragraph, a bachelor title in Dutch, a hidden
technique pane and a hidden step. Not checked: the feed signed in against the live
project, and the browser tests, four of which were edited to match the new home screen
without being run.

### 2026-12-20 · Module home page: course name under the title (Claude)

Owner's request, for every course. On `common/lobby.html` the course name now sits under
"AI-Wise Module" in plain text (no dot, capitals or letter spacing), and the sentence
"Use GenAI in a course-aligned…" is no longer shown.

- The sentence is hidden with CSS and its paragraph stays in the page. Saved wording and
  approved versions address its two texts (`home.block-0` · Text 1 and Text 2), and
  publication compares an approved version's texts with `pipelines/orientation-schema.json`,
  so taking the paragraph out would need the content rows and approvals changed with it.
- The course name is a course field (`course.full_name`), not an item, so moving it changes
  no item key and not the fingerprint a saved Home layout carries (checked before and after).
- `pipelines/orientation-schema.json` was rebuilt for the page's new fingerprint; publication
  refuses with `source_schema_outdated` otherwise. No SQL and no Edge Function change.
- General shows no hero text and is unchanged. The student site changes at the next publication.
- Checked: repository tests, and by eye the page for AWS I, Skills in Dutch, Inleiding and
  General, and the Editor on Home. Not run: the browser tests.

## 2026-12-17 — Local review branch for Studio retirement

Base 8ce9b21. Backup branch backup/pre-studio-retirement-8ce9b21.
Do not deploy this draft alongside concurrent SQL work without reconciliation.

- 7d40b4c removes Tower submission from the chapter form. Shared fields,
  local recovery keys and per-bachelor storage survive. Legacy Studio URLs
  still open the form. The map can save locally but no longer submits.
- c1cf842 adds the draft FINAL_REVIEW_SETUP.sql, setup check, administrator
  preview approval and site review. The old submit flow remains available
  before installation. Approval can update team Beta before student release.
- Compare editor_review, layout approval, beta_review_context, release
  approval and triggers on workspace_beta_versions with Claude's changes.
  Check linked EN/NL layouts, old pending requests and annotated feedback.
  Preserve old draft and request access before retiring the dashboard map,
  Studio routes and obsolete browser scenarios. Do not publish for testing.

Local checks passed in the disposable database and mocked Chrome. No live
request, installation, approval, deployment or student publication.

## 2026-12-17 — Editor final review integration

Merged with development at a4d6618. Restore that frontend from
backup/pre-integration-a4d6618 if required. Server rollback is documented
in [Final review setup](../supabase/FINAL_REVIEW_SETUP.md).

- Previous Studio links launch the editor. Old browser drafts open through
  activity with their original storage keys. The paused map has no new entry.
- Removed the Tower map and sidebar destination. Review history retains the
  request list, exports and decisions. Publication history opens the release page.
- Final review stages only the selected page after explicit approval. Site review
  includes all approved changes. Admin publication requires completed checks.
  Existing Submit for review remains the fallback until owner installation.
- The live read showed both Dutch General chapters approved, no pending requests
  and no Final review RPC yet. No production approvals or releases were made.
- Chrome coverage uses dashboard, field-editor, chapter-options and arrangements.
  Earlier browser scripts that drive standalone Studio pages or the Tower map
  describe the retired navigation and are not part of this verification.

## Editor and review history

2026-12-17 (Codex). Before the frontend cleanup, backed up f13f3bc on
`backup/pre-history-f13f3bc` and verified the full Git bundle
`../backups/pre-history-f13f3bc.bundle`. This covers repository files.
Browser storage and Supabase have separate lifecycles.

- Old Studio links, including activity recovery and map drafts, open the editor.
  The field panel reads schema 1 and 2 under the original per-language keys.
  The first save of a legacy draft backs up its bytes before writing schema 2
  with scope, chapter, locale, baseSlots and slots. Keep the new reader when
  rolling back UI changes. Older builds cannot read schema 2.
- Review history uses #history/all. Old #tower request, edit and resubmit URLs
  show records only. Search, comparison, export, decision reasons and Beta sync
  remain. Retry for a failed GitHub job does not change a review decision.
  Publication history remains separate.
- Final review is installed. Administrators retry access on service failures.
  No fallback submission. A read-only live check found 98 records and zero
  pending. No SQL or Edge migration here. The existing approval functions,
  submissions and release safeguards still support workspace_final_review.
- Chrome coverage includes dashboard, field-editor, draft-recovery,
  editor-operations, page-editing, arrangements and chapter-options. The
  arrangements test checks the actual approved temporary DB result in a
  simulated release. No live approvals or student publication.

## Direct approval

2026-12-17 (Codex). Steps 4 and 5 await the [owner migration](../supabase/DIRECT_REVIEW_SETUP.md).
The local backup branch is `backup/pre-direct-review-38892ad`. The verified
Git bundle and a separate snapshot of 17 live function definitions and access
lists are in `../backups/` under the pre-direct-review and direct-review prefixes.
These cover code and definitions only. Check the Supabase backup for row data.

Final review validates the preview again and writes approved history and Beta
content directly. The previous layout trigger is replaced by explicit writes.
A database constraint blocks late pending requests. The preflight found 98
history rows, zero pending requests and zero prepared wording releases.
Release references need those rows. Capability checks and the older wording
close path still reference legacy functions. Retain their definitions and
revoke browser execution on the 15 obsolete entry points and helpers.
The disposable database test exercises both paths and rollback. The release
checklist, automated workflows and student publication remain separate.

## Editor release checks

The first Workspace release prioritises reliable editing. Run the **Workspace
Editor** workflow on a ci/ branch or a pull request targeting development.
A direct development push deploys independently. These checks cannot stop it.
Treat a failed or skipped check as unresolved before merging.

- Run `sh checks/run-editor-data.sh` with Deno, Node and the dependencies
  installed by `sh checks/run-tests.sh`. This tests the save dialog, recovery
  and SQL against a temporary database.
- Run `sh checks/run-editor-browser.sh` with Node, Playwright Chromium and
  PGlite. The exact setup is in `.github/workflows/editor.yml`. Set
  PLAYWRIGHT_MODULE and PGLITE_MODULE to the installed package directories
  when outside the repository. CHROMIUM_PATH may select an installed Chrome.
- Verify wording, reload and cancellation, local recovery and cross-tab locks,
  example fields, home content, chapter options and arrangements. Saving a
  team variation preserves the star. Reopen Text variations to verify the
  saved words even if the displayed source stays unchanged.
- The browser suites use local fixtures. Before release, confirm access with
  a team account in a test environment and reopen the saved variation from
  another session. Never publish a test variation to students.

Log 2026-12-17 — Added the Editor workflow, partial save and retry checks,
late responses across languages, and a database check that an old request
cannot replace a newer revision. No schema changes.

Log 2026-12-17 — Linux Chromium reported horizontal overflow in the Editor
toolbar during mobile recovery at 390 px. Use the existing accessible Home
icon treatment through 420 px. Collect failures from all six suites.

Log 2026-12-18 — Run the per-target sweep with the Editor checks. Each course
and language uses fresh browser storage and intercepted requests. The wording
pass dispatches double-click and input events, saves browser recovery, reloads,
resets and reloads. The separate form pass traverses every item, saves a draft,
reopens, restores and checks it. Dutch form seeds exercise the structure with
fixture content. The counts describe visits, including repeated shared fields.
This checks local persistence, not live team publication or physical pointer
reachability. Each SWEEP line lists the route, items, fields and error count.

Log 2026-12-18 — The initial sweep found that Reset on a bachelor text slot
tried to render a Common style and failed before deleting the recovery operation.
Skip style rendering for those slots. Bind configured empty text in the editor
after fingerprinting, retaining the previous recovery identity. The placeholder
is visible only in Edit mode. Block worker script requests at the network
boundary instead of accessing navigator.serviceWorker inside sandboxed frames.

Log 2026-12-18 — Added concurrent Editor checks to Workspace Editor CI.
Use `sh checks/run-editor-concurrency.sh` with the Chromium setup above and
PostgreSQL server tools as a non-root user. It creates a disposable server
on a private Unix socket. Two independent member sessions wait at a shared
start barrier. Tests cover leases, edit revisions, preferences, map drafts,
different blocks and languages, and a browser handoff after simulated expiry.
Wording and page version requests reach this temporary database. No live users or team
content are involved. The browser test delays an outbound save, reloads the
losing browser and verifies both variations via a fresh database connection.

### Random editing (2026-12-18)

Run `node workspace/tests/editor-random.browser.cjs` with the browser setup
above. Each course has a separate browser context and 80 shuffled steps on
C2 comparison cards. The test checks text, order, visibility and undo/redo
availability after each step, then reloads both languages. It uses local
recovery with a simulated backend. Set EDITOR_SEED to change the base seed
(default 20261218). Each course adds its zero-based registry index. Failures
report the course seed, step and recent actions.

Log 2026-12-18 — Extended `node workspace/tests/editor-targets.browser.cjs`
to rewrite every field twice after the initial marker pass. Reload between
passes, compare against the last saved values, restore originals and reload
again. Popup targets shuffle across each page. Form items shuffle in groups
of six using Previous and Next. EDITOR_SEED controls both the order and the
input markers. Counts include shared fields visited through multiple routes.
The separate C2 test still exercises card structure and undo/redo.

Log 2026-12-20 — Run `node workspace/tests/editor-structure.browser.cjs` with
the same browser setup and EDITOR_SEED as the wording sweep. Probe visibility
on every page part, shuffle repeated groups and check insertion, deletion,
history and recovery. Walk all forms, exercise available box, example and
phase controls, count fixed items separately and recheck after reloading.
Only local drafts in disposable Chromium contexts are changed.

Log 2026-12-20 — The structure sweep found two Editor defects. Parts outside
sections now have a usable Actions panel without section commands. Moving a
heading or label later now preserves its immediate position on replay when
other types of content intervene. Check the current order for linked tabs
and panes, and count phase legends only at the top level of each S.A.T. box.

Log 2026-12-20 — Extended the Editor concurrency suite with two member
profiles submitting page variations against a disposable PostgreSQL cluster.
Four C2 EN races cover competing additions, deletion versus movement, separate
columns and combined edits. Both save transactions wait at the database
barrier. Verify the conflict message, local recovery, explicit resubmission,
duplicate request, cross-loading and reloading both layouts, immutable
operation history and a race to choose the team preview. No hosted writes.

Log 2026-12-20 — Added two-member races across the same route inventory as
the structure sweep. Test page layout operations and editable boxes. System
map forms have fixed structure, so both users change map labels. Verify
the rejected local draft after reload, explicit retry, deduplication,
author and payload, cross-load, local save where required and another reload.
The two language workers share one serialized start barrier per pair.

Log 2026-12-20 — Home generated invalid team moves between the editable
card description and a fixed course summary. Distinguish those two shapes
so a move cannot use the unaddressable course slot as its destination.
The field form test waits for the team list to finish loading before typing.

Log 2026-12-20 — Integrated the Editor checks and fixes with the latest
Workspace home feed and sharing changes. The release candidate includes
both changes to the Editor entry point. Run the repository and Editor
workflows on the candidate before advancing development. No SQL changes.

Log 2026-12-20 — Home groups selected Claude and Codex log entries before
pagination. The filter combines the active directory and saved contributors.
All selects or clears members and assistants. AI preferences remain local.
My page no longer mounts on Workspace or Course Profiler. Stored notes are
untouched. Run the dashboard browser check as part of the Editor suite.

Log 2026-12-20 — The editor keeps one row, turns into a column on side edges and tucks away when pushed farther. Add and target controls reuse the structural commands. Versions preserves both save paths. No schema changes.

Log 2026-12-20 — Measure the space between Tools and save status. Keep the left edge in place across mode changes, remove the selection prompt and let overflow scroll inside the pad.

Log 2026-12-21 — Center the pad using its measured width and the smaller half of the header gap. Balance tools around Edit mode and lengthen motion while respecting reduced motion.

Log 2026-12-21 — Align 32px controls within the 44px desktop header. Check equal margins and grip clearance in reading, editing and selection states.

Log 2026-12-21 — Practice Mode shares the lab model, actions, history and pad.
Only practice.html loads the sample adapter. It ignores course and draft URLs,
renders a scriptless sandboxed sample, and denies connections with CSP.
Keep the practice script list free of authentication, locks, recovery and publishing.
The Chromium fixture checks requests and browser storage in a disposable context.
Practice data lasts until reset, reload or exit. No database setup is needed.

Log 2026-12-21 — Practice Mode fixes after a click-through on Beta (Claude).
The sample now waits for every script before it is read, as the Workspace editor does.
Before, a slow `actions.js` left the page copy empty and adding a card answered "This could not be added here."
The wrap warning is not shown for the sample grid, which is made to wrap.
Bachelor wording is left out of the practice edit window, Manage and Tools, and the course selector is hidden.
Show edits is a switch: it outlines what was reworded, moved or added, on the page.
`session.restore(saved, true)` keeps the author's history, so Undo steps back over a restored practice save.
Checked in a browser with `actions.js` delayed by two seconds. No SQL.

Log 2026-12-21 — Practice Mode guide (Claude, asked by the owner: show what each function does, which button to press and an example of the result, then let people try).
- `workspace/practice.html` has `<aside id="practice-guide">` beside the sample frame, inside `.lab-main`. It takes 300px of the row, so it covers nothing; below 760px it sits above the sample and leaves the example out. `×` hides it, a `Guide` button brings it back.
- Nine steps in `workspace/practice.js` (`steps`): change the wording, undo, add a card, move a card, hide or delete a card, Show edits, Team save, restore a version, Final review. Each step has `how` (what to press), `example` (a small before and after drawn with `.pg-box`, or the result) and `target` (the next thing to press).
- A ring (`.practice-ring`, `pointer-events:none`) stands on the next thing to press and moves on as the author goes: the card, then Add, then “Add another card after it”. A new target is scrolled into view once; the ring hides while a dialog is open, when its target is covered, and when the guide is hidden.
- A step is marked “Done.” when it is done on the sample while it is the step shown: words, add, move and off are read from `state.ops` on the `edits` event; undo from the Undo button; Show edits, Team save, restore and Final review from the practice actions themselves (`done('…')`). Next and Back always work; nothing has to be done to go on.
- Nothing is stored: Reset or a refresh starts the guide again. The shared editor files are not touched. Cache labels: `practice.css?v=3`, `practice.js?v=3`. Test: `workspace/tests/practice-guide.test.cjs`. No SQL.

Log 2026-12-22 — The first practice step opens the highlighted title with
the shared editor. Disable its buttons until the sample is ready. Check
immediate keyboard input, Escape and Undo without programmatic field filling.
Only the practice page groups typing into one undo step per open text field.
The nine guide examples and Try buttons open the matching action. Destructive steps require a separate choice.

Log 2026-12-22 — In WebKit the sample sandbox also blocked the editor’s own
input and click handlers. Keep the sample script-free via a restrictive child
content security policy. Only use the fixed template in practice-data.js.
The parent still denies network connections. Check typed title and body,
close, undo and reopen in both engines and verify script blocking in Chromium.

Log 2026-12-22 — Renamed Practice Mode to New workspace tutorial across Home, Tools and the tutorial. Kept the practice.html URL and the sample-only save labels.
