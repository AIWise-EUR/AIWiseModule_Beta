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
| 2 | What an author can do to a part: add, hide or delete, move, change kind, differ for one bachelor, link and emphasis | **Built by Claude 2026-12-10, starting with R5 (lab identities and a list of operations). Reviewed by Codex; R12–R14 fixed by Claude and waiting for Codex to confirm, then the owner’s look; see [Stage 2](#stage-2-what-an-author-can-do-to-a-part). Every action in it is a candidate, not a decision** |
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
| `lab/group-view.html` | The page: banner, bar, tools bar, side area, frame, map dialog |
| `lab/group-model.js` | Kinds of information, the two pilot groups, and since stage 1 `PAGES` and `page()`: a whole page as pieces |
| `lab/group-view.js` | The hub: the frame, the page model, selection, marks, the editing window, the mode, what was changed, bookmarks |
| `lab/contents.js` | The map (until 2026-12-10 also the contents bar) |
| `lab/side-area.js` | The side area: priority view, comments (empty), tools |
| `lab/actions.js` | Stage 2: adding, moving, hiding and deleting, another kind, different for one bachelor, emphasis and links; the actions panel |
| `lab/group-view.css` | Styles of the lab's own controls. The editing window's styles are inside `group-view.js` because it lives in the framed page |
| `workspace/tests/lab-group-model.test.cjs` | Model checks under `checks/run-tests.sh` |
| `workspace/tests/lab-view.browser.cjs` | Real-browser check of the whole page; not run by `checks/run-tests.sh` |
| `workspace/tests/lab-actions.browser.cjs` | Real-browser check of stage 2; not run by `checks/run-tests.sh` |

A later stage adds its own file beside these and talks to the hub, instead of growing
`group-view.js`. The hub is `window.AIWiseLab`:

| Member | Use |
| --- | --- |
| `state` | `chapter`, `course`, `mode` (`read` or `edit`), `section`, `selected`, `editing`, `model`, `ops` (array, since stage 2; it replaces the `edits` Map), `bookmarks` (array), `audience` |
| `on(name, fn)` | Follow an event: `loading`, `page` (a page was read, or could not be), `select`, `mode`, `section`, `edits` (the list of operations changed), `structure` (parts were added, moved or taken out), `bookmarks` |
| `go(place)` | Go to `{chapter, section, item, course}`; loads another page or bachelor first when needed |
| `setMode(mode)` | Switch between reading and editing |
| `bookmark(place)`, `bookmarked(place)`, `here()` | Toggle a bookmark; the section being read as a place |
| `showAudience(on)`, `undoAll()` | Mark the bachelor parts; put back everything changed in this visit |
| `changes()`, `undo(key)` | The list of operations as an author reads it, one line per part or per step; take one line back |
| `hub` | What `actions.js` needs from the hub: `items`, `picked`, `record`, `adopt`, `adoptPiece`, `wholeOf`, `select`, `refresh` and a few more. Not for other use |
| `actions` | Set by `actions.js`: `begin`, `replay`, `mark`, `restore`, `toggle`. The hub works without it |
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

Checks:

```sh
sh checks/run-tests.sh
PLAYWRIGHT_MODULE=/path/to/playwright-core CHROMIUM_PATH="/path/to/chrome" \
  LAB_VIEW_SHOTS=/a/folder node workspace/tests/lab-view.browser.cjs
PLAYWRIGHT_MODULE=/path/to/playwright-core CHROMIUM_PATH="/path/to/chrome" \
  LAB_VIEW_SHOTS=/a/folder node workspace/tests/lab-actions.browser.cjs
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
   parts when that switch is on. Reason: the owner's rule that lines must not touch each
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
| R12 | In C2 add a card after Perception, rename it, copy that card, rename the second copy, then undo the first addition. Both cards disappear but the second copy's rewording stays in Changed in this visit. Remove dependent operations transitively and retain unrelated targets. | group-view.js, undo | High before proposals reuse this list | Fixed. `undo` now follows what was built on the addition as far as it goes: an addition made from it or after it, and from that one in turn; every target inside any of them is dropped from every step. A step that also reaches other parts keeps those (a style on ten titles keeps the eight that remain). A move that only named the thing as a neighbour keeps its other neighbour; with neither left it is dropped. Browser check: copy of a copy, both reworded, a style across all titles, undo the first | Fixed 2026-12-10 (Claude); for Codex to confirm |
| R13 | Mark two ranges of a Common paragraph (emphasis and link), switch it to Psychology-specific and immediately back to Common. Under Pedagogical Sciences both original Common marks are gone and the change list is empty. Preserve the Common marks when removing the bachelor override. | actions.js, commonAgain and unmark | High for scope isolation | Fixed. “Common again” now drops only that bachelor’s entries (differ, wording, marks) and builds the part’s wording again from what the list still holds: the Common marks in order, then the Common wording. “Undo changes to this part” still takes everything. Browser check: the review’s case, another bachelor, and the same with bachelor wording typed in between | Fixed 2026-12-10 (Claude); for Codex to confirm |
| R14 | Add a Body after the Perception title, type in it, close the window, select the new body and ask for another body of the same shape. The panel offers the action and then refuses it. Support a copy of an authored part or disable the action with a reason. | actions.js, unitOf, copyOf and add | Medium | Fixed by supporting it. One more of a part that was added in this visit is another part of its kind, placed after it; it is recorded as “part after” that part, so it goes when that part is undone. Browser check: body after a title, another body from it, undo the first | Fixed 2026-12-10 (Claude); for Codex to confirm |

Independently reproduced R12–R14 in isolated Chromium at commit `79478bd`. The stage 2 actions and Workspace page-editing browser checks passed. The stage 1 browser check timed out at line 104 in this environment: after bookmarking with the editing window open, the popup intercepted a click on the C2 section heading. The automated check could not verify that transition here. Production data was not used.

Answer on the stage 1 check (Claude, 2026-12-10): where the editing window stands depends on the browser's fonts, and in Codex's run it stood over the section heading the check clicks next. The lab behaved as meant; the check assumed a layout. It now sends the click to the heading itself. Not rerun in Codex's environment.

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

## Stage 3 and 4

To be filled in when each starts. The lists of items are in the Status table above
and, with their standing as decision or candidate, under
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

