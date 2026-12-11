# lab

Prototypes for the Workspace remodel. Nothing in this folder is part of the Workspace,
the module pages or the student site.

- It is not linked from any menu. A page here is opened by its address only.
- It reads the module pages and writes nothing: no drafts, no browser storage, no
  database calls of its own. It loads no editor script.
- Publishing does not copy it. The release function moves a fixed list of files to
  the student site, and this folder is not on that list.
- Deleting the folder removes the prototype without affecting anything else.

Direction and decisions: [docs/workspace-remodel-direction.md](../docs/workspace-remodel-direction.md).

What is being built here, in which stages, and how each stage is reviewed:
[docs/lab-build-plan.md](../docs/lab-build-plan.md). Read it before changing this folder.

## group-view.html

Shows how a team member would read a module page, switch to editing on it, and choose,
reword and style a part; and, since stage 2, add, move, hide or delete parts, give a
part another kind, let it differ for one bachelor, and emphasise or link words. Since
stage 3 it also shows working together: what was changed is the author's draft, a
block's draft can be proposed, proposals stand side by side, an administrator applies
one or dismisses them, and a block a colleague has open carries their name. Nobody
else is there: the three colleagues are samples made up in `together.js`.

- The page opens for reading and is left as it is. The "Edit mode" switch brings the
  tools in; from then every part of the page can be chosen.
- The lab's controls (Edit mode, Map, Side menu, Course, and the tools) are not a bar
  across the top but one pane that floats over the page (owner, 2026-12-10). It starts
  at the foot of the screen, in the middle. Drag the grip at its top, or any empty part
  of it, to move it; the arrow keys on the grip move it too; a double-click on
  the grip puts it back. Let go, it rests at the nearest edge of the screen (owner,
  2026-12-10): flat at the top or the bottom, upright at the left or the right. Where the left or right edge of the screen is nearer than the
  top or bottom, the pane stands upright as one column; the turn is drawn frame by
  frame. Pushed out over that side, the upright pane slides away and leaves a tab with
  an arrow at the edge; the tab brings it back. Its place is kept for the visit only. On a narrow screen the controls
  are bars as before: one above the page, the tools under it.
- Getting around is the page's own list on the right, as a student has it; the lab
  follows its links to the other pages. "Map" shows C1 to C3 with all their sections
  at once, marks where you are and goes there. Until 2026-12-10 the same list also
  stood as a bar above the page; the owner took it out as a repetition.
  Where the controls stand upright by a side, Map opens a small pane of titles beside
  them instead of a dialog; it grows out of the Map button and goes back into it.
- "Side menu" (named "Side area" until 2026-12-10) opens over the left of the page, as a
  pane of the same glass as the controls, and covers that strip while it is open: the places you bookmarked (Priority), comments
  (empty for now) and tools: a switch that marks the parts that differ by bachelor,
  and the list of what was changed in this visit.
- In edit mode, click a part to select it. Double-click to open the editing window in
  the centre of the module viewport. Enter on a focused part and the Edit selected
  part button open the same window.
- The window opens on the whole block the part belongs to (a card, a technique panel)
  and starts at the part that was opened: it is scrolled to that part and the cursor
  is in it. Every part of the block is listed under the name of its kind (concept,
  title, body, caution, evidence, example and so on). The part the cursor is in is
  the chosen part: the mark on the page, the tools bar and the styles at the foot of
  the window follow it. The title bar says whether the block is Common and how many
  of its parts differ by bachelor. A part
  that differs by bachelor asks which bachelor first. The wording can be typed there
  and changes on the page as it is typed; a part with emphasised words has one box
  per run, the emphasised ones in bold. It offers three ready-made styles: Default,
  Emphasis and Subtle. "Undo changes to this part" puts back what the page has.
- "Apply to" stands above the styles and chooses the targets of the next style click: this part only, or every part of that kind. Choosing a scope changes no content. Undo changes to this part restores only that part; Undo all changes restores the visit.
- Until 2026-12-10 the tools named the kind of the chosen part, who sees it and where
  it is; the owner took those lines out. The page marks the part and the block it
  belongs to, and the editing window says who sees it. The tools are buttons only.
- "Actions" in the tools bar opens a panel for the chosen part. It lists what
  can be done to the part, to the repeated thing it belongs to (a card, a technique, a
  paragraph) and to its section: add one after it, move it earlier or later, hide or delete it,
  give the part another kind, or make it different for the bachelor shown.
  What is not possible is shown with the reason. Hovering an add button shows on the
  page where the new thing will go. Direct deletion was requested by the owner on 2026-12-10; other actions remain
  candidates for discussion.
- In the window, select words in a wording box and press Emphasis or Link.
- What is hidden is listed under Tools in the side menu. There it is shown again or
  deleted. Actions also offers Delete directly for the selected part, card or section.
- In edit mode, hovering a part shows an × at the upper-right corner of its highlight.
  Clicking it opens a lilac confirmation dialog matching the controls, then deletes only that part; it uses the same
  undoable operation as Actions. Cancel is focused first; Escape also cancels. Cancelling changes nothing.
  The selected part also offers the button, without requiring hover. Reading has no ×.
- The control panel has Undo and Redo icons for chronological editing history. They
  are disabled when unavailable. New edits after Undo discard Redo; history lasts
  only for this visit. Compound actions are restored as one step.
- Each step is also listed under Tools in the side menu and can be undone there by itself.
- Nothing technical is shown: no block paths, no field names, no font or pixel values.

| Address | Shows |
| --- | --- |
| `lab/group-view.html` | C1, reading |
| `lab/group-view.html?page=c3&mode=edit` | C3 with edit mode on |
| `lab/group-view.html?pilot=c2-comparison` | The earlier address: C2 at the functional comparison, edit mode on |
| `lab/group-view.html?pilot=c3-techniques` | The earlier address: C3 at the prompt techniques, edit mode on |

`&course=<id>` chooses the course whose bachelor wording is shown.
The course menu is a lilac popover matching the controls, with grouped choices,
a selected checkmark, keyboard navigation and viewport-aware positioning.
It includes English (EN) and Nederlands (NL) choices; `&lang=nl`
opens Dutch directly. It uses the module’s approved translations and existing
English fallback for missing translations. Edits, bookmarks and Undo/Redo are
kept separately for each language during the visit. The lab interface stays English.

Files: `group-view.js` is the hub (frame, model, selection, editing window, mode, the
list of what was done); `course-menu.js` is the course/language popover; `contents.js` is the map; `side-area.js`
is the side menu; `actions.js` is stage 2 (adding, moving, taking out, kinds, the panel);
`together.js` is stage 3 (sample colleagues, drafts, proposals, presence); `options.js`
compares the arrangements of a row (options with a star, the model that replaces
stage 3's). They
talk through `window.AIWiseLab`, described in the build record.

How it works: the module page is opened in a frame with `fixed=1`, so it does not
remember the course. The lab asks that page's own catalogue
(`AIWiseCommonContent.catalog`) for the blocks, on a copy of the document, and
`group-model.js` arranges them: `page()` for a whole page, `build()` for the two
pilot groups. Block paths and slot names are the existing ones.
Since 2026-12-08 `group-model.js` is also loaded by the Workspace's on-page editing
switch (`workspace/page-editing.js`) to decide which fields make up a part. Changing
`PILOTS`, `KINDS`, `items` or `build` therefore changes what can be selected there;
it cannot change where text is stored. `workspace/tests/page-editing.test.cjs` checks
the two together.
The side menu's Tools list a "Prototype check": the page's blocks compared with
`pipelines/orientation-schema.json`.

Kinds of information: `KINDS` in `group-model.js` is a table of selectors, a proposal
made for this prototype. The pages declare no kinds. For each catalogue field the
nearest element at or above the wording that matches a rule decides. Headings carry a
level from 1 (page title) to 6 (title of a card, panel or row). Rank follows what
the information is, not how large it is printed: the concept a title stands for
(“Perspective Assignment” over “Role / Persona”) is level 5, just above its title.

Styles: Default is how the same kind of information looks in the other components of
the same kind on that page (the most common font and size), and the popup says with
how many parts it agrees. Emphasis is one step larger and bold; Subtle is one step
smaller and lighter. The three names and what they change are candidates, not an
agreed list. Typing and styles are previews on the page shown in the frame. They are
held in memory, so they come back when another page or bachelor is shown and the
author returns, and are gone on reload. The six C3 bachelor examples have separate weak and improved prompt fields.
Their template supplies the markers, line breaks and row styling.

The window opens centred at 560 px wide, limited by the available space. It fades and scales slightly on open and close, using the module’s 380 ms timing when motion is enabled. Drag the title bar to move it, or focus
the bar and use the arrow keys. The lower-right corner resizes the window. It stays
in place while the page scrolls. Closing and reopening centres it again and keeps
the chosen size until reload.

`workspace/tests/lab-group-model.test.cjs` checks the arrangement and the kinds
against the source pages (no content field on C1 to C3 may be left without a kind)
and that this folder loads no editor script and uses no browser storage.
`workspace/tests/lab-view.browser.cjs` and `workspace/tests/lab-actions.browser.cjs`
drive the page in a real browser; they need Node, Playwright and Chrome and are not
run by `checks/run-tests.sh`.

Limits: nothing is saved; the larger bachelor examples can be chosen
but not typed. What the page's own script counts when it loads (the stepper, the
carousel), drawings and tables cannot be added to, moved or taken out. The
default is worked out from one page, not across C1 to C3. Inside the lab the page's
floating feedback button and course switch are hidden, so they do not cover the
marks and nothing is sent from here by accident.

The lab has a look of its own, not the module's (owner, 2026-12-10): a lilac ground,
pill controls, one dark accent, the system typeface, and frosted glass for the editing
window, the actions panel and the Map. The module page under it is left as it is.
Everything the lab brings in or takes away fades the same way, and not at all where
the system asks for less motion.

Marks are tints without lines: a warm one under the pointer, one on the chosen part
with a fainter one on the whole block it belongs to, a blue one on each part that
differs by bachelor when that switch is on, and a green one on what was added. The earlier
view drew frame lines around the pilot group and its parts; with the whole page
selectable no line is drawn, so none can touch another or cross wording. A part cut
off by a scrolling container gets no mark.
