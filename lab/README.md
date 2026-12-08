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

## group-view.html

Shows how a team member would choose and style a part on the real page.

- The group is outlined on the page. Click a part to select it. Double-click to open its editing
  window in the centre of the module viewport. Enter on a focused part and the
  Edit selected part button open the same window.
- The popup says what kind of information the part is (concept, title, body, caution,
  evidence, example and so on) and whether it is Common or differs by bachelor. The
  wording can be typed there and changes on the page as it is typed; a part with
  emphasised words has one box per run, the emphasised ones in bold. It offers three
  ready-made styles: Default, Emphasis and Subtle. "Undo changes to this part" puts
  back what the page has.
- "Apply to" sets how far a style goes: this part only, or every part of that kind.
- The bar above the page moves between the parts of the group.
- Nothing technical is shown: no block paths, no field names, no font or pixel values.

| Address | Shows |
| --- | --- |
| `lab/group-view.html?pilot=c2-comparison` | C2 functional comparison: 3 columns, 10 cards |
| `lab/group-view.html?pilot=c3-techniques` | C3 prompt techniques: 6 techniques, each a label, a panel and a bachelor example |

`&course=<id>` chooses the course whose bachelor examples are shown.

How it works: the module page is opened in a frame with `fixed=1`, so it does not
remember the course. The lab asks that page's own catalogue
(`AIWiseCommonContent.catalog`) for the blocks, on a copy of the document, and
`group-model.js` arranges them. Block paths and slot names are the existing ones.
Since 2026-12-08 `group-model.js` is also loaded by the Workspace's on-page editing
switch (`workspace/page-editing.js`) to decide which fields make up a part. Changing
`PILOTS`, `KINDS`, `items` or `build` therefore changes what can be selected there;
it cannot change where text is stored. `workspace/tests/page-editing.test.cjs` checks
the two together.
The status line compares the group's blocks with `pipelines/orientation-schema.json`.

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
agreed list. Typing and styles are previews on the page shown in the frame, gone on
reload. The six C3 bachelor examples have separate weak and improved prompt fields.
Their template supplies the markers, line breaks and row styling.

The window opens centred at 560 px wide, limited by the available space. It fades and scales slightly on open and close, using the module’s 380 ms timing when motion is enabled. Drag the title bar to move it, or focus
the bar and use the arrow keys. The lower-right corner resizes the window. It stays
in place while the page scrolls. Closing and reopening centres it again and keeps
the chosen size until reload.

`workspace/tests/lab-group-model.test.cjs` checks the arrangement and the kinds
against the source pages (no content field on C1 to C3 may be left without a kind)
and that this folder loads no editor script and uses no browser storage.

Limits: English only; two groups only; nothing is saved. The
default is worked out from one page, not across C1 to C3. Inside the lab the page's
floating feedback button and course switch are hidden, so they do not cover the
frames and nothing is sent from here by accident.

Frame lines are placed so that no two touch and none crosses wording: a line runs
just inside a part that has padding, and out in the free space around a part whose
wording sits flush against its edge. A part cut off by a scrolling container gets no
frame. While a part is chosen no frame is drawn at all: the chosen part carries a
tint without a line, so the popup's edge has no frame line to meet.
