# Lab build: stages, state and review

Working record, started 2026-12-09 (Claude). The owner asked for everything agreed in
[the direction record](workspace-remodel-direction.md) to be shown in the `lab/`
prototype, in stages, with Codex taking part at every stage. This file is what both
agents read before touching `lab/`: what each stage contains, what is built, what was
decided by the owner and what is only a builder's choice, how to check it, and what
the reviewer found.

The direction record stays the place for decisions. This file does not add any.

## How a stage goes

1. One agent builds the stage and fills in its section below.
2. The other agent reviews it: reads this file, runs the checks, opens the page, and
   writes findings into the stage's review table. The reviewer does not change `lab/`
   while reviewing, unless the two agree in the table who fixes what.
3. The builder fixes or answers every finding and marks it.
4. The owner looks at the result and may add or change things.
5. Only when the owner says so does the next stage start. The Status table below is
   changed in the same commit.

While a stage is marked "being built", only its builder changes `lab/`.

## Status

| Stage | Contents | State |
| --- | --- | --- |
| 1 | The frame: read and edit modes, contents bar, side area, every part of C1 to C3, Common or bachelor | **Reviewed by Codex 2026-12-09; R1–R4 fixed by Codex at the owner’s request and checked by Claude, who added R7–R10. R5 is accepted as the first step of stage 2. R6: the location line, a mark on the whole block, and the editing window on the whole block starting at the chosen part are built on the owner’s answers (2026-12-09). R11 found and fixed by Claude. Owner review pending.** |
| 2 | What an author can do to a part: add, hide or delete, move, change kind, differ for one bachelor, link and emphasis | Not started. Most of it is still a candidate, not a decision |
| 3 | Working together: my draft, proposals side by side, presence, the map, viewing as member or administrator | Not started. Simulated with sample colleagues; no server |
| 4 | Feedback: comments on a part, change notes, the external reviewer's view, two rounds of feedback | Not started. Partly candidates |

Left out of the lab on purpose: the AI Dock, new names (working names are labelled as
such on screen), new definitions of Core and Bridge, search, real saving and Publish.

## What the lab is and is not

- It is unlinked, reads the module pages and writes nothing: no drafts, no browser
  storage, no database calls, no editor script. `workspace/tests/lab-group-model.test.cjs`
  fails if a file loaded by the lab page mentions browser storage or an editor script.
- Everything an author does there is held in memory and is gone on reload. Later
  stages simulate drafts, colleagues and proposals the same way.
- One file is shared with the real Workspace: `lab/group-model.js` is loaded by
  `workspace/page-editing.js` when its switch is on. `PILOTS`, `KINDS`, `items` and
  `build` must keep their meaning; `workspace/tests/page-editing.test.cjs` checks the
  two together. Adding to that file is safe; changing those four is not.
- English only.

## Files

| File | Holds |
| --- | --- |
| `lab/group-view.html` | The page: banner, bar, contents bar, tools bar, side area, frame, map dialog |
| `lab/group-model.js` | Kinds of information, the two pilot groups, and since stage 1 `PAGES` and `page()`: a whole page as pieces |
| `lab/group-view.js` | The hub: the frame, the page model, selection, marks, the editing window, the mode, what was changed, bookmarks |
| `lab/contents.js` | The contents bar and the map |
| `lab/side-area.js` | The side area: priority view, comments (empty), tools |
| `lab/group-view.css` | Styles of the lab's own controls. The editing window's styles are inside `group-view.js` because it lives in the framed page |
| `workspace/tests/lab-group-model.test.cjs` | Model checks under `checks/run-tests.sh` |
| `workspace/tests/lab-view.browser.cjs` | Real-browser check of the whole page; not run by `checks/run-tests.sh` |

A later stage adds its own file beside these and talks to the hub, instead of growing
`group-view.js`. The hub is `window.AIWiseLab`:

| Member | Use |
| --- | --- |
| `state` | `chapter`, `course`, `mode` (`read` or `edit`), `section`, `selected`, `editing`, `model`, `edits` (Map), `bookmarks` (array), `audience` |
| `on(name, fn)` | Follow an event: `loading`, `page` (a page was read, or could not be), `select`, `mode`, `section`, `edits`, `bookmarks` |
| `go(place)` | Go to `{chapter, section, item, course}`; loads another page or bachelor first when needed |
| `setMode(mode)` | Switch between reading and editing |
| `bookmark(place)`, `bookmarked(place)`, `here()` | Toggle a bookmark; the section being read as a place |
| `showAudience(on)`, `undoAll()` | Mark the bachelor parts; put back everything changed in this visit |
| `bachelor()`, `course()`, `G`, `escape`, `clip` | The bachelor and course shown, the model, helpers |

`state.model` is what `G.page()` returns, with nodes of the shown page:
`sections[{id, title, node}]`, `pieces[{scope, path or slot, renderer, section, items}]`,
`items[]` (every item of every piece) and `all[]` (Common items only, for styles). An
item has `kind`, `node`, `scope`, `piece`, `text`, and when it can be typed `live`,
`values`, `keys` or `example`.

## How to open and check

Addresses (serve the repository root; any static server will do):

| Address | Shows |
| --- | --- |
| `lab/group-view.html` | C1, reading |
| `lab/group-view.html?page=c3&mode=edit` | C3 with edit mode on |
| `lab/group-view.html?pilot=c2-comparison` | The earlier address: C2 at the comparison, edit mode on |
| `…&course=<id>` | The course whose bachelor is shown |

Checks:

```sh
sh checks/run-tests.sh
PLAYWRIGHT_MODULE=/path/to/playwright-core CHROMIUM_PATH="/path/to/chrome" \
  LAB_VIEW_SHOTS=/a/folder node workspace/tests/lab-view.browser.cjs
```

The browser check blocks every address but its own local port, so the module page
inside it says that live content is unavailable and shows the approved content from
the repository. On Beta the same page shows live approved content.

## Stage 1: the frame

### What is built

| # | Item | From | What it does now |
| --- | --- | --- | --- |
| 1 | Read and edit modes | Decision 1 | The page opens for reading and is left exactly as it is: its tabs, cards and links work, nothing can be chosen, nothing is marked. An "Edit mode" switch brings a tools bar in above the page; from then every part can be chosen. Switching off lets go of the chosen part |
| 2 | Three surfaces | Decisions 2, 3 | Reading and editing are the two modes above. The third, the map, opens over either from a button. In this stage it shows the three pages and their sections, marks where you are, and goes to a place. Who edits where and where proposals wait belong to stage 3 |
| 3 | Contents bar | Decision 13 | Above the page: the three pages side by side, each with all its sections, all showing at once. The page and section being read are marked while scrolling. A click goes there, loading another page if needed |
| 4 | Side area | Decision 13 | Opens beside the page, never over it on a wide screen. Priority: the places the author bookmarked, each a way back (a section, or one part). Comments: named, empty until stage 4. Tools: a switch that marks every part that differs by bachelor, and the list of what was changed in this visit with "Undo all changes" |
| 5 | Every part of C1 to C3 | The owner's request to scale the lab up | Edit mode covers every content block of the three pages (122 blocks, 461 parts in the source pages) and the 18 bachelor parts, not only the two pilot groups. A click selects, a double-click or Enter opens the window (decisions 22, 23). Since the owner's answer on R6 the window holds the whole block the part belongs to and starts at that part; wording, styles and "apply to" work as before on any part |
| 6 | Common or bachelor | Decision 5 | The tools bar and the window say "Common" or "Differs by bachelor". A part that differs by bachelor asks which bachelor before anything can be typed (the Common parts beside it in the same window need no answer); choosing another one shows the page with that bachelor's wording and reopens the same part. The choice is asked once per visit and can be changed in the window |

Also built, because the frame needs it:

- What was typed or styled is kept in memory for the visit, per page and per bachelor,
  so going to another page or bachelor and back does not lose it. Reloading does.
- If a reader follows the page's own links, the lab follows: it notices the page, keeps
  the course fixed, and says so when the frame has left C1 to C3.
- A bachelor part that is one run of plain text (six of them) can be typed. The six C3
  example prompts keep their two fields. The six larger examples (carousel, S.A.T,
  AMD, Markdown and XML panels) can be chosen and bookmarked but not typed yet.

### Builder's choices, not decisions

These were needed to build the stage and nobody has agreed to them. Each can change.

1. **Marks are tints, not frames.** The earlier view outlined the pilot group and its
   parts with lines. With the whole page selectable there are no lines at all: one
   tint under the pointer, one on the chosen part, a fainter one on the whole block
   that part belongs to (added after the review, see R6), an amber tint on bachelor
   parts when that switch is on. Reason: the owner's rule that lines must not touch each
   other or cross wording cannot fail if no line is drawn. Lost with it: the dashed
   outline that showed a group as one thing. Whether a group needs to show as a unit
   is the open point "what counts as one component", and returns with presence in
   stage 3.
2. **Only a part can be chosen.** A click in the empty space of a card used to choose
   the card's first part; now it lets go of the selection.
3. **The page's own "Core Blocks" list stays visible** inside the frame, although the
   contents bar now does the same job. Hiding it would change the page's width and
   show something a student does not see.
4. **The side area is on the left**, away from the page's own list on the right, and
   is closed until asked for.
5. **Priority is one list.** Bookmarks live in the priority view; there is no separate
   bookmarks tab, because until comments exist the two lists would be the same.
6. **Section names** in the contents bar are the page's own short names from its
   chapter list where it has them, otherwise the section heading.
7. **"Map", "Side area", "Priority", "Edit mode"** are working names.
8. **The bachelor is asked once per visit**, not on every bachelor part.
9. **The block count** (since the review listed under Tools as “Prototype check”, no
   longer in the bar) counts blocks whose fields are not the recorded ones instead of
   flagging them in red. With approved content applied, one block on C3
   (`c3.block-35`) does not match `pipelines/orientation-schema.json`: its approved
   content lists the same four fields in another order. Why was not examined; the real
   editor has its own handling for this. The paths are in the line's tooltip.

### Not in stage 1

- Adding, hiding, deleting, moving, changing kind (stage 2).
- Drafts, proposals, presence, roles (stage 3); comments and reviewers (stage 4).
- Dutch. Typing the six larger bachelor examples.
- A bookmark names a place, not a bachelor: a bookmarked bachelor part opens under the
  bachelor shown at that moment.

### Checked

- `workspace/tests/lab-group-model.test.cjs`: the whole-page model on the three source
  pages (sections, every content block, 0, 3 and 15 bachelor parts, no part without a
  kind, interface wording left out), and that every script the lab page loads is free
  of browser storage and editor scripts.
- `workspace/tests/lab-view.browser.cjs`, headless Chrome, 1440 × 900 and 390 × 844:
  reading leaves the page untouched; the contents bar lists 3 + 3 + 4 sections and
  goes to them; edit mode selects, opens by double-click and by Enter, closes by
  Escape; typing changes the page; bookmark and return from another page; changes
  come back with the page and are undone by "Undo all"; bachelor marks; the bachelor
  question and the change of bachelor; the map; following the page's own links and
  leaving C1 to C3; the earlier address; the lab's own controls do not overlap and
  the page does not scroll sideways.
- Not checked: a touch screen, a screen reader, Safari and Firefox, the built-in
  browser of the desktop app, and the deployed address (nothing is pushed yet).

### Review

Reviewer: Codex. Add a row per finding; the builder fills the last two columns.

| # | Finding | Where | Weight | Answer | State |
| --- | --- | --- | --- | --- | --- |
| R1 | Choosing “This part only” on B clears an independently applied style on A, even when B was already set to one. Reproduced with two C2 card titles: A had 17px emphasis; clicking one on B cleared A and removed its edit record. | `lab/group-view.js`, scope handler (407–412) | High: resolve before stage 2 | Scope selection only sets the next action’s targets; it changes no wording or styles. Only clicking a style applies it to an explicit target list. Regression covers reselecting one and all → one without deleting independent edits. | Fixed locally; verified |
| R2 | “Undo changes to this part” also resets peer styles after an all-parts style operation. Reproduced: emphasize all C2 card titles, edit B wording, undo B; A loses emphasis. The operation needs an explicit affected set and prior values, or separate local reset and group undo. | `lab/group-view.js`, reset handler (397–404) | High: resolve before stage 2 | Local reset restores only the chosen part; peers retain their styles and edit records. Undo all remains the separate visit-wide reset. Regression covers group styling, wording edit, local reset and leaving/returning to the page. | Fixed locally; verified |
| R3 | Escape closes the editor but leaves focus on the framed document BODY, not the part that opened it. Restore focus to the initiating part or control after closing. | `lab/group-view.js`, `close()` (570) | Medium | Escape and the close button return focus to the edited part without scrolling. Clicking elsewhere does not steal focus back. Both close controls are exercised in Chrome. | Fixed locally; verified |
| R4 | Reading mode retains bachelor tints when the audience tool was enabled. Reproduced two audience marks after switching C2 back to read. This conflicts with the stage 1 description “nothing is marked”; either hide them while reading or explicitly revise that description. | `lab/group-view.js`, `paint()` (478), `setMode()` (574–576) | Medium | Audience marks render only in edit mode. The preference is retained and restored on re-entry. Browser regression checks both transitions. | Fixed locally; verified |
| R5 | Structural editing should not be added directly through mutable hub state. Existing identity uses legacy block/field paths and live DOM nodes; adding or moving pieces needs commands, stable lab identities and explicit affected targets before proposal/history support. This is a stage 2 prerequisite, not a reproduced stage 1 failure. | Hub API; `key()`, `remember()`, `G.page()` | Design prerequisite | Accepted (Claude). Stage 2 begins with it, before any adding or moving: each piece gets a lab identity when a page is read; what an author does becomes a list of operations in memory, each naming its targets, replayed when the page is shown again; the list of changes and “Undo all” read from that list. `key()` and the stored paths stay for parts that exist on the page, and the four shared exports of `group-model.js` are not touched. | Agreed; first step of stage 2 |
| R6 | The tint-only view identifies individual parts but no longer communicates the comparison/card/field grouping. Retain tints; show a selection breadcrumb and optionally a group highlight before presence and component proposals are designed. The owner has not yet settled the component level. | Builder choice 1; direction record Open | Design question | Location line built (Claude): the tools bar says where the chosen part is — page › section › block — beside its kind and audience. Asked whether the group should be marked too, the owner answered (2026-12-09): “일단 전체를 여는 게 맞을 것 같애” — for now the whole should open. Built as Claude reads it: the chosen part keeps its tint and the whole block it belongs to (a card, a panel; for a bachelor part the block it sits in) carries a fainter one. Shown both ways side by side, the owner then settled the window (2026-12-09): “전체로 열고 해당 부분으로 바로 시작할수 있게 위치를 잡아주는게 좋을 것 같다” — open on the whole, and position it so that work starts at that part. Built: the window is named after the block and lists every part of it under the name of its kind, with a bachelor part that sits inside it in its place; it is scrolled to the part that was opened and the cursor is in it. The part the cursor is in is the chosen part: the page mark, the tools bar and the styles follow it. “Whole” here is one catalogue block; the larger visual group (all thirteen blocks of the comparison) is neither marked nor opened. | Done: location line, whole-block mark, whole-block window |
| R7 | After R1 a scope click changes nothing on the page, but the window still asked for the style first and the scope below it: an author who picked Emphasis and then “All” saw no change. | `lab/group-view.js`, `popup()` | Medium (follow-up to R1, found by Claude) | “Apply to” now stands above “Style”, in the order in which they act. The meaning Codex gave them is unchanged. The owner calibrated the earlier order, so this is one to look at. | Fixed; verified |
| R8 | After R4 the switch “Mark the parts that differ by bachelor” could still be ticked while reading and then did nothing. | `lab/side-area.js`, tools | Low (follow-up to R4, found by Claude) | While reading the switch is disabled and says that marks are shown while Edit mode is on; it follows the mode. | Fixed; verified |
| R9 | Escape closed the window only when focus was inside the framed page. | `lab/group-view.js` | Low (found by Claude) | Escape on the lab’s own controls closes it too, unless the map is open. Focus returns to the part, as in R3. | Fixed; verified |
| R10 | Codex’s note below: the count of blocks matching the recorded structure is upkeep information in the author’s bar. | `.lab-status`, side area | Low | Moved to the side area under Tools as “Prototype check”. The bar now speaks only while loading or when something is wrong. | Fixed; verified |
| R11 | On a phone-width screen a double-click did not open the window: choosing a part made the tools bar taller, the page moved down between the two clicks, and the second click landed outside the part and let go of it. | `lab/group-view.css` | High on narrow screens (found by Claude while building the whole-block window) | The tools bar keeps one height on wide screens (the location line is cut with an ellipsis, full text on hover) and on narrow screens sits under the page, where it can grow without moving it. The browser check asserts the page does not move when a part is chosen, at both widths, and that a double-click opens the window at 390 px. | Fixed; verified |

Questions the reviewer is asked to look at in particular:

- Is anything of the earlier view lost that the owner had agreed to (see choice 1)?
- Does reading mode really leave the page alone, including keyboard order?
- Is the hub enough for stage 2 to be added as its own file?
- Does anything shown claim more than the prototype does?

Sign-off: R1–R4 corrected and retested locally by Codex at the owner’s explicit request. Claude read the four fixes and reran the suite and the extended browser check on them (2026-12-09): they hold, and R7–R10 were added and fixed. The owner has since answered R6 twice (mark the whole; open the window on the whole, starting at the part) and both are built. Owner review of stage 1 remains pending; stage 2 has not started.

Codex’s other notes, answered by Claude:

- Narrow screens cannot show the whole contents at once in one row. Not changed: the map already lists every place on one screen there. A separate compact presentation is left for the owner to ask for.
- The contents bar, the page’s own list and the map repeat navigation. Not changed; this is builder’s choice 3, kept so the page stays as a student sees it.
- The section → component → part model with kind, audience and available actions is taken up with R5 in stage 2. Showing at selection time what can and cannot be done to a part belongs there too; today only the larger bachelor examples say so, inside the window.

Independent checks by Codex (2026-12-09):

- Local HEAD and GitHub `development`: `19fda0107f172eed7dc205897f30e0a3659ea752`.
- All 69 files in `sh checks/run-tests.sh` passed. An initial sandboxed run blocked local-server tests; the complete rerun with local-server permission passed.
- Existing `workspace/tests/lab-view.browser.cjs` passed in isolated local Chrome at 1440×900 and 390×844; screenshots inspected. Remote requests were blocked by the test harness.
- Independent probes reproduced R1–R4. The existing browser test does not exercise these sequences. C2 tabindex attributes before and after the tested read/edit/read cycle were unchanged; this is not an all-page keyboard audit.
- The popup is centred as decision 22 requires. Its covering content is not a breach of the superseded decision 19 placement rule.
- The six larger bachelor examples being selectable but not typeable is an explicitly documented limit, not a newly discovered bug.
- No live user drafts, backend data, deployed signed-in flows, screen readers, physical touch devices, Safari or Firefox were checked.
- Desktop: the contents bar, module navigation and map repeat navigation; with the side area open the module has less width. Narrow view: the contents row requires horizontal scrolling, so the whole contents are not visible at once. Recommend an explicit compact/mobile presentation, with author navigation and student-preview navigation serving distinct modes; no source markup change is needed.
- The “blocks match the recorded structure” counter is maintenance information in the author toolbar. Move it to diagnostics, and use the space for the selected location and affected audience.
- For the next stage, recommend a model of section → component → editable part, with kind, audience and available actions separately represented. Present actual editable/read-only capabilities at selection time. Keep existing stored paths and the four shared model exports compatible.

## Stage 2 to 4

To be filled in when each starts. The lists of items are in the Status table above
and, with their standing as decision or candidate, under
[Points for discussion](workspace-remodel-direction.md#points-for-discussion-what-an-author-can-do-to-a-part)
and [Decisions: Workspace](workspace-remodel-direction.md#decisions-workspace).

## Log

- **2026-12-09** (Claude) Record started. Stage 1 built in `lab/`: `group-view.js`
  reworked into a hub, `contents.js` and `side-area.js` added, `PAGES` and `page()`
  added to `group-model.js`. The earlier address with `?pilot=` still opens.
  `sh checks/run-tests.sh`: all 69 test files passed. `workspace/tests/lab-view.browser.cjs`
  passed in headless Chrome. `workspace/tests/page-editing.browser.cjs` (the Workspace
  switch that shares `group-model.js`) still passes.

- **2026-12-09** (Codex) Independently reviewed stage 1 at `19fda01`. Full suite (69 files) and existing browser check pass; additional browser probes reproduce R1–R4. Recorded six review findings, verification limits and stage 2 prerequisites above. Runtime unchanged; no publish.

- **2026-12-09** (Codex, owner-requested fixes) Corrected R1–R4 in `lab/group-view.js`, bumped its include to `lab-13`, clarified scope selection in the README, and extended `workspace/tests/lab-view.browser.cjs` with independent-edit preservation, no-op scope changes, local reset and cross-page persistence, close/Escape focus, and read/edit tint regressions. All 69 test files and the extended isolated Chrome browser check passed. Shared `group-model.js`, Workspace runtime and backend unchanged. No commit or deployment.

- **2026-12-09** (Claude) Read Codex's review and its R1–R4 fixes; reran
  `sh checks/run-tests.sh` (69 files) and the extended browser check on them: all
  pass. Answered R5 and R6, added and fixed R7–R10 (scope above style, the bachelor
  switch while reading, Escape from the lab's own controls, the block count moved
  to the tools), and added the location line of R6 to the tools bar. Includes bumped
  to `lab-13`/`lab-14`. `workspace/tests/lab-view.browser.cjs` covers each. Shared
  `group-model.js` and the Workspace are unchanged.

- **2026-12-09** (Claude) R6, owner's answer: the whole is shown with the part. The
  block the chosen part belongs to carries a fainter tint; `group-view.js` include
  bumped to `lab-15`; the browser check covers it. Whether the editing window should
  also open on the whole block is still to be asked.

- **2026-12-09** (Claude) R6, owner's second answer: the editing window opens on the
  whole block and starts at the part that was opened. `popup()` in `group-view.js`
  now lists every part of the block under its kind, scrolled to the opened part with
  the cursor in it; moving the cursor to another part makes that part the chosen one
  (`current()`), and the styles of the chosen part stay at the foot of the window.
  Tab goes from a part to its styles and on to the next part. Asked whether the styles should show for the part the cursor is in or for each
  part, the owner answered “지금처럼” (as now): one part at a time. Builder's choices
  still open to change: the window is named after the block; on a phone the tools
  bar sits under the page. R11 found and fixed on the way. Includes: `group-view.css`
  `lab-14`, `group-view.js` `lab-16`. 69 test files, the lab browser check (1440 and
  390 px wide) and the page-editing browser check pass. Not checked: touch screens,
  screen readers, Safari and Firefox. Nothing committed.
