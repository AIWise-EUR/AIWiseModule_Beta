# Independent review of Common module components

Reviewed by Codex on 2026-12-03 against development commit `8646ae1`. The 22 proposed families describe the markup in the existing editor catalogue. Keep that inventory for maintainers. For authors, organise the editor around the object they recognise on the page, the part they want to edit and the audience affected by the change. This is a design proposal awaiting owner review. [Original inventory](component-inventory.md) · [Existing editor target model](editor-target-model.md)

## What I checked

I inspected the four Common source pages, the catalogue builder and the editor target definitions. I also opened the public Beta C3 page and selected **Role / Persona**. The visible explanation and example switched together. The source-level findings below refer to the pinned commit. The browser observation refers to the public Beta as served on the review date. This was a targeted second reading. Private drafts, approval and publishing were outside the review.

| Example | Observation | Implication for editing |
| --- | --- | --- |
| C2 functional comparison | One comparison has 3 column headings and 10 cards. The catalogue addresses these as 13 blocks. | Show the comparison as one object. Authors can select a column or click a card directly to edit it. |
| C3 prompt techniques | Both technique groups have 6 panels. The first contains 6 bachelor-specific example slots. The second has none. | Group each tab label with its panel. Show scope beside the field being edited. Two visually similar groups can have different ownership rules. |
| C1 system map | The 22 map entries each carry a label, a category and a description. The inventory counts them as interface because they use the extra-block path. | Make the entries discoverable as learning content under System map. Put toolbar and legend wording under map controls. Both can use their current translation targets. |
| C2 rows and chain | The gradient layout holds 3 rows. The chain has 6 linked nodes and an order that conveys meaning. Both appear under the proposed row-set family. | Record the chain as a diagram with ordered nodes. Each kind needs its own rule for adding or moving an item. |
| C3 transition text | The element classified as a notice reads “Based on these components, you build your prompt.” | An author looking for this sentence would reasonably expect it among the text between sections. Keep its current styling and record its editorial role as a transition. |

## A practical editing model

Use **page → section → component** for navigation. Open the fields and repeated items when the author selects a component. Three actions cover the examples above.

1. **Edit wording.** Clicking a title, paragraph or map label opens its field directly. Identify the component and show the field's scope, such as *Common* or *Psychology*. Show the editing language alongside it.
2. **Edit an item within a group.** A C3 technique has a label, an explanation and, where present, an example. Selecting the technique brings those fields together while each writes to its own existing target. A C2 comparison card belongs to a particular column.
3. **Add at a location.** Offer the kinds supported at that location. For example, a section could offer an explanatory box and a comparison column could offer a card. The menu should reflect implemented capabilities. These examples describe the proposed interaction.

Keep text presentation separate from changes to structure. Applying emphasis affects how text appears. Adding a tab affects its label, associated panel, active state and keyboard navigation together. Treat this relationship as part of the tab component. [W3C tabs pattern](https://www.w3.org/WAI/ARIA/apg/patterns/tabs/)

## What can break when the structure changes

The Common catalogue derives block paths from document order. Some fields also use numbered names such as `Text 1`. In an isolated C1 source copy, I inserted one paragraph immediately after the first section heading and reproduced the current block enumeration. The count rose from 20 to 21. **17 of the 20 existing blocks changed position**, including the first strength card, which moved from `c1.block-10` to `c1.block-11`. This measures the effect of a source insertion. It does not establish that an existing draft was damaged or that the Studio's added-box feature causes the same shift. [Catalogue implementation](../pipelines/common-content.js)

## Proposed sequence and acceptance checks

| Step | Change | What would justify proceeding |
| --- | --- | --- |
| 1. Pilot selection | Map a visual group and its fields to existing editor targets. Start with the C2 comparison and the first C3 technique group. Use the existing target model for ownership and edit capabilities. | A team member can find a card, edit its wording and identify who sees the change. A bachelor-specific example can be reached from its C3 panel. Reopening either retrieves the intended field. |
| 2. Identify movable items | Before enabling structural edits, assign stable identities to items that can move and map their legacy block and field paths. Keep ambiguous matches for explicit review. | An insertion ahead of an item or a reorder preserves its wording, translation, formatting and attached boxes. An older draft still opens on the intended item. |
| 3. Enable supported operations | Allow adding or moving items one component kind at a time. Keep existing language, scope and approval rules in the save path. | After English reordering, Dutch wording stays with the same item. Editing a Psychology example leaves Common and other bachelor content intact. Draft reopening, approval and Beta preview reproduce the intended result. |

**Decision for the owner.** Try the two pilot components before fixing the list of author-facing styles. The C2 comparison tests whether a single visual group can be edited at two levels. The C3 technique group tests whether one editing surface can make different field scopes clear. Those are separate decisions and can be assessed independently.
