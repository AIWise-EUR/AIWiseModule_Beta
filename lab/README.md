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

- The group is outlined on the page. Selecting it shows its parts; selecting a part
  opens a small popup beside it. There is no side panel.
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
reload. Bachelor examples are drawn by their renderer and have no style choice here.

The popup stands beside the chosen part and never over it: to its right, else to its
left, else below, else above, taking the first place that fits in the window. Where
none fits the page moves the part to the top of the window and the popup goes below
it. A part that fills the window leaves no room; the popup then sits at the bottom of
the window over the part's last lines. It does cover whatever else is in its place.
It sits behind a shadow boundary, so the page's styles do not reach it.

The popup opens 380 px wide. Dragging its lower-right corner makes it wider or
taller, down to 280 px and up to the window's width; it is then placed again so that
it stays in the window and off the chosen part. The size is kept for the next part
and forgotten on reload. Dragging the corner was checked with a mouse only.

`workspace/tests/lab-group-model.test.cjs` checks the arrangement and the kinds
against the source pages (no content field on C1 to C3 may be left without a kind)
and that this folder loads no editor script and uses no browser storage.

Limits: English only; two groups only; nothing is saved; a bachelor example cannot be
typed or styled here. The
default is worked out from one page, not across C1 to C3. Inside the lab the page's
floating feedback button and course switch are hidden, so they do not cover the
frames and nothing is sent from here by accident.

Frame lines are placed so that no two touch and none crosses wording: a line runs
just inside a part that has padding, and out in the free space around a part whose
wording sits flush against its edge. A part cut off by a scrolling container gets no
frame. While a part is chosen no frame is drawn at all: the chosen part carries a
tint without a line, so the popup's edge has no frame line to meet.
