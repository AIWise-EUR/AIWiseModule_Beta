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

Shows two visual groups on the real pages as one object with parts. Each part is
named by the kind of information it is (concept, title, body, caution,
evidence, example and so on), not by what it says. For a chosen part it shows the
kind, its format with the default for that kind, whether it is Common or differs by
bachelor, who would see a change, and where the wording is stored today.

The list can be read three ways: by structure, by kind of information (the same kind
together, so a format out of line shows), and as the editor lists it today.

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

Format: font, size and alignment are read from the page. The default for a part is
what the same kind of information has in the other components of the same kind on
that page (the most common value), and the control says so and with how many it
agrees. "Apply to" sets how far a choice goes: this part only, or every part of that
kind, in which case it becomes their default. Sizes offered are the editor's existing
list. Choosing another value is a
preview: an inline style on the page shown in the frame, gone on reload. Alignment is
offered only where it can move the wording; elsewhere the template places it. The
layout of the group is shown and cannot be chosen here. Bachelor examples are drawn
by their renderer and have no format choice here.

`workspace/tests/lab-group-model.test.cjs` checks the arrangement and the kinds
against the source pages (no content field on C1 to C3 may be left without a kind)
and that this folder loads no editor script and uses no browser storage.

Limits: English only; two groups only; view only. The default is worked out from one
page, not across C1 to C3. The frames are drawn on a layer
inside the frame at run time and are not in the page source. Inside the lab the
page's floating feedback button and course switch are hidden, so they do not cover
the frames and nothing is sent from here by accident.

Frame lines are placed so that no two touch and none crosses wording: a line runs
just inside a part that has padding, and out in the free space around a part whose
wording sits flush against its edge. A part cut off by a scrolling container gets no
frame. The chosen item inside a part is a tint without a line.
