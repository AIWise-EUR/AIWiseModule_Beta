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
| 1 | The frame: read and edit modes, contents bar, side area, every part of C1 to C3, Common or bachelor | Built, reviewed by Codex, findings R1–R11 closed, the owner’s answers on R6 built. The owner moved on to stage 2 on 2026-12-10 (“다음단계로 가보자”); Claude reads that as stage 1 accepted |
| 2 | What an author can do to a part: add, hide or delete, move, change kind, differ for one bachelor, link and emphasis | **Built by Claude 2026-12-10, starting with R5 (lab identities and a list of operations). Reviewed by Codex; R12–R14 fixes rechecked by Codex in Chrome. Control alignment, direct deletion and a hover-highlight corner × implemented by Codex; owner requested Beta deployment for review. Follow-up: course/hint centering, themed deletion confirmation, Undo/Redo icons and English/Dutch course choices with a matching styled popover with borderless hover and slower fades implemented. Deleting updated (owner, 2026-12-10; see “Open: deleting needs more work”); see [Stage 2](#stage-2-what-an-author-can-do-to-a-part). Every action in it is a candidate, not a decision.** The owner started stage 3 on 2026-12-11 (“3단계 시작”); Claude reads that as stage 2 accepted |
| 3 | Working together: my draft, proposals side by side, presence, the map, viewing as member or administrator | **Built by Claude 2026-12-11 to decisions 6 to 10 as they then stood. The same day the owner replaced that model (decisions 25 to 30 of the direction record): to be rebuilt; a review of the proposals part would be wasted.** Simulated with three sample colleagues; no server. See [Stage 3](#stage-3-working-together) |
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
- English and Dutch module content through the combined course/language selector; lab interface in English.

## Files

| File | Holds |
| --- | --- |
| `lab/group-view.html` | The page: banner, the floating controls (bar and tools), side area, frame, map dialog |
| `lab/group-model.js` | Kinds of information, the two pilot groups, and since stage 1 `PAGES` and `page()`: a whole page as pieces |
| `lab/group-view.js` | The hub: the frame, the page model, selection, marks, the editing window, the mode, what was changed, bookmarks |
| `lab/contents.js` | The map (until 2026-12-10 also the contents bar) |
| `lab/side-area.js` | The side area: priority view, comments (empty), tools |
| `lab/actions.js` | Stage 2: adding, moving, hiding and deleting, another kind, different for one bachelor, emphasis and links; the actions panel |
| `lab/together.js` | Stage 3: the sample colleagues, my draft per block, proposals and deciding, names and counts on the page, the proposals pane; what the Team tab and the Map show of them |
| `lab/group-view.css` | Styles of the lab's own controls. The editing window's styles are inside `group-view.js` because it lives in the framed page |
| `workspace/tests/lab-group-model.test.cjs` | Model checks under `checks/run-tests.sh` |
| `workspace/tests/lab-view.browser.cjs` | Real-browser check of the whole page; not run by `checks/run-tests.sh` |
| `workspace/tests/lab-actions.browser.cjs` | Real-browser check of stage 2; not run by `checks/run-tests.sh` |
| `workspace/tests/lab-together.browser.cjs` | Real-browser check of stage 3; not run by `checks/run-tests.sh` |
| `lab/options.js` | First piece of the model of 2026-12-11: the options of an arrangement side by side, the star, saving as a new option or overwriting. See [Options of an arrangement](#options-of-an-arrangement) |
| `workspace/tests/lab-options.browser.cjs` | Real-browser check of that piece; not run by `checks/run-tests.sh` |

A later stage adds its own file beside these and talks to the hub, instead of growing
`group-view.js`. The hub is `window.AIWiseLab`:

| Member | Use |
| --- | --- |
| `state` | `chapter`, `course`, `mode` (`read` or `edit`), `section`, `selected`, `editing`, `model`, `ops` (array, since stage 2; it replaces the `edits` Map), `settled` (array, since stage 3: operations an administrator applied, replayed before `ops`), `bookmarks` (array), `audience` |
| `on(name, fn)` | Follow an event: `loading`, `page` (a page was read, or could not be), `select`, `mode`, `section`, `edits` (the list of operations changed), `structure` (parts were added, moved or taken out), `bookmarks`, `dock`, and since stage 3 `paint` (the hub drew its marks) and `team` (people, proposals or the role changed) |
| `go(place)` | Go to `{chapter, section, item, course}`; loads another page or bachelor first when needed |
| `setMode(mode)` | Switch between reading and editing |
| `bookmark(place)`, `bookmarked(place)`, `here()` | Toggle a bookmark; the section being read as a place |
| `showAudience(on)`, `undoAll()` | Mark the bachelor parts; put back everything changed in this visit |
| `changes()`, `undo(key)` | The list of operations as an author reads it, one line per part or per step; take one line back |
| `hub` | What `actions.js` needs from the hub: `items`, `picked`, `record`, `adopt`, `adoptPiece`, `wholeOf`, `select`, `refresh` and a few more. Not for other use |
| `actions` | Set by `actions.js`: `begin`, `replay`, `mark`, `restore`, `toggle`. The hub works without it |
| `together` | Set by `together.js`: `team` (role, proposals, presence), `open(chapter, block)`, `propose`, `decide`, `play`, and what the Side menu (`side`, `click`) and the Map (`at`, `mapRows`, `openKey`) ask of it. The hub, the Map and the Side menu work without it |
| `bachelor()`, `course()`, `G`, `escape`, `clip` | The bachelor and course shown, the model, helpers |

`state.model` is what `G.page()` returns, with nodes of the shown page:
`sections[{id, title, node}]`, `pieces[{scope, path or slot, renderer, section, items}]`,
`items[]` (every item of every piece) and `all[]` (Common items only, for styles). An
item has `id` (its lab identity), `kind`, `node`, `scope`, `piece`, `text`, and when it
can be typed `live`, `values`, `keys` or `example`; `base` keeps its kind, keys and
values as the page has them.

## How to open and check

Addresses (serve the repository root; any static server will do):

| Address | Shows |
| --- | --- |
| `lab/group-view.html` | C1, reading |
| `lab/group-view.html?page=c3&mode=edit` | C3 with edit mode on |
| `lab/group-view.html?pilot=c2-comparison` | The earlier address: C2 at the comparison, edit mode on |
| `…&course=<id>` | The course whose bachelor is shown |
| `…&role=admin` | Stage 3: start viewing as administrator (otherwise team member; it can be switched in the Team tab) |

Checks:

```sh
sh checks/run-tests.sh
PLAYWRIGHT_MODULE=/path/to/playwright-core CHROMIUM_PATH="/path/to/chrome" \
  LAB_VIEW_SHOTS=/a/folder node workspace/tests/lab-view.browser.cjs
PLAYWRIGHT_MODULE=/path/to/playwright-core CHROMIUM_PATH="/path/to/chrome" \
  LAB_VIEW_SHOTS=/a/folder node workspace/tests/lab-actions.browser.cjs
PLAYWRIGHT_MODULE=/path/to/playwright-core CHROMIUM_PATH="/path/to/chrome" \
  LAB_VIEW_SHOTS=/a/folder node workspace/tests/lab-together.browser.cjs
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
| 3 | Contents bar | Decision 13 | **Taken out 2026-12-10 at the owner’s word; see [Navigation](#navigation-after-the-owners-remark-of-2026-12-10).** Until then, above the page: the three pages side by side, each with all its sections, all showing at once. The page and section being read were marked while scrolling. A click went there, loading another page if needed |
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
   parts when that switch is on (since 2026-12-10 the chosen part is warm orange and
   bachelor parts are blue; see [the look](#the-look-of-the-editing-layer)). Reason: the owner's rule that lines must not touch each
   other or cross wording cannot fail if no line is drawn. Lost with it: the dashed
   outline that showed a group as one thing. Whether a group needs to show as a unit
   is the open point "what counts as one component", and returns with presence in
   stage 3.
2. **Only a part can be chosen.** A click in the empty space of a card used to choose
   the card's first part; now it lets go of the selection.
3. **The page's own "Core Blocks" list stays visible** inside the frame, although the
   contents bar now does the same job. Hiding it would change the page's width and
   show something a student does not see. (2026-12-10: the owner resolved the
   repetition the other way round. The page's list stays and the contents bar went.)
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
| R6 | The tint-only view identifies individual parts but no longer communicates the comparison/card/field grouping. Retain tints; show a selection breadcrumb and optionally a group highlight before presence and component proposals are designed. The owner has not yet settled the component level. | Builder choice 1; direction record Open | Design question | Location line taken out again by the owner on 2026-12-10 (see the Log); the whole-block tint and the window on the whole block remain as the answer to this finding. As first built (Claude): the tools bar says where the chosen part is — page › section › block — beside its kind and audience. Asked whether the group should be marked too, the owner answered (2026-12-09): “일단 전체를 여는 게 맞을 것 같애” — for now the whole should open. Built as Claude reads it: the chosen part keeps its tint and the whole block it belongs to (a card, a panel; for a bachelor part the block it sits in) carries a fainter one. Shown both ways side by side, the owner then settled the window (2026-12-09): “전체로 열고 해당 부분으로 바로 시작할수 있게 위치를 잡아주는게 좋을 것 같다” — open on the whole, and position it so that work starts at that part. Built: the window is named after the block and lists every part of it under the name of its kind, with a bachelor part that sits inside it in its place; it is scrolled to the part that was opened and the cursor is in it. The part the cursor is in is the chosen part: the page mark, the tools bar and the styles follow it. “Whole” here is one catalogue block; the larger visual group (all thirteen blocks of the comparison) is neither marked nor opened. | Done: location line, whole-block mark, whole-block window |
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

## Stage 2: what an author can do to a part

Built 2026-12-10 (Claude). The list of actions comes from
[Points for discussion](workspace-remodel-direction.md#points-for-discussion-what-an-author-can-do-to-a-part),
where the owner said nothing is missing from it (2026-12-08) and that all three sizes
of adding are probably needed (2026-12-06). **Nothing else about these actions is
decided.** The lab shows each one so that it can be looked at; the panel says so on
screen. Decision 12 (wording and styles only, no free placement) still stands for the
Workspace.

### First: identities and a list of operations (R5)

- Every part has a lab identity, `item.id`, given when the page is read: for a part
  the page has, its storage name as before (`path#field`, or the slot); for something
  added in this visit, `new-N/…`. A larger thing (a card, a section) is named by the
  first part inside it and the number of steps up from it, for example
  `c2.block-12#fn-card-title^1`.
- What the author does is `state.ops`, an array in the order it was done. An entry has
  `type`, `chapter`, `who` (`''` for Common, else a bachelor id), `targets` (identities)
  and `places` (how an author would name each target, for the list of changes).
  Types: `words`, `style`, `kind`, `differ`, `inline`, `add`, `move`, `off`.
- A part has one entry of a type; a later one replaces it. Moves and marks inside
  wording are kept one by one, because their order matters. One style click that
  reaches ten parts is one entry with ten targets.
- When a page is read, the hub replays the list: `actions.replay` first (what was
  added, moved, taken out, re-kinded, made to differ, marked), then wording and style.
- “Changed in this visit” and “Undo all changes” read from this list (`changes()`).
  Each line can be taken back by itself (`undo(key)`); the page is then read again and
  the rest replayed. Taking back something added takes along what was done to it.
- `key()` and stored paths are unchanged for parts the page has. The four shared
  exports of `group-model.js` are untouched; `group-model.js` did not change.

### Built

| # | Action | What happens |
| --- | --- | --- |
| 1 | The panel | “Add, move, hide” in the tools bar opens a panel for the chosen part. It lists what can be done at three levels: the part, the repeated thing it belongs to (a card, a technique, a paragraph), and its section. What is not possible is shown with the reason |
| 2 | Add, size 1: one more of the same | “Add another card after it”. A copy of the shape is put after the chosen one, with the name of each kind where wording will go, and opens in the window. A technique gets a tab and a panel together. The copy behaves like the page’s own cards and tabs |
| 3 | Add, size 2: a part inside a block | “Add a part after this one”, by kind. The new part takes the look the page gives that kind |
| 4 | Add, size 3: a section | “Add a section after it”: the section tag, a title and one paragraph, shaped after the section worked in. It appears in the Map |
| 5 | Where it will go | Hovering or focusing an add button shows a filled label on the page at that place before anything is added (“the line and button label show the destination”, direction record). A label and not a line, so it cannot touch the page’s lines |
| 6 | Move | “Move earlier” and “Move later” among neighbours of the same shape: cards, techniques, paragraphs, list items, sections |
| 7 | Hide, then delete | Owner, 2026-12-10: “숨기기만 두고, 나중에 숨기기 목록에서, 삭제를 하지 뭐” (keep only hiding; deleting is done later, from the list of hidden things). On the page a part, a card or a section can only be hidden: dimmed while editing, absent while reading. Tools in the side area lists what is hidden, on every page; there each one is shown again or deleted. Deleted: gone in both modes; it stays in the list of changes and can be taken back in this visit. Claude built the list now, reading “later” as the author’s order of work and not as a later stage |
| 8 | Another kind | A select in the panel. The part takes the look of that kind on this page and is named by it everywhere. Only the look changes |
| 9 | Different for one bachelor | “Different for Psychology” (the bachelor shown). From then the wording typed is that bachelor’s; the others keep the Common wording. “Common again” takes it back |
| 10 | Emphasis and link | In the window: select words in a wording box, then Emphasis or Link (with an address). The run is split and shown as its own box |
| 11 | What no longer fits | After adding or moving, a row that was one line and now wraps, or is newly wider than its space, is reported in the status line. It is not prevented |
| 12 | The list of changes | Under Tools in the side area: one line per part for wording, style, kind, marks and differing; one line per thing added, moved or taken out; each with its own undo |

### Builder's choices, not decisions

1. **What repeats is found by shape**: the nearest element at or above the part that
   has a neighbour with the same tag and first class name. Nothing on the pages names
   these. Their names on screen (card, row, step, technique, column, paragraph, list
   item) come from a short list in `actions.js`, otherwise the kind’s name or “group”.
2. **A copy takes its shape from the page as it was read**, not from its neighbour as
   it stands now. So wording, styles, marks and added parts of the original are not
   copied. This answers “copy of its neighbour, or a list of templates” with the
   first, as a candidate.
3. **Not offered** for what the page’s own script counts when it loads (the stepper,
   the carousel), drawings, tables and the step bar. One more would break the page.
4. **Structure is Common.** Adding, moving, hiding and deleting apply to every
   bachelor. Hiding something for one bachelor only is not offered.
5. **The numbers on technique tabs follow the order** after adding, moving or deleting.
   They are the page’s own text, not wording.
6. **A new section copies the section tag as it is** (“Section 1”) and is not added to
   the page’s own “Core Blocks” list. Its name in the Map stays “New section”. Since
   the contents bar went (2026-12-10) the Map is the only list that shows it.
7. **Kinds offered**: sub-heading, title, concept, body, caution, evidence, note,
   notice, and of those only the ones this page has, because the look is read from
   the page. So C2 offers no caution.
8. **Different for one bachelor is not asked through the bachelor chooser**: the button
   names the bachelor shown, and pressing it counts as the choice of decision 5.
   Under another bachelor the part shows no sign that it differs for one.
9. **“Common again” lets go of that bachelor’s wording and of every mark in the part.**
   Kind and style stay, since they are Common.
10. **A mark cannot be taken out singly**; “Undo changes to this part” takes them all.
    A link without `http`, `https` or `mailto` gets `https://`.
11. **Taking one line back reads the page again.** It is slower than undoing in place
    and cannot go wrong.
12. **The panel sits on the right**, over the page’s own list, clear of the side area;
    on a narrow screen above the tools bar, at most 60% of the height. Escape closes
    it from the lab’s own controls; inside the page Escape lets go of the part.
13. **Everyone gets every action.** Which ones only an administrator gets waits for
    roles in stage 3.

### Not in stage 2

- Pictures and diagrams; a whole new page (direction record: “adding that the three
  sizes do not cover”).
- How adding, moving and removing appear as a proposal (stage 3).
- Typing a bachelor example for a copied technique: the copy shows an empty
  placeholder there.
- A bookmark on something added does not survive that addition being undone.
- Dutch.

### Checked

- `sh checks/run-tests.sh`: 69 files pass. `lab-group-model.test.cjs` now also reads
  `actions.js` for storage and editor scripts and expects five scripts on the page.
- `workspace/tests/lab-actions.browser.cjs` at 1440×900 (the panel also at 390×844),
  external requests blocked: the panel and its three levels; a copied card (placeholders, typing, its
  own open and close); moving, several steps as one; hide (edit and read), no delete
  in the panel, delete and show again from the list of hidden things;
  the list of changes; one line undone with the rest replayed; another page and back;
  undoing an addition with what was done to it; another kind and back; different for
  one bachelor across bachelors and back; emphasis and a link, replay and reset; a
  seventh technique with its own tab and panel; a caution added inside it; a new
  section in the contents and moved; all of it under another bachelor; the stepper
  refused; Undo all; the panel on a narrow screen. No page errors.
- `lab-view.browser.cjs` (stage 1) and `page-editing.browser.cjs` still pass.
- Not checked: touch screens, screen readers, Safari and Firefox, keyboard-only use of
  the panel beyond focus staying on the action used, very long pages of operations.

### For the reviewer

Things Claude is least sure of, in the order worth probing:

1. Replay. Sequences that mix adding, moving and deleting with rewording and marks,
   then another page or bachelor and back. The claim is that replay gives the page
   the author left.
2. Undo of one line when later lines depend on it (a move of something added, a part
   added after a part that is then deleted).
3. Marks inside wording typed before and after the mark, and across bachelors.
4. Whether `hub` is too wide an opening between the two files.
5. Whether three levels in one panel read clearly, and the names of the levels.

### Review (Codex)

| # | Finding | Where | Severity | Answer | State |
| --- | --- | --- | --- | --- | --- |
| R12 | In C2 add a card after Perception, rename it, copy that card, rename the second copy, then undo the first addition. Both cards disappear but the second copy's rewording stays in Changed in this visit. Remove dependent operations transitively and retain unrelated targets. | group-view.js, undo | High before proposals reuse this list | Fixed. `undo` now follows what was built on the addition as far as it goes: an addition made from it or after it, and from that one in turn; every target inside any of them is dropped from every step. A step that also reaches other parts keeps those (a style on ten titles keeps the eight that remain). A move that only named the thing as a neighbour keeps its other neighbour; with neither left it is dropped. Browser check: copy of a copy, both reworded, a style across all titles, undo the first | Fixed 2026-12-10 (Claude); regression cases rerun successfully by Codex 2026-12-10 |
| R13 | Mark two ranges of a Common paragraph (emphasis and link), switch it to Psychology-specific and immediately back to Common. Under Pedagogical Sciences both original Common marks are gone and the change list is empty. Preserve the Common marks when removing the bachelor override. | actions.js, commonAgain and unmark | High for scope isolation | Fixed. “Common again” now drops only that bachelor’s entries (differ, wording, marks) and builds the part’s wording again from what the list still holds: the Common marks in order, then the Common wording. “Undo changes to this part” still takes everything. Browser check: the review’s case, another bachelor, and the same with bachelor wording typed in between | Fixed 2026-12-10 (Claude); regression cases rerun successfully by Codex 2026-12-10 |
| R14 | Add a Body after the Perception title, type in it, close the window, select the new body and ask for another body of the same shape. The panel offers the action and then refuses it. Support a copy of an authored part or disable the action with a reason. | actions.js, unitOf, copyOf and add | Medium | Fixed by supporting it. One more of a part that was added in this visit is another part of its kind, placed after it; it is recorded as “part after” that part, so it goes when that part is undone. Browser check: body after a title, another body from it, undo the first | Fixed 2026-12-10 (Claude); regression cases rerun successfully by Codex 2026-12-10 |

Independently reproduced R12–R14 in isolated Chromium at commit `79478bd`. The stage 2 actions and Workspace page-editing browser checks passed. The stage 1 browser check timed out at line 104 in this environment: after bookmarking with the editing window open, the popup intercepted a click on the C2 section heading. The automated check could not verify that transition here. Production data was not used.

Answer on the stage 1 check (Claude, 2026-12-10): where the editing window stands depends on the browser's fonts, and in Codex's run it stood over the section heading the check clicks next. The lab behaved as meant; the check assumed a layout. It now sends the click to the heading itself. Not rerun in Codex's environment.

### Open: deleting needs more work

Owner clarified to Codex, 2026-12-10: “페이지에서 바로 삭제할 수 있게 변경”.
This supersedes the earlier hidden-list-only rule for the Lab.

- Actions now offers Delete for the selected part, repeated unit (such as a card),
  and section. It asks for confirmation, then removes that target; hiding first is not required.
- Hide remains a separate action; hidden items can still be shown or deleted from Tools.
- Owner follow-up: put an × on the highlighted item’s corner. Built locally: hovering
  a part shows a corner button; crossing onto it retains that target. It deletes only
  that highlighted part, even if another is selected. The selected part also offers
  it for keyboard/tap use. It is absent in reading and while the editor is open.
  It is outside the aria-hidden visual-mark layer and names its deletion target.
- Deletion uses the existing replayable operation and is undone from Changed in this
  visit. Direct deletion of a visible target restores it visibly when undone.
- All changes remain in memory. No saving, server changes, or publishing was added.
- Verified in Chrome: direct delete at all three levels, cleared selection, navigation
  away and back, undo; existing hidden-list deletion and R12–R14 regressions pass.

### Recent-update analysis and control alignment (Codex, 2026-12-10)

Requested scope: recent-update analysis with improvement proposals, the floating
control panel, and deletion. The owner specifically wants its cells and positions
aligned: “칸의 폭이나 위치가 제대로 정렬되지 않은게 … 딱딱 떨어졌으면”.

Strengths worth preserving:

- Reading remains the page itself; editing controls have their own visual treatment.
- Floating controls reclaim the top of the page. Turning and tucking them preserve
  access without permanently reserving a column.
- Operations replay after page changes and can be undone individually. R12–R14's
  regression checks pass on the current code, including dependent additions and
  Common/bachelor mark isolation.

Implemented locally:

- Desktop flat panel: 480px, common left/right edges for both rows, equal-width action
  cells. Upright: 206px with all controls filling the same column. Controls are 28px
  high with 6px cell gaps; the existing larger touch targets remain.
- Grid geometry stays fixed when selection changes, preserving double-click behavior.
- The action menu is named Actions, so its name includes the new deletion use.

Further proposals (not implemented or approved):

1. Make the affected part/card/section visually explicit while pointing at Delete,
   especially for a whole section. Keep direct deletion and existing undo.
2. Probe short desktop viewports and real touch dragging; existing browser checks
   cover 1440×900 and 390×844, not every height, touch device or browser.
3. Extract the floating control positioning into a dedicated module before adding
   collaboration UI. Its drag, orientation, animation and tuck logic now share the
   main page hub; separating that concern would simplify later changes.
4. Decide whether undoing deletion of an already-hidden target should restore Hidden
   or Visible. Current operation replacement returns Visible; this turn does not
   silently change that established behavior.

### Navigation after the owner's remark of 2026-12-10

Owner, looking at the lab: “위에 네비게이션 바 있잖아, 생각해보니까 오른쪽에 있는데 굳이 또 위에
있을 필요가 없지 않나” (the navigation bar at the top: on reflection, it is already on
the right, so it need not be at the top as well). Claude read this as a decision and
took the contents bar out. It changes the first half of decision 13 for the lab; the
side area of that decision is untouched.

What does the job now:

- **The page's own list** on the right: the three pages, the sections of the one
  being read, a mark on the section in view. Its links to another page are followed
  by the lab, which keeps the course and language fixed and replays the visit's list.
- **Map** in the top bar: all three pages with every section at once, “You are here”,
  and a way to each. Unchanged.
- Bookmarks under Priority in the side area. Unchanged.

What the page's own list does not do, measured on the pages as they are:

1. It is shown only while the page area is at least 1100px wide. Narrower (a phone, or
   a laptop with the side area open) the page shows its own folded “Core Blocks
   Navigation” at the top of the page instead.
2. It lists three sections per page under short names. C3 has four; “Building your
   prompt” is not in it. That is the page's own gap and students have it too. The Map
   lists all ten.
3. The sections of the other two pages show only after that page is unfolded.
4. A section added in this visit is not in it, and a hidden one is not marked there
   (builder's choice 6 of stage 2). The Map shows both.
5. “Add, move, hide” opens on the right, over this list (builder's choice 12). While
   the panel is open the list is partly covered. Not changed; raised for the owner.

Checks: `lab-view.browser.cjs` now asserts there is no contents bar, reads the ten
sections from the Map, and goes around by the page's own list and the Map.
`lab-actions.browser.cjs` reads the new section from the Map.

### The look of the editing layer

Owner, 2026-12-10: “이 편집부분의 테마를 너무 기본의 모듈과 맞추지 않았으면 좋겠는데. 오히려
모던하고 심플하게 가는게 좋아. 맥킨토쉬감성으로다가.” (the editing part should not
follow the module's theme; modern and simple, in the manner of the Macintosh). Then,
with a picture of frosted-glass cards on a warm ground: “이런 블러를 활용하는 것도 좋고”
(using blur like this is good too).

Claude drew seven example looks as pictures, each on the same scene with the module
page left as it is:

| | Look | In short |
| --- | --- | --- |
| A | Light | A present-day macOS window: light grey bars, white window, one blue |
| B | Mono | White and black only; no button borders |
| C | Dark inspector | Dark panes over the light page; one blue |
| D | Classic Macintosh | Black hairlines, striped title bar, hard shadow |
| E | Glass, warm | Cream frosted glass, pill controls, one dark accent, thin title |
| F | Glass, floating tools | White glass; the tools as a capsule over the foot of the page |
| G | Smoked glass | C with blur |

**The owner chose E**, and after seeing it built said of its cream ground “크림색은
헷갈리긴 하네” (cream is confusing). Claude read that as: too close to the pale module
page to tell tool from content. Four other grounds were drawn (Stone, Graphite bars,
Mist, Lilac); **the owner chose Lilac**. Built the same day:

- Everything the lab draws: the banner, the bar, the tools bar, the side area, the
  “Add, move, hide” panel, the Map, the editing window, the marks on the page and the
  label that shows where something will be added. The module page is not touched.
- Ground: lilac (a pale violet grey), with ink of a dark violet. Controls: filled pills without border lines; what is switched on, and
  “Edit selected part”, are filled dark. Typeface: the system's own (San Francisco on
  a Mac, Segoe UI on Windows); no font is loaded.
- Glass (a translucent lilac pane that blurs what is behind it): the editing window,
  the actions panel and the Map. The bars and the side area are not glass, because
  nothing is behind them.

Builder's choices, not decisions:

1. **The chosen part is marked warm orange** (the examples had it), a fainter one under
   the pointer and on the whole block. **Bachelor parts moved from amber to blue**, on
   the page and in every tag: amber next to orange could not be told apart, and violet
   (tried first, with the cream ground) cannot stand on a lilac ground. The owner was
   asked about this colour and has not answered. Added parts stay green.
2. **In the editing window the parts now scroll in a pane of their own**, between the
   title and the styles. Before, they scrolled under both; through glass the wording
   showed, which breaks the rule that nothing crosses wording. The first try, letting
   the title blur what passes under it, did not blur in Chrome.
3. **The head of the actions panel is not glass** for the same reason: the panel
   scrolls as one piece under it.
4. **How much glass**: 68% lilac over a 30px blur. Over the pale module page little
   shows through, which the owner was told with the examples; over the coloured
   column heads it glows. Labels on the glass are darker than elsewhere so that they
   stay readable over the darkest part of the page (worked out, not measured).
5. **Where glass is not drawn or not wanted** (a browser without it, or the system
   setting for less transparency) the panes are plain lilac. Where the system forces
   colours, controls get their outlines back.
6. **The tools bar is 4px taller** (52px): with pill buttons it changed height when a
   part was chosen, which the stage 1 check for R11 caught.

7. **Motion** (owner: “전체적인 페이드 인아웃 효과 조정”, adjust the fading in and out
   overall). Before, only the window faded, on the module's own timing (0.38s), and
   the tools bar slid in but went at once. Now everything the lab brings in or takes
   away fades the same way: in over 0.2s, out over 0.14s. Each came from where it
   belonged: the tools from above, the side area from its edge, the panel from the
   tools bar, the Map and the window from a slightly smaller size. (Since the owner's
   word later that day the Side menu and the panel come as the Map does, from a
   slightly smaller size; see the Log.) The page itself
   fades out while another page is read and in when it is ready. Buttons change colour
   over 0.12s. The marks on the page do not fade; they move with the pointer. Where
   the system asks for less motion, nothing moves. The numbers are Claude's.
8. **A pane going away is still in the layout for 0.14s.** The browser checks now wait
   for it to be gone instead of asking at once.

### The controls float

Owner, 2026-12-10: “edit mode map 이렇게 있는거 위에 상단에 하기엔 좀 아깝고, 클로드
펫처럼 뭔가 떠다니고 위치를 자유롭게 둘 수 있도록 해보면 좋을 것 같은데” (the top is
too good a place to spend on Edit mode, Map and the rest; better something that floats,
like the Claude pet, and can be put anywhere). Claude built its reading of that the same
day. The owner looked at it and went on from it (upright by the side, put away), which
Claude takes as the reading being right; the owner has not said so in words.

Built: the bar (Edit mode, Map, Side area, Course) and the tools bar are one pane of
glass over the page. The page now starts right under the banner in both modes.

Builder's choices, all open:

1. **It starts at the foot of the screen, in the middle**, 12px up (20px until it was
   made to rest at an edge; see “Always at an edge”).
2. **How it is moved**: by a grip (a short bar at its top, in the middle), by any empty
   part of the pane, with the arrow keys on the grip (16px a press); a double-click on
   the grip puts it back. It cannot leave the screen. Since “Always at an edge” it is
   free only while held.
3. **Its place is kept as the distance from the nearer side and the nearer of top and
   bottom**, so it grows away from the edge it was put at when the tools come in. Kept
   for the visit only; the lab stores nothing.
4. **With the tools in it the pane has one fixed size.** At first 740px wide and two
   rows; since the owner's remark the same day that the flat pane was needlessly long
   (“좌우로 불필요하게 길지 않아?”), as wide as its first row needs (475px with “AWS I”)
   and three rows: the tools are two short rows, what is chosen and where, then what
   to do with it. The course menu is as wide as the course it shows, not as the
   longest name in it. The place is now read in full where it was cut before; only a
   long bachelor tag still cuts it with “…”. This is the R11
   guard in its new form: a pane that grew when a part was chosen could come under the
   pointer between the two clicks of a double-click.
5. **The editing window keeps clear of the pane** until the author moves the window: it
   takes the room above the pane or below it. Before, it was centred in the page.
6. **The “Add, move, hide” panel hangs from the pane**, below it or above it,
   whichever has more room, ending at the pane's right edge, and moves with it.
7. **The status line** (“Loading the module page…”) is no longer shown in the pane,
   only read out; the page itself fades while it loads. A warning is still shown.
8. **The banner stays** as a line across the top.
9. **On a narrow screen (760px and under) nothing floats**: the controls are a bar
   above the page and the tools a bar under it, as before.

What it costs: the pane lies over the page wherever it is, so it covers some wording or
some part until it is moved.

Checked in Chrome at 1440×900 and 390×844 (`lab-view.browser.cjs` step 3b,
`lab-actions.browser.cjs`): the page starts under the banner; the pane keeps its size
and place when a part is chosen; drag, arrow keys, the edge of the screen and the
double-click; the window above and below the pane; the panel beside it; no pane on a
phone. Not checked: touch dragging on a real tablet, Safari, Firefox.

### Upright by the side

Owner, 2026-12-10, after seeing the floating pane: “옆쪽으로 가면 세로로 배치되게
해줄래? … 그 전환 애니메이션 프레임수를 높여서 부드럽게 갈 수 있도록 해야돼. 먼저
그 옆쪽의 영역적 정의를 내려야 되는데” (by the side it should be laid out upright; the
turn must be smooth, with more frames; first the side has to be defined). Claude drew
three ways to divide the screen: A, a band of fixed width along each side; B, by the
nearest edge; C, a share of the width. Claude recommended A. **The owner chose B.**

Built:

- **The side** is wherever the left or right edge of the screen is nearer than the top
  or bottom. There is no free zone: every place is either flat or upright.
- **Upright**, the pane is one column 206px wide, one thing to a row: grip, Edit mode,
  Map, Side area, the course menu, then the tools. The controls keep their own widths.
- **The turn** takes 0.38s and is drawn at the screen's own rate (60 or 120 frames a
  second): each control slides from its old place to its new one, the pane slides to
  where it belongs, and the glass changes size under them, all with one timing. The
  same drawing is used when the tools come in or go. No motion where the system asks
  for less.

Builder's choices, all open:

1. **The point judged is the grip**, and the grip moved from the left end of the pane
   to its top, in the middle. With the grip at the left end, dragging the flat pane
   straight up from its starting place turned it upright half way: the pointer was
   370px left of the pane's middle, inside the left zone. Found by the browser check.
2. **24px of slack**: the pane turns only when it is 24px past the line, either way,
   so it does not flicker on the line.
3. **Corners of the screen** leave the pane as it is.
4. **Upright, the tools have one fixed height** (102px; 204px until the pane was
   lowered), for the reason given under “The controls float”, 4.
5. **The panel stands beside an upright pane**, on the side with more room, level with
   its top. **The window opens beside an upright pane** that is in its way.
6. **The arrow keys** can push a flat pane on against the side until it turns, though
   the flat pane itself cannot go further.
7. **The glass is drawn by `::before`**, so its size can be drawn frame by frame
   without the controls being stretched.

Checked in Chrome (`lab-view.browser.cjs` step 3c): flat in the middle and near the
top; upright near the right; the pane, its glass and every control are in motion after
a turn and arrive; every control inside the upright pane; size and place kept when a
part is chosen; the panel beside it; no turning back within the slack; the window
beside it; the keys; the double-click. Sampled frame by frame once by hand: 44 frames
in 0.71s in headless Chrome, values moving steadily. Not checked: a 120Hz screen, a
real hand on the pointer (the check jumps the pointer in steps), a window too low for
the upright pane (about 440px in edit mode), touch, Safari, Firefox.

### Put away at the side

Owner, 2026-12-10, with two pictures of a phone's mini player: “그 유튜브 프리미엄할때
화면에 미니 플레이어 사이드로 빠지면서 숨겨지는 그런 기능도 가능한가” (can it also slip
off the side and hide, like that mini player), then “지금 만들고”.

Built:

- An upright pane held by the pointer can be pushed out over the side it stands by,
  until only a strip of it is on the screen.
- Let go with more than a third of it off the screen, it slides away (0.3s) and a
  **tab with an arrow** is left at that edge, at the pane's height. With less, it comes
  back inside.
- The tab brings it back: a click, Enter, or a pull inwards. Dragged up or down, the
  tab moves along the edge and the pane comes out level with it.
- With the keys: pushing on against the side with the arrow keys puts the pane away;
  the focus goes to the tab, and back to the grip when it returns.
- Away, the controls cannot be used, the “Add, move, hide” panel closes, and the
  window no longer makes room for the pane.

Builder's choices, all open:

1. **Only an upright pane can be put away**, so only at the left and right. A flat
   pane at the top or foot cannot.
2. **A third of the pane** off the screen is the line between going and coming back.
3. **The pane stays away when a part is chosen.** Claude asked the owner whether it
   should come out by itself then; the owner did not answer that and said to build.
   Parts can still be chosen, and edited in the window, with the pane away; Map, Side
   area, Course, Bookmark and “Add, move, hide” need it brought back.
4. **It is not remembered**: after a reload the pane is at its starting place.
5. **On a narrow screen** there is no pane and so no tab.

Checked in Chrome (`lab-view.browser.cjs` step 3d): a small push comes back; a long
one puts it away on the right and on the left, tab at the edge; the page is not moved;
a part is chosen and edited with the pane away; the tab dragged along the edge; click,
Enter and the pull inwards bring it back, upright, level with the tab; focus; the
panel closes; no tab on a phone. Not checked: touch, Safari, Firefox.

Raised and dropped the same day: a preview pane beside the page, opened like a tab.
Owner: “오케이 빼고” after Claude's answer that the page being edited is already the
preview and that a third column would push the page into its narrow layout.

Checked: both lab browser checks pass at 1440×900 and 390×844 with the new look; the
screenshots were looked at one by one (window, panel, side area, Map, bachelor choice,
phone). The fades were measured in Chrome: each of the five panes and the page is part
way at 50–100ms and settled at 400ms, both ways. Not checked: Safari and Firefox, Windows (another typeface), forced colours
and reduced transparency in a real system, contrast with a measuring tool.

### Always at an edge

Owner, 2026-12-10: “아까 컨트롤 바 영역구획 가장 가까운 변 포맷으로 바꿔줘. 항상
가장자리에 있도록” (use the nearest-edge division for where the controls are too, so
that they are always at an edge). Until then the nearest edge decided only the pane's
shape, and the pane stayed wherever it was let go.

- Held, the pane follows the pointer freely and turns as before.
- Let go, it slides (320ms) to the edge its grip is nearest to: lying flat to the top
  or the bottom, upright to the left or the right. It keeps its place along that edge.
- The gap to the edge is 12px on all four sides. The top edge is the foot of the
  banner, so the banner is not covered. The starting place is the bottom, in the
  middle, at the same 12px (it was 20px).
- Arrow keys on the grip: along the edge, 16px a press, and on past a corner the pane
  turns onto the next edge; away from its edge, it goes to the edge opposite; on
  against a side, an upright pane is put away as before; on against the top or
  bottom, a flat pane stays.
- Put away, the tab, the double-click, the window keeping clear and the panel are as
  they were.

Claude's choices: the 12px, the banner as the top edge, that the pane is free while
held instead of sliding along the edges, and what the arrow keys do across an edge.

Checked in Chrome at 1440×900 (`lab-view.browser.cjs` 3b to 3d). Not checked: a real
hand, touch, Safari, Firefox, a window so low that an upright pane does not fit.

### Side menu, over the page

Owner, 2026-12-10: “side area 도 side menu 로 바꾸고, 다른 팝업창이나 컨트롤판과 같이
… 오버레이되도록 해줄래? 그러면 본문이 겹치려나” (rename it Side menu and lay it over
the page like the other panes; would it then overlap the text?).

- The name on the button and in the labels is **Side menu**. File, id and class names
  keep “side” (`side-area.js`, `#lab-side`); older parts of this record still say
  “side area”.
- It no longer stands beside the page and makes it narrower. It is a pane of the same
  glass as the controls and the panel, 320px wide, 12px in from the left, top and
  bottom of the page, over the page.
- Where the floating controls are in its way it stands clear of them: beside an
  upright pane at the left, under a flat one at the top left, over one at the bottom
  left.
- On a narrow screen it covers the whole page, as before.

The owner's question, answered by measuring (Chrome, C2): yes. Open, it covers the
left of the text column: 243px of 960px at 1440px wide, 292px of 897px at 1280px.
What is under it cannot be read or clicked until it is closed; two steps of the
browser checks had to close it first. This replaces the earlier rule “beside the page,
never over it on a wide screen”.

Shown the overlap and asked whether it should go to the right, where it would lie over
the page's own chapter list and not over the text at 1440px and 1280px wide, the owner
answered (2026-12-10): “왼쪽 그대로” — it stays on the left, over the text.

Checked in Chrome at 1440×900 and 390×844. Not checked: Safari, Firefox, touch.

### The map beside an upright pane

Owner, 2026-12-10: “세로 모양일때 맵의 제목은 옆으로 새 창 팝업해서 거기서
디스플레이해”, and of how it should come: “아이폰 다이나믹 아일랜드를 오마주해”.

- Where the controls lie flat, Map is the dialog over the page, as before.
- Where they stand upright, Map opens a small pane beside them (300px wide, one column
  of titles, no note, on the side with more room, level with the pane's top). The page
  stays in use under it. It is the same list in the same element (`#lab-map`, class
  `is-beside`), opened with `show()` instead of `showModal()`.
- The homage is in the motion, drawn by `lab/contents.js`: the pane grows out of the Map
  button with a spring (460ms, a little past its size and back), its titles appear when
  it has most of its shape, and it goes back into the button (260ms). Under reduced
  motion it appears and goes at once.
- It closes on the Map button, its own close button, Escape (focus back on Map), a
  title, a click in the page or anywhere outside the controls, another control of the
  pane, and at once when the pane is laid flat or put away. Moved while upright, the
  pane takes it along. The actions panel and it stand in the same place, so opening
  one closes the other.

Claude's choices, not the owner's: the pane keeps the lab's lilac glass (the island of
a phone is black); the spring's timing; that it does not dim the page.

Not checked: a real hand, touch, Safari, Firefox, a screen lower than the list (it
scrolls inside itself; seen only at 900px high, where it is 685px).

## Stage 3: working together

Built 2026-12-11 (Claude), after the owner said “3단계 시작”. It shows decisions 3 and
6 to 10 of the direction record. **There is no server and nobody else is there.**
Three colleagues (Mila, Jonas, Noor) are made up in `lab/together.js` and are named
“sample colleague” wherever they show. Everything is held in memory and is gone on
reload, as in the earlier stages.

**Overtaken on 2026-12-11.** After it was built the owner replaced personal drafts
and proposals with one working copy, several options per box with a star, a key on
the open box, and closing a version
([decisions 25 to 30](workspace-remodel-direction.md#decisions-workspace)). What is
below describes the lab as it is, which is the earlier model.

| Part of stage 3 | Under decisions 25 to 30 |
| --- | --- |
| Names on blocks, on the page, in the Team tab and on the Map | Stays; the box also locks, and opens read-only for the others |
| “Play a moment”, the Team tab, the role switch, the marks layer and how names are placed | Can stay |
| “Your draft”, proposing, withdrawing | Goes. Saving is “overwrite” or “save as a new option” |
| Proposals side by side | Becomes the options of a box, shown in the editing window, with a star |
| Apply and dismiss; `state.settled` | Goes. The administrator closes a version: per box, the starred option by default, compared with the student site, then publish |
| Builder's choices 2 to 7, 14 and 15 below | No longer questions. What the new decisions leave open is in the direction record, [working together after 2026-12-11](workspace-remodel-direction.md#points-for-discussion-working-together-after-2026-12-11) |

### Built

| # | Item | From | What it does now |
| --- | --- | --- | --- |
| 1 | My draft | Decision 6 | What the author changed in this visit (the list of operations of stage 2) is the draft. A block the draft reaches carries “Your draft” on the page; the Team tab lists those blocks. Nobody else is shown it |
| 2 | Proposing | Decision 7 | From “Your draft” the proposals of that block open; “Propose this draft” submits what the draft does to that block. From then the block carries a count (“1 proposal”) and the proposal is listed for the team. Changed again afterwards, the block says “Changed since proposed” and the draft can be sent as an update. The author can withdraw it |
| 3 | Side by side | Decision 7 | One pane per block: “On the page now”, then one column per proposal waiting, then the author’s own draft if it is not what was proposed. Each column shows every part of the block as that proposal would leave it; a part that differs is tinted and says “changed”. What a proposal does besides wording (a style, a kind, something added, moved or taken out) is listed under it as “Also in it” |
| 4 | Deciding | Decisions 7, 10 | Viewing as administrator, each proposal has “Apply this one” and “Dismiss”. Applied, its wording is the page’s own from then on, for every bachelor it concerns and on every later reading of the page in this visit, and the other proposals waiting on that block are closed as “not chosen”. Viewing as team member, the same pane shows no such buttons and says who decides |
| 5 | Two roles | Decision 10 | “Viewing as” in the Team tab switches between team member and administrator, to try both (`?role=admin` in the address starts as administrator). In the Workspace a person has one role |
| 6 | Presence | Decision 9 | The block a sample colleague has open carries a tint and the colleague’s name, on the page (while Edit mode is on), in the Team tab (“Who is here”, each a way there) and on the Map. Nothing is locked: the block can be chosen and edited as any other |
| 7 | The Map | Decision 3 | Each section says who has a block open in it and how many proposals wait in it. Under the three pages, “Waiting for a decision” lists every block with proposals, on all three pages; a row opens that block’s proposals, going to its page first if needed. The Map gives way to the proposals and comes back when they are closed, so deciding is done from the Map without two panes lying on each other. Beside an upright pane (the small form) only the names and counts on the sections are shown |
| 8 | Without reloading | Decision 8 | “Play a moment” in the Team tab: a sample colleague moves to another block and a proposal arrives on the page shown. The page is not read again; the name moves, the count appears, the Team tab and the Map follow, and a line says what happened. Once per page |
| 9 | Team tab | Decision 13 | A fourth tab of the Side menu: the role being tried, who is here, my draft on this page, what waits for a decision on all pages, what was decided in this visit, and the prototype control |

### How it is made

- `lab/together.js` holds the sample people, where they are, and the proposals
  (`AIWiseLab.together.team`). A proposal is a copy of the operations that reach one
  block, cut down to the parts inside it, with who made it and its state: `waiting`,
  `applied`, `dismissed`, `not chosen`, `withdrawn`.
- Which block an operation belongs to is asked of the page: the block of the part it
  names; for a card or a section, the block of the first part inside it.
- Applied operations go to `state.settled`. The hub replays them before the author’s
  own list when a page is read, and applied wording becomes the part’s own value: the
  part does not count as reworded, is not in “Changed in this visit”, and “Undo all
  changes” leaves it. (In `group-view.js`: `settled`, `stands()`, and `forget`,
  `reload`, `partsOf`, `originalWords` on `hub`.)
- The hub now says `paint` each time it draws its marks; `together.js` draws its
  names and counts then, in a layer of its own in the framed page. A click there is
  left alone by the hub.
- A sample proposal gets its wording when its page is first read: in English, on the
  block it was written for, a rewrite kept in the file; otherwise the page’s own
  wording with its last sentences left out. So Dutch has its own sample proposals,
  and a block whose content has changed still gets one.

### Builder's choices, not decisions

1. **One component is the block**, as in the editing window. Whether the larger
   visual group is a level too is still the open point of the direction record.
2. **After proposing, my wording stays on the page for me.** Other people’s proposals
   are not shown on the page, only counted there; they are read side by side.
3. **Applying one closes the others on that block** as “not chosen”. The decision
   says “applies one or dismisses them”; that the rest close at once is Claude’s.
4. **When my own proposal is applied**, the steps that were applied leave my draft,
   and so does anything of mine that added, moved or took out there (it would
   otherwise be done twice). Wording I typed after proposing stays as my draft.
5. **When someone else’s proposal is applied**, my draft on that block stays mine and
   still shows over it for me.
6. **A decision is not a step of Undo.** After my own proposal is applied, Undo and
   Redo start again from there. “Undo all changes” takes back my draft only, not what
   was applied and not what was proposed.
7. **A proposal carries everything my draft does to the block**, not only wording.
   What is not wording is only named in a line (“Also in it: hidden: Card …”), not
   shown. This is the open question “how adding, removing and moving appear as a
   proposal next to wording changes”, answered in the plainest way so that it can be
   looked at. A hidden section counts with the block of its first part.
8. **Names and counts show only while Edit mode is on.** Reading leaves the page as a
   student has it (stage 1). Decision 9 says “for everyone else, on the page”; whether
   that includes reading is not said.
9. **Where a name or count is drawn**: across the top edge of its block, near the
   right end, a little in from the corner where the delete button comes. Blocks often
   stand on each other with no room between, and wording keeps clear of a block’s own
   edge. Six places are tried against the lines of wording that show nearby, the names
   already placed and the delete button; the first free one is taken. **Pictures and
   icons are not checked.** Under the open Side menu they are covered like the page.
10. **People are berry** (`--person`), a colour used for nothing else; a block someone
    has open is tinted with it. Proposals waiting are the dark accent; “Your draft” is
    a white pill. What a proposal changes is tinted warm, as the chosen part is.
11. **My own presence is not shown** to me, and there is nobody to show it to.
12. **“Play a moment” instead of a clock.** Nothing arrives by itself, so that what is
    on screen does not change while the owner is looking at something else.
13. **Team is a fourth tab** and the four names are set closer (7px, was 12px) so that
    they and the close button fit 320px. No count on it: the counts are on the page
    and the Map.
14. **Proposals belong to a language.** What was applied in English is not shown in
    Dutch. Presence is the same in both.
15. **Only the author withdraws; only an administrator applies or dismisses.** An
    administrator who is also the author has all three.
16. **No note with a proposal.** A note attached to a change is stage 4.
17. **On a narrow screen the proposals pane is not glass**: it lies over the lab’s own
    bars there, and their wording would show through its own.

### Not in stage 3

- Anything real: accounts, a server, two browsers seeing each other, notifications.
- Proposing from another page: the Team tab says how many changes are on other pages
  and asks to open that page.
- Marking the changed words inside a part; the whole part is tinted.
- A proposal for one bachelor only is not told apart on screen from a Common one,
  beyond the line “made to differ for one bachelor”.
- Publishing Beta to the student site (decision 10, the administrator’s other right).
- Comments, change notes and the external reviewer (stage 4).

### Known rough edge

- A style or a kind that came with an applied proposal makes “Undo changes to this
  part” appear in the window for that part, and pressing it takes the style back for
  the rest of that reading of the page. Wording does not have this.

### Checked

- `sh checks/run-tests.sh`: all 69 test files pass; `lab-group-model.test.cjs` now
  reads `together.js` for storage and editor scripts and expects seven scripts.
- `workspace/tests/lab-together.browser.cjs`, headless Chrome, 1440×900 and 390×844,
  outside requests blocked: names and counts on the page, on no line of wording, not
  on each other, clear of the delete button, absent while reading; proposals side by
  side as team member (no buttons); a draft, proposed, changed again, updated,
  withdrawn, proposed again; the Team tab and that its four tabs fit; the role; a
  moment played with the page not read again; the Map’s marks and list with its 13
  places unchanged; a proposal applied from the Map, the other closed, the Map back;
  my own proposal applied and gone from my draft, Undo off; a block on another page
  opened from the Map; dismissing; applied wording after another page and after “Undo
  all”; Dutch with its own proposals; the pane on a phone, one column, no sideways
  scroll. No page errors.
- `lab-view.browser.cjs` and `lab-actions.browser.cjs` still pass.
- Screenshots looked at: page with names, the three-column pane as member and as
  administrator, Team tab, Map, after applying, phone pane, phone Team tab.
- Not checked: touch, a screen reader, Safari, Firefox, the deployed address; names
  beside pictures and icons other than the cards’ own “+”; C1 and C3 by eye (only by
  the automatic check of C3); a block with more than three proposals.

### For the reviewer

Things Claude is least sure of, in the order worth probing:

1. What my draft is after a decision (choices 4 and 5), with adding and moving in it.
2. Which block an operation is counted with, for a card, a technique and a section.
3. Where names are drawn on blocks that are not cards: tables, diagrams, the stepper.
4. Applied operations other than wording (the rough edge above), and across bachelors.
5. The four new members of `hub` and the `paint` event: too wide, or the wrong shape?

### Review (Codex)

| # | Finding | Where | Severity | Answer | State |
| --- | --- | --- | --- | --- | --- |

### Options of an arrangement

Built 2026-12-11 (Claude) at the owner's “Lab에 지어서 보기”, to look at one question:
how the before and after of a structural option is shown (decision 34 of the
direction record). It is the first piece in the lab of the model that replaced
stage 3's. The rest of stage 3 still shows the earlier model, so for now the lab
shows both; that is to be put right when stage 3 is rebuilt.

What it does:

- In the actions panel, under the card (or other repeated thing) chosen, “Compare
  arrangements” opens a pane for the row that thing stands in.
- One column per arrangement: “On the student site”, then the options, then “Not
  saved yet” while the page differs from the starred option.
- Parts are matched by what they are. A part the student site has carries the number
  of its place there into every column. A part that was added carries a letter (A, B,
  C), and a column without it leaves that row empty, so what follows stays level. Two
  additions in the same place have a row each. A moved part shows its number at its
  new place. Added, moved, hidden and deleted parts are tinted and labelled. Nothing
  is drawn between columns.
- The star marks the option the page shows. Moving it reads the page again with that
  arrangement.
- Changing the row on the page (add, move, hide) and coming back offers “Save as a new
  option”, “Overwrite option N” and “Put option N back”, as decision 26 has saving.
- Options 2 and 3 are samples made up in `options.js` (Mila moves one and adds one;
  Jonas adds two and hides one), so that there is something to compare at once.

How: an option is a list of the lab's own operations for that row. An arrangement is
worked out from the list without touching the page (`arrange`); the rows from the
arrangements (`grid`). Choosing an option puts its list in place of the row's own in
`state.ops` and reads the page again. `actions.js` lends `refOf`, `nodeAt`, `titleOf`,
`first` and `rowOf`.

The owner, shown screenshots of it on 2026-12-11: “이대로 좋아”. The comparison by
numbers and letters is decided (decision 34).

Builder's choices, all open: the name “Arrangement” and the button's; that an option
of this kind belongs to a row and not to an item; circles for numbers, dark circles
for letters; the warm tint for what changed; that the other stars wait while
something is not saved; that the pane covers the page, so the arrangement is looked
at after closing it; titles cut to one line.

Not in it: options of wording (the same idea, per item, in the editing window); the
key; closing a version; more than 26 additions; a row inside an added part; the
technique tabs were not looked at. Undo starts again after an option is chosen.

Checked: `workspace/tests/lab-options.browser.cjs` at 1440×900 and 390×844 (columns
and their order, letters on rows of their own, rows level, no cell on another, the
page following the star, not saved, save, overwrite, put back, a part that stands
alone, the phone); the other three lab browser checks and `sh checks/run-tests.sh`
pass. Looked at by eye: C2's functional comparison only. Not checked: touch, a screen
reader, Safari, Firefox, the deployed address.

## Stage 4

To be filled in when it starts. Its items are in the Status table above and, with
their standing as decision or candidate, under
[Decisions: Workspace](workspace-remodel-direction.md#decisions-workspace) and
[Raised in the notes](workspace-remodel-direction.md#raised-in-the-notes-not-yet-discussed).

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
  screen readers, Safari and Firefox.

- **2026-12-10** (Claude) The owner settled the last open point of stage 1 (styles
  for the part the cursor is in: “지금처럼”) and said to go on: “다음단계로 가보자”.
  Stage 2 built: `lab/actions.js` (new), the hub’s list of operations in place of
  the `edits` Map, the panel, the three sizes of adding, move, hide and delete,
  another kind, different for one bachelor, emphasis and link, a per-line undo in
  the side area. Includes: `group-view.css` `lab-15`, `group-view.js` `lab-17`,
  `actions.js` `lab-1`, `contents.js` `lab-13`, `side-area.js` `lab-14`
  (after the owner’s answer on deleting: css `lab-16`, `actions.js` `lab-2`, `side-area.js` `lab-15`). 69 test
  files and three browser checks pass. Waiting for Codex’s review.

- **2026-12-10** (Claude) Owner on taking out: only hiding on the page; deleting from
  the list of hidden things. The panel’s Delete buttons are gone; Tools in the side
  area has a “Hidden” list with “Show again” and “Delete”. The browser check covers it.

- **2026-12-10** (Claude) Pushed at the owner’s request, as two commits: the stage 1
  review round (Codex’s R1–R4, Claude’s R6–R11 and the whole-block window), then
  stage 2. Codex reviews stage 2 from the second commit.


- **2026-12-10** (Codex) Reviewed stage 2 at `79478bd`. R12–R14 include browser reproductions and expected outcomes. Stage 2 remains open for the builder’s response and owner review.

- **2026-12-10** (Claude) Codex's stage 2 review answered: R12 (undo of an addition
  follows everything built on it and keeps unrelated targets), R13 (“Common again”
  keeps the Common marks), R14 (one more of an added part) fixed in `group-view.js`
  and `actions.js`, each with a browser check that fails on `79478bd` and passes now.
  The stage 1 check no longer depends on where the window stands. At the owner's
  remark the contents bar above the page was taken out; the page's own list and the
  Map remain. Includes: css `lab-17`, `group-view.js` `lab-18`, `actions.js` `lab-3`,
  `contents.js` `lab-14`. 69 test files and three browser checks pass.

- **2026-12-10** (Claude) The owner asked for a look of its own for the editing
  layer, chose “E” (warm frosted glass) from seven examples, and it is built:
  `group-view.css` rewritten, the window's styles and the page marks in
  `group-view.js`, the insertion label in `actions.js`. The window's parts scroll in
  their own pane. Includes: css `lab-18`, `group-view.js` `lab-19`, `actions.js`
  `lab-4`. 69 test files and both lab browser checks pass.

- **2026-12-10** (Claude) The ground changed from cream to lilac at the owner's choice;
  bachelor marks are blue. One fade for every pane and for the page (0.2s in, 0.14s
  out), the window no longer on the module's timing. A side preview pane was raised
  and dropped. Includes: css `lab-19`, `group-view.js` `lab-20`, `actions.js` `lab-5`.
  69 test files and three browser checks pass.

- **2026-12-10** (Claude) The controls float: bar and tools are one movable pane of
  glass over the page, at the owner's remark; the window and the panel keep clear of
  it. New checks in both lab browser checks. Includes: css `lab-20`, `group-view.js`
  `lab-21`, `actions.js` `lab-6`.

- **2026-12-10** (Claude) The floating pane stands upright by the side of the screen,
  the side being where a side edge is the nearest edge (owner's choice B of three). The
  turn is drawn frame by frame; the grip moved to the top middle. Checks in
  `lab-view.browser.cjs` 3c.

- **2026-12-10** (Claude) The upright pane can be put away over its side, leaving a tab
  at the edge that brings it back, at the owner's word. Checks in
  `lab-view.browser.cjs` 3d. Includes: css `lab-21`, `group-view.js` `lab-22`,
  `actions.js` `lab-7`. 69 test files and three browser checks pass. Committed and
  pushed with everything since `a46ba31` (the look, lilac, the fades, the floating
  controls) at the owner's “다 푸쉬해”.

- **2026-12-10** (Claude) The flat pane shortened at the owner's remark: 475×151
  instead of 740×117 in edit mode, 475×67 instead of about 590×67 for reading. Tools in
  two rows, course menu fitted to its course. Checks added to `lab-view.browser.cjs`.
  Includes: css `lab-22`, `group-view.js` `lab-23`. 69 test files and both lab browser
  checks pass.

- **2026-12-10** (Claude) Both shapes of the pane lowered at the owner's remark (“두가지
  모양 다 위아래 폭이 불필요하게 길어”): flat 453×116 instead of 475×151 in edit mode
  and 453×50 instead of 475×67 for reading; upright 206×279 instead of 206×416 in edit
  mode. How: controls 28px high in the pane instead of 32px, the grip in the top edge
  instead of a row of its own, smaller gaps; upright, Map and Side area shared a row
  (undone the same day at the owner's word: “세로로 할때는 세로로 쭉 나열해야지”, which
  makes the upright pane 206×312),
  the “Course” label is not shown and a long bachelor tag is cut with “…” instead of
  taking a second line. The owner also saw the course name cut in its menu; Claude
  could not reproduce that in Chrome, where the name fitted, and takes the cause to be
  the width having been measured on a canvas, which does not know every system
  typeface. The name is now measured as the page draws it, with 6px to spare, and a
  browser check compares the two. Includes: css `lab-23`, `group-view.js` `lab-24`,
  `actions.js` `lab-8`. 69 test files and both lab browser checks pass.

- **2026-12-10** (Claude) Upright, Map shows its titles in a small pane beside the
  controls, growing out of the Map button and going back into it (the owner's two
  remarks; see “The map beside an upright pane”). Includes: css `lab-24`,
  `contents.js` `lab-15`. `lab-view.browser.cjs` gained step 3e. 69 test files and
  both lab browser checks pass.

- **2026-12-10** (Claude) The line that said where the chosen part is (“in C2 › Human vs
  GenAI…”) taken out of the pane at the owner's word (“빼”, after asking why the pane
  needs it): the page shows that itself. The pane still names the kind of part and who
  sees it (Common, or Differs by bachelor). Upright the pane is 206×293 instead of
  206×313. Lying flat it is as high as before, 453×116: there the line shared a row
  with the kind and the tag, so taking it out frees width for a long tag, not height.
  The line had been Claude's answer to the “selection breadcrumb” of review finding R6.
  What still answers R6 is the fainter tint on the whole block and the window opening
  on the whole block; Codex has not been asked whether that is enough without the line.
  Includes: css `lab-25`, `group-view.js` `lab-25`. 69 test files and both lab browser
  checks pass.

- **2026-12-10** (Claude) The kind and audience of the chosen part (“Title · Common”)
  taken out of the pane too, at the owner's word (“Title common 다 빼”). The tools are
  now one row of buttons: flat 453×92 instead of 453×116, upright 206×257 instead of
  206×293. Who sees a part is still shown in two places: on the page, where a part
  that differs by bachelor has the blue mark, and in the editing window, which says
  “Shown to every bachelor” or names the bachelor. For someone who cannot see the
  marks the tools carry it as their name (`aria-label`: “Selected part: Title,
  Common”); that is Claude's addition and is what the browser checks now read.
  Includes: css `lab-26`, `group-view.js` `lab-26`. 69 test files and both lab browser
  checks pass.

- **2026-12-10** (Claude) Noted at the owner's word that deleting needs more refining,
  and that the owner goes on with Codex from here (“Open: deleting needs more work”).
  What is to be refined is not yet said. No code changed.


- **2026-12-10** (Codex) Reviewed recent changes from `43e6354`, reran R12–R14
  browser regressions, aligned flat/upright control cells at the owner's request,
  and added direct part/card/section deletion after the owner's explicit answer.
  Work is local on `codex/workspace-controls-2026-12-10`; no deployment. Validation: all 69 repository test files passed; both Lab Chrome browser suites
  passed (including direct deletion at three levels, replay/undo, panel alignment,
  turns, tucking, Map and mobile). Screenshots inspected. No Safari/Firefox or
  real touch-device validation.

- **2026-12-10** (Codex, owner follow-up) Added an × to the upper-right of the
  hovered/selected part highlight in edit mode, connected to the same deletion
  operation. Added Chrome checks for crossing onto the button, exact target vs
  selection, keyboard activation, no control in read mode, replay and undo. Inspected
  `lab-hover-delete.png`. Local only. All 69 repository test files and both Lab Chrome browser suites
  passed. Real touch devices and Safari/Firefox were not checked.

- **2026-12-10** (Codex, release preparation) Owner requested pushing all changes
  for review on the deployed page. Remote `development` still matches base `43e6354`.
  Included all 11 changed source, test and record files. All 69 repository test files
  and both Lab Chrome suites passed on the final runtime changes; diff check clean.
  The push starts Beta deployment and Checks; their results are checked after push.

- **2026-12-10** (Codex, owner screenshot correction) Upright control widths were
  aligned, but the course text and no-selection hint were still left aligned.
  Centered the selected course text with symmetric padding and text-align-last,
  and centered the hint horizontally and vertically in its existing reserved area.
  Panel dimensions and selection behavior stay stable. CSS include: `lab-28`.

- **2026-12-10** (Codex, owner follow-up) Added a confirmation dialog to all deletion
  entry points: highlight ×, Actions, and the hidden list. Added Undo/Redo icons to
  the control panel in edit mode, disabled when unavailable or while loading.
  History snapshots hold only replayable operations and formatting scopes in memory.
  Synchronous records from one action form one step; undo/redo returns to that
  step's chapter/course, and a fresh edit clears the redo branch. Existing targeted
  undo and Undo all also participate in this history. No server or storage changes.
  Browser checks cover cancellation, exact target, deletion undo/redo, redo-branch
  invalidation and navigation. Extended checks also cover wording and compound
  Common-again undo/redo. CSS `lab-28`, hub `lab-29`, actions `lab-11`.

  Final verification: all 69 repository tests and both Lab Chrome browser suites
  passed, including the expanded history cases. A hover index from a departing
  document after confirmation dismissal could break the next page's analysis;
  event targets are now matched to the current model, and mark drawing ignores
  missing parts. Upright screenshots inspected. This update is being shipped to
  Beta for continued owner review; no real touch-device or Safari/Firefox check.

- **2026-12-10** (Claude) The floating pane always rests at an edge, at the owner's
  word (see “Always at an edge”). Built on Codex's `5e7c1e0` and joined with its
  `7eb165a` (confirmed deletion, Undo and Redo, centred upright text); Codex's parts
  are untouched. Includes: css `lab-29`, `group-view.js` `lab-30`. 69 test files and
  both lab browser checks pass on the joined code.

- **2026-12-10** (Codex, owner layout follow-up) Replaced the thin text arrows with
  bold 3px-stroke SVG Undo/Redo icons and moved both into the top control row beside
  the course selector. The course and history remain together upright and on mobile.
  Course text uses symmetric padding and centered selection text in every layout;
  the panel can grow for longer course names. Removed the separate history footer.
  All 69 repository tests and the Lab view Chrome suite passed; flat and upright
  screenshots inspected. CSS `lab-29`, hub `lab-30`. History behavior is unchanged.

  Integrated the concurrent nearest-edge update `942d3fd`; both behaviors are retained.
  Shared include versions advanced to CSS `lab-30` and hub `lab-31`.

- **2026-12-10** (Codex, owner follow-up) Replaced browser confirmation with an
  accessible lilac modal matching the floating controls, with target text, Cancel
  initially focused, Escape cancellation and focus restoration. All deletion
  entrypoints share it. Course choices now include EN and NL, using the existing
  module translation loader and fallback. Each language keeps its own visit edits,
  bookmarks and Undo/Redo, including when returning after chapter navigation.
  Automated Chrome coverage includes confirmed/cancelled deletion, phone fit and
  real Dutch loading with separate language history. Nothing is saved on reload.
  Validation: all 69 repository test files and both Lab Chrome suites passed.
  Desktop/phone confirmation and translated-page screenshots inspected.
  CSS `lab-31`, hub `lab-32`, actions `lab-12`, contents/side area `lab-16`.

- **2026-12-10** (Claude) “Side area” renamed **Side menu** and made a glass pane over
  the page instead of a column beside it, at the owner's word (see “Side menu, over
  the page”). It covers about a quarter of the text column while open; the owner asked
  whether it would, saw the measurements, and kept it on the left (“왼쪽 그대로”). Joined with Codex's `3862d0d`
  and `f69d2fa` (Undo and Redo, the deletion dialog, course languages). Includes: css
  `lab-32`, `group-view.js` `lab-33`, `side-area.js` `lab-17`, `actions.js` `lab-13`. 69 test files and both lab
  browser checks pass.

- **2026-12-10** (Codex, owner screenshot follow-up) Replaced the native course
  dropdown with a lilac glass popover matching the controls. Group labels, pill
  options and a dark selected row with a checkmark keep choices readable. Opens
  beside the upright pane or above/below the flat control, clamped to the viewport.
  Arrow keys, Home/End, type-ahead, Escape, Tab and outside dismissal are supported;
  the same course/language change path and per-language history are retained.
  Preserved the concurrent Side menu overlay update `7269cb1`.
  Validation: all 69 test files and both Lab Chrome suites passed; flat, upright
  and phone list screenshots inspected. CSS `lab-33`, hub `lab-34`, actions
  `lab-14`, contents `lab-17`, course menu `lab-1`.

- **2026-12-10** (Claude) The panes that lie over the page come and go the same way, at
  the owner's word (“사이드메뉴 나오는 효과도 정리해줘 다른것과 같이통일”): the Side
  menu and the Actions panel now fade and grow from 98% as the map dialog does, over
  the same `--in` (0.2s) and `--out` (0.14s). Before, the menu slid in from the left
  and the panel dropped from the controls. Also at the owner's word (“사이드메뉴 항목
  넘어가는 효과도”): going from one tab of the menu to another, the contents come in
  with that same fade and growth; a rewrite of the list for any other reason draws
  nothing. Nothing moves under reduced motion. Left as they were: the map beside an
  upright pane (grows out of its button), the tab at the edge (comes from its edge),
  and Codex's deletion dialog (appears at once). Joined with Codex's `4d205bd` (the
  course list as a glass popover). Includes: css `lab-34`, `side-area.js` `lab-18`. Two browser checks now wait for a pane to arrive before
  measuring it. 69 test files and both lab browser checks pass.

- **2026-12-10** (Codex, owner screenshot follow-up) Removed course-option hover
  outlines and added 4px between adjacent options. Hover and keyboard focus use
  background fills, including a lighter selected fill. Option color transitions
  take 420ms; opening and closing fade over 360ms. Reduced-motion settings skip
  these transitions, and closing menus stop intercepting pointer input immediately.
  Integrated the concurrent pane-animation change `af18238`; all 69 repository
  tests and the Lab view Chrome suite passed on the combined code. Hover screenshot
  inspected; CSS include advanced to `lab-35`.

- **2026-12-11** (Claude) The question before deleting (`.lab-confirm`, Codex's dialog)
  comes and goes as the map dialog does, at the owner's word (“삭제 확인창도 같은
  효과로 통일해줘”): a fade and growth from 98%, in over `--in`, out over `--out`, its
  backdrop fading with it; nothing under reduced motion. Only its motion changed, in
  `group-view.css` (`lab-36`). The course list keeps the slower fade (0.36s) Codex gave
  it in `e46d280`; nobody has asked for that to match. 69 test files and both lab
  browser checks pass.

- **2026-12-11** (Claude) The owner said “3단계 시작”. Stage 3 built: `lab/together.js`
  (three sample colleagues, my draft per block, proposals side by side, applying and
  dismissing as administrator, presence on the page and the Map, a moment played
  without a reload), a Team tab in the Side menu, marks and a waiting list in the Map.
  The hub gained `state.settled`, a `paint` event and four members of `hub`; one of
  them first clashed with the dock's `settle()` and was renamed `stands()` after the
  browser showed applied wording not arriving. New check
  `workspace/tests/lab-together.browser.cjs`. All 69 test files and the three lab
  browser checks pass. Includes: css `lab-37`, `group-view.js` `lab-35`,
  `contents.js` `lab-18`, `side-area.js` `lab-19`, `together.js` `lab-1`. Nothing was
  decided by building it; the choices are listed under Stage 3. Not reviewed yet.
- **2026-12-11** (Claude) Stage 3 overtaken the day it was built: asked about its
  builder's choices one at a time, the owner replaced drafts and proposals with one
  working copy, options with a star, a key and closing a version (decisions 25 to 30
  of the direction record). `lab/` is unchanged; the Status row and a table at the top
  of Stage 3 say what stays and what is to be rebuilt.
- **2026-12-11** (Claude) At the owner's “Lab에 지어서 보기”: `lab/options.js`, the
  options of an arrangement side by side with numbers and letters, the star, and
  saving as a new option or overwriting. Opened from the actions panel. New check
  `workspace/tests/lab-options.browser.cjs`. Includes: css `lab-38`, `actions.js`
  `lab-15`, `options.js` `lab-1`. All test files and the four lab browser checks pass.

- **2026-12-11** (Codex) Review fixes: arrangement switching preserves Undo history;
  student-site comparison titles use the baseline model. A separate Workspace
  editor hosts browser recovery via optional hooks; Lab remains nonpersistent.
  See `workspace-rebuild.md` for backup, scope and pending server work.
- **2026-12-11** (Claude) Found while checking the deployed pages after Codex's
  `72b7092`: with Undo no longer cleared when an option is chosen, Undo put the
  earlier arrangement back on the page while the star stayed on the option left, and
  the comparison then asked to save. `options.js` (`lab-3`) now moves the star to the
  option the row's arrangement is after every change; where it is none, the star
  stays and “Not saved yet” shows, as before. `lab-options.browser.cjs` has the case.
