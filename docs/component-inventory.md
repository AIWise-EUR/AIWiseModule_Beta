# Component inventory of the Common module pages

Working record, 2026-12-03 (Claude, at the owner's request). Basis: `development` at
`a3f2c20`. Read-only: no page, content, draft or database row was changed, and no
identifier was introduced.

## Status

| Part | State |
| --- | --- |
| Inventory script | `checks/component-inventory.cjs`; runs against the repository only |
| Counts | 243 blocks and 879 fields, equal to the earlier audit in [editor-target-model.md](editor-target-model.md) |
| Grouping into families | A proposal by Claude. Codex reviewed selected families and editing implications in the [independent review](component-inventory-review.md). Owner review is pending. |
| Decisions | None taken. See [Open decisions](#open-decisions) |

## Why this was done

The owner wants team members to edit by choosing from a fixed list of styles
(heading, body, card and so on), and wants adding and changing components to be easy.
Today that is hard, and the owner's reading was that the existing structure and
templates were never set out. This record tests that reading by counting what is
actually on the pages.

It answers three questions:

1. What kinds of component exist, and how many of each?
2. Does the unit the editor addresses (a block) match what a reader sees as one component?
3. Where can something be added today?

It does not design the style list. That is a decision for the owner.

## Method

The script loads the same catalogue the editor uses (`AIWiseCommonContent.catalog` in
`pipelines/common-content.js`, through `loadRuntime` in
`checks/editor-target-audit.cjs`), so every row is an existing `chapter.block-N` or
`chapter.extra-N` path. For each block it records the element and classes it is made
of, then assigns the block to a family by the selector table at the top of the script.
`block-N` paths are treated as content and `extra-N` paths as interface.

```sh
cd ~/.cache/aiwise-test-deps && LINKEDOM_MODULE="$PWD/node_modules/linkedom" \
  ~/.deno/bin/deno run --no-prompt --allow-read --allow-env \
  /path/to/AIWiseModule_Beta/checks/component-inventory.cjs            # summary
#   --details    every block with its family, markup, fields and group
#   --markdown   the two tables below
```

The script exits 1 if a block matches no family. It is not part of
`checks/run-tests.sh`, so a page edit cannot fail the tests because of it.

**Second count.** The number of blocks per markup was compared with a plain text
count of `class="…"` attributes in the three chapter files (scripts, styles and
comments removed; no DOM and no catalogue). 57 of 58 markups agreed. The one
difference is explained in finding 2.

## Results

| | Blocks | Fields |
| --- | ---: | ---: |
| Content (`block-N`) | 122 | 590 |
| Interface (`extra-N`) | 121 | 289 |
| Total | 243 | 879 |

Content blocks per page: C1 20, C2 45, C3 57, system map 0. The 122 content blocks
use 49 different element-and-class combinations. Grouped by what they hold, that is
22 families.

### Content

| Family | Blocks | Fields | C1 | C2 | C3 | Map | Markup |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | --- |
| Page title | 3 | 3 | 1 | 1 | 1 | 0 | `h2` 3 |
| Page lead | 3 | 3 | 1 | 1 | 1 | 0 | `p.hero-lead` 3 |
| Section title | 10 | 10 | 3 | 3 | 4 | 0 | `h3` 10 |
| Sub-heading | 13 | 13 | 0 | 6 | 7 | 0 | `div.part-header` 3, `div.framework-heading` 3, `div.sub-tag.wide-content` 7 |
| Body text | 19 | 49 | 3 | 9 | 7 | 0 | `div.section-body` 13, `div.anatomy-intro.section-body` 1, `div.framework-text` 3, `p.section-body.wide-content` 2 |
| Quote | 1 | 2 | 0 | 0 | 1 | 0 | `div.hero-quote` 1 |
| Notice | 3 | 5 | 0 | 0 | 3 | 0 | `div.flow-connector.wide-content` 1, `div.essb-notice.wide-content` 1, `div.framing-box.wide-content` 1 |
| Column header | 5 | 8 | 2 | 3 | 0 | 0 | `div.sl-col-header.sl-header-strength` 1, `div.sl-col-header.sl-header-limit` 1, `div.comparison-col-header.col-human-leads` 1, `div.comparison-col-header.col-both` 1, `div.comparison-col-header.col-genai-leads` 1 |
| Card (title and body) | 20 | 45 | 8 | 12 | 0 | 0 | `div.sl-card.sl-card-strength` 4, `div.sl-card.sl-card-limit` 4, `div.result-card` 1, `div.fn-card.human-lead` 4, `div.fn-card.both-capable` 4, `div.fn-card.genai-lead` 2, `div.framework-transition-block` 1 |
| Card with diagram | 2 | 8 | 0 | 2 | 0 | 0 | `div.framework-card.card-self-ai` 1, `div.framework-card.card-self-team` 1 |
| Card with checklist | 1 | 6 | 0 | 0 | 1 | 0 | `div.checklist-card.wide-content` 1 |
| Card set kept as one block | 2 | 14 | 0 | 1 | 1 | 0 | `div.dual-cards` 1, `div.principles-grid.wide-content` 1 |
| Row set kept as one block | 2 | 23 | 0 | 2 | 0 | 0 | `div.gradient-rows` 1, `div.chain-layout` 1 |
| Figure or diagram | 2 | 62 | 1 | 1 | 0 | 0 | `div.figure-box` 1, `div.sat-framework` 1 |
| Step bar | 1 | 3 | 0 | 0 | 1 | 0 | `div.cycle-bar` 1 |
| Tab or step labels | 4 | 28 | 0 | 0 | 4 | 0 | `div.technique-tabs` 2, `div.critique-stepper-bar` 2 |
| Tab or step panel | 20 | 124 | 0 | 0 | 20 | 0 | `div.technique-pane.active` 2, `div.technique-pane` 10, `div.critique-slide.active` 2, `div.critique-slide` 6 |
| Collapsible example frame | 1 | 1 | 0 | 1 | 0 | 0 | `details.sat-example` 1 |
| Table | 2 | 24 | 0 | 0 | 2 | 0 | `table.styled-table.wide-content` 2 |
| Prompt template | 2 | 35 | 0 | 0 | 2 | 0 | `div.template-block` 1, `div.template-block.wide-content` 1 |
| Code comparison frame | 1 | 2 | 0 | 0 | 1 | 0 | `div.code-compare.wide-content` 1 |
| Sources | 5 | 122 | 1 | 3 | 1 | 0 | `div.sources` 2, `div.sources-block` 3 |

### Interface

| Family | Blocks | Fields | C1 | C2 | C3 | Map | Markup |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | --- |
| Shared labels (navigation, controls, feedback) | 4 | 116 | 1 | 1 | 1 | 1 | `div` 4 |
| System map entry | 22 | 66 | 0 | 0 | 0 | 22 | `div` 22 |
| System map toolbar and legend | 17 | 17 | 0 | 0 | 0 | 17 | `span.toolbar-title` 1, `button.tb-btn.active` 1, `button.tb-btn` 3, `span.tb-hint` 1, `div.leg-section` 2, `div.leg-row` 9 |
| Site header and navigation | 9 | 21 | 3 | 3 | 3 | 0 | `header.main-header` 3, `details.mobile-core-nav` 3, `div.side-nav` 3 |
| Page and section tags | 13 | 13 | 4 | 4 | 5 | 0 | `div.hero-tag` 3, `div.section-tag` 10 |
| Numbers, arrows and icons | 27 | 27 | 2 | 0 | 25 | 0 | `span.sl-col-icon` 2, `span.cycle-step-num` 3, `span.cycle-arrow` 2, `span.technique-num` 12, `span.cst-num` 8 |
| Button and link labels | 15 | 15 | 2 | 4 | 9 | 0 | `a.next-btn` 6, `button.carousel-btn` 2, `button.critique-nav-btn.critique-prev` 2, `button.critique-nav-btn.critique-next` 2, `span.essb-notice-hint` 1, `span.template-copy-label` 1, `button.template-copy` 1 |
| Next-page bar text | 6 | 6 | 2 | 2 | 2 | 0 | `h4` 3, `p` 3 |
| Page title and accessibility text | 8 | 8 | 2 | 4 | 1 | 1 | `title` 4, `iframe` 1, `svg` 3 |

"Fields" is the number of separately stored pieces of wording. In the Markup column
the number after each entry is how many blocks use it.

### Bachelor slots

18 slots on C2 and C3 are filled from the bachelor's content, through 7 renderers:
`text` 6, `prompt-example` 6, `xml-panel` 2, `carousel` 1, `sat-example` 1,
`amd-example` 1, `md-panel` 1.

14 of the 18 sit inside a Common content block: 6 inside the technique panels
(`c3.block-9` to `14`), 4 inside the review step panels (`c3.block-30` to `33`), 2
inside the code comparison frame (`c3.block-47`) and 2 inside the collapsible example
frame (`c2.block-41`). The other 4 (`c2.examples`, `c3.amd_example`,
`c3.full_example_title`, `c3.full_example`) are not inside any content block.

### One visual group, several blocks

60 of the 122 content blocks are parts of 10 larger groups that the editor addresses
piece by piece.

| Page | Group | Blocks | Paths |
| --- | --- | ---: | --- |
| C1 §3 | Strengths and limitations grid (`sl-grid`) | 10 | `block-9` to `18` |
| C2 §1 | Part A (`part-block`) | 4 | `block-4` to `7` |
| C2 §1 | Part B (`part-block`) | 4 | `block-8` to `11` |
| C2 §1 | Part C (`part-block`) | 3 | `block-12` to `14` |
| C2 §2 | Functional comparison grid (`comparison-grid`) | 13 | `block-18` to `30` |
| C2 §3 | Two loop cards (`framework-cards`) | 2 | `block-38`, `39` |
| C3 §1 | Six prompt techniques (`technique-panel`) | 7 | `block-8` to `14` |
| C3 §1 | Six proactive techniques (`technique-panel.proactive-panel`) | 7 | `block-17` to `23` |
| C3 §2 | Review steps (`critique-stepper`) | 5 | `block-29` to `33` |
| C3 §3 | Review steps (`critique-stepper`) | 5 | `block-38` to `42` |

### One block, many parts

22 content blocks hold eight or more fields. The largest:

| Path | What it is | Fields |
| --- | --- | ---: |
| `c2.block-31`, `c3.block-56` | Sources lists | 40 each |
| `c1.block-4` | Timeline figure with its caption | 33 |
| `c2.block-37` | S.A.T diagram | 29 |
| `c2.block-15` | Sources list | 25 |
| `c3.block-50` | Prompt template, 14 labelled lines | 21 |
| `c2.block-10` | Chain of six nodes, plus two paragraphs | 14 |
| `c3.block-25` | Prompt template, 7 labelled lines | 14 |
| `c3.block-36` | Table, 6 rows | 14 |

### Where something can be added today

Read from the code (`templates` and `candidates` in `pipelines/common-content.js`);
not exercised in a browser for this record.

- **Added boxes, five templates.** `text` can be attached to any block. The other four
  copy an element that already exists in the same block, so each is available only
  where its original stands: `sl-card` in the 8 card blocks of C1 §3, `fn-card` in the
  10 card blocks of C2 §2, `dual-card` in `c2.block-6`, `gradient-row` in `c2.block-7`.
  C3 has none of the four.
- **Lists that can grow.** C2 example cards (1 to 50) and S.A.T cycles (0 to 50), both
  in the bachelor content. See [studio-block-editing.md](studio-block-editing.md).
- **Everything else is wording only.** A table row, a tab, a review step, a prompt
  template line, a principle card or a sources entry cannot be added from the editor.

## Findings

1. **The pages do not say what kind each component is.** Nothing in the markup or the
   stored content names a type. The editor knows a block by its position
   (`c2.block-7`) and its fields by their order (`Text 3`). The 22 families above
   exist only in this record.
2. **A block is not a component, in both directions.** Half of the content blocks are
   fragments of a larger visual group, and 22 blocks bundle many parts. In one place
   the two overlap: `c2.block-10` is a chain diagram that also contains a body text
   element with two paragraphs. That nested element is the single difference in the
   second count (7 `div.section-body` in the source, 6 as blocks).
3. **The same role is written several ways.** Sub-headings use three markups, body
   text four, notices three, title-and-body cards four. They look alike to a reader
   but share no class, so one style cannot be applied to them as they stand.
4. **Adding follows what was built, not a rule.** Four of the five box templates work
   only beside their original. Of the 22 families, three can receive a new member of
   their own kind (title-and-body cards in two grids, the dual card set, the gradient
   row set). C3, the largest page, has no addable kind except free text boxes.
5. **Half of the catalogue is interface.** 121 blocks and 289 fields are navigation,
   tags, numbers, button labels, shared labels and the system map. They need to stay
   editable for translation, but they are not components a team member arranges.
6. **Common and bachelor content are interleaved inside one component.** A technique
   panel is Common wording with a bachelor example inside it. "Is this Common or
   does it differ by bachelor?" is therefore a question about a part, not always
   about the whole component.
7. **Identifiers depend on position.** A block inserted in the source moves every
   later `block-N` on that page. This is already recorded in
   [editor-target-model.md](editor-target-model.md) (point 5 of the differences) and
   in the [incident record](workspace-readiness-incident-2026-11-04.md) as a mid-term
   recommendation. Nothing here changes it.

## Open decisions

For the owner. None of these is settled.

- **What is one component?** The block (as today), the visual group, or a declared
  unit in between. Proposals, the map and "who is editing" all need the same answer.
- **Which markups become one style?** Finding 3 lists the obvious candidates.
  Merging them changes the source pages and has to keep the page hash rules in
  `pipelines/orientation-schema.json` and existing drafts in mind.
- **Stable identifiers.** Whether to introduce them, and how existing approved
  content, drafts and pending requests are carried over.
- **Which kinds may be added, and where.**

## For a re-check

Things a second reader should test rather than accept:

- **The family table is a judgement.** It lives in `CONTENT` and `INTERFACE` at the
  top of the script. Disputable placements: `framework-transition-block` and
  `result-card` as cards; `flow-connector` as a notice; `chain-layout` beside
  `gradient-rows` as a row set; `cycle-bar` as its own family.
- **Content versus interface follows the path name** (`block-` or `extra-`), which is
  how the catalogue was built, not a judgement about each element. For example the
  numbers inside tabs are `extra-` blocks while the tab labels are `block-` blocks.
- **The threshold of eight fields** for "many parts" is arbitrary.
- **Only source pages were read.** Approved content, drafts and the live database
  were not, so added boxes that exist there (44 occurrences in the earlier audit)
  are not in these counts.
- **Nothing was looked at in a browser.** Whether two markups really look alike was
  judged from class names and structure.
- **Offline parser.** The catalogue ran under linkedom, as the repository tests do.
- Expected output of the summary run at `a3f2c20`: `blocks 243`, `contentBlocks 122`,
  `interfaceBlocks 121`, `fields 879`, `contentFamilies 22`,
  `distinctContentMarkup 49`, `courseSlots 18`, `unassigned 0`.

## Log

- **2026-12-03** (Claude) Wrote the script and this record. Both counts run; one
  difference found and explained. `sh checks/run-tests.sh` result is in the
  [course-structure log](course-structure.md#log).
