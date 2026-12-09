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
| 1 | The frame: read and edit modes, contents bar, side area, every part of C1 to C3, Common or bachelor | **Built 2026-12-09 by Claude. Waiting for review by Codex.** |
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
| 5 | Every part of C1 to C3 | The owner's request to scale the lab up | Edit mode covers every content block of the three pages (122 blocks, 461 parts in the source pages) and the 18 bachelor parts, not only the two pilot groups. A click selects, a double-click or Enter opens the window (decisions 22, 23); wording, styles and "apply to" work as before on any part |
| 6 | Common or bachelor | Decision 5 | The tools bar and the window say "Common" or "Differs by bachelor". A part that differs by bachelor asks which bachelor before anything can be typed; choosing another one shows the page with that bachelor's wording and reopens the same part. The choice is asked once per visit and can be changed in the window |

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
   tint under the pointer, one on the chosen part, an amber tint on bachelor parts
   when that switch is on. Reason: the owner's rule that lines must not touch each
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
9. **The status line** counts blocks whose fields are not the recorded ones instead of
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
| | | | | | |

Questions the reviewer is asked to look at in particular:

- Is anything of the earlier view lost that the owner had agreed to (see choice 1)?
- Does reading mode really leave the page alone, including keyboard order?
- Is the hub enough for stage 2 to be added as its own file?
- Does anything shown claim more than the prototype does?

Sign-off: not yet.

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
