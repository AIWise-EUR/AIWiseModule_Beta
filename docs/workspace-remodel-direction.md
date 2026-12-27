# Workspace remodel: agreed direction

Working record, 2026-12-04 (Claude). The owner (Seyoon) brought handwritten idea
notes and settled the points below one question at a time between 1 and 4 December
2026. This file records those answers so that agents work from the same basis.

Nothing here is built except the view-only prototype in `lab/`, which is being
extended in stages ([lab-build-plan.md](lab-build-plan.md)), and the first editable slice described under the pilot. Anything that needs a
new table, policy or function will need SQL applied by the owner.

## Status

| Part | State |
| --- | --- |
| Direction | Agreed in conversation; recorded here. Open points are listed below |
| Existing structure | Counted, not cleaned up. [Inventory](component-inventory.md), [independent review](component-inventory-review.md) |
| Grouping on screen | Preview in `lab/`, built in stages with a review after each. Stage 1 (2026-12-09): read and edit modes, contents bar, side area, every part of C1 to C3, Common or bachelor on entry; reviewed by Codex, findings fixed, accepted by the owner moving on. Stage 2 (2026-12-10): adding, moving, hiding and deleting, another kind, different for one bachelor, emphasis and links, all as candidates; reviewed by Codex, R12–R14 fixed and waiting for Codex to confirm. The contents bar above the page was taken out on 2026-12-10 (see decision 13). Owner follow-up adds themed deletion confirmation and a matching EN/NL course list. Stage 3 (2026-12-11, at the owner's “3단계 시작”): my draft, proposals side by side, applying and dismissing as administrator, presence and the Map, all simulated with three sample colleagues and no server; built to decisions 6 to 10 as they then stood. The owner replaced that model the same day (decisions 25 to 30), so stage 3 is to be rebuilt. Stages, state and review: [lab-build-plan.md](lab-build-plan.md) |
| Editing in the new mode | First slice built 2026-12-08 behind a switch in Common Studio: wording in the C2 functional comparison, English, saved through the existing draft. Not yet tried by the owner. See [the pilot](#the-pilot) |
| What an author can do to a part | Under discussion since 2026-12-06; see the [insertion example](#choosing-the-insertion-position) and candidates under [Open](#points-for-discussion-what-an-author-can-do-to-a-part) |
| Existing Studio box insertion | Recovery and Control Tower preserve the intended gap. A removed or relocated neighbour requires a position choice. [Database setup](../supabase/BOX_INSERTION_ORDER_SETUP.md) |
| Recovery foundation | Separate Workspace editor with browser recovery implemented; wording saves installed; block keys installed. [Rebuild record](workspace-rebuild.md) |
| Working together: one working copy, options and a star per box, a key, closing a version; presence, map, external links | Wording and block keys installed. Owner applied wording closing SQL. Team layouts prepared for owner installation. Presence beyond the current block remains open. Decided 2026-12-11 (decisions 25 to 30), replacing personal drafts and proposals. The lab's stage 3 still shows the earlier model and is to be rebuilt |
| Source page clean-up and stable identifiers | Not started; only after the grouping has been tried |

## What the owner wants changed

From the notes, in the owner's words where possible.

- Menu names are not intuitive. "Common Studio" and "Content Studio" both need explaining.
- Too much is shown at once, the process is long, and it is unclear where you are.
- If the current format is kept, the problem is that it is crude: existing text and
  boxes are not connected or organised. Editing features have to reflect an
  understanding of the existing content.
- Each person sends their work separately, so collecting and merging is hard, and
  drafts in different states conflict.

## Decisions: Workspace

1. **Editing happens on the module page.** A team member reads the Beta page and turns
   edit mode on in place, as in a word processor's read and edit modes. Turning it on
   should feel like starting a car: tools appear over the page like a head-up display.
2. **Three surfaces.** Preview and feedback (the module page plus functions), Edit
   (the mode on that page) and Control.
3. **Control Tower becomes a map.** It is an overview opened from anywhere, not a
   stage to pass through. It shows where you are, who is editing where and where
   proposals are waiting, and it takes you there. Approval happens on the map.
   *2026-12-11:* proposals and their approval are replaced by decisions 25 to 30;
   closing a version starts from a button in the map, shown to administrators
   (“지도 안 마감 버튼”). The
   name "Control Tower" is to be replaced; "Map" is a working name only.
4. **Common Studio and Content Studio merge into one Edit.** Course Profile Builder is
   hidden for now.
5. **Common or bachelor is shown on entry.** On opening a component the editor says
   whether it is Common or differs by bachelor. If it differs, the author chooses
   which bachelor before editing.
6. **Drafts are personal and stored with the account.** Not in the browser. Only the
   author sees a draft. *Replaced 2026-12-11 by decision 25.*
7. **Proposals.** An author submits a draft for a component as a proposal. From then
   it is visible to the whole team. Several proposals can stand side by side on one
   component. An administrator applies one or dismisses them, per component.
   *Replaced 2026-12-11 by decisions 25 to 27 and 30.*
8. **Real time means visibility.** A new proposal or a decision appears for everyone
   without reloading. Typing in the same sentence at once is not required and is
   deferred.
9. **Presence.** A component someone has open for editing is highlighted with their
   name for everyone else, on the page and on the map. It does not lock.
   *2026-12-11: it locks; see decisions 28 and 29.*
10. **Two roles.** Administrator and team member, as today. Every team member can
    draft, propose, and see everything including others' proposals. Administrators
    additionally permit: apply or dismiss proposals, and publish Beta to the student site.
    *2026-12-11:* there are no proposals to apply (decision 25). A team member edits,
    saves options and moves the star; an administrator also closes a version, which
    publishes it (decision 30).
11. **External reviewers.** *2026-12-13: the link stays, and a reviewer can also have an
    account; see decision 46.* The team sends an external-only link. The visitor picks a
    name, with no password, previews and comments. A visitor sees only their own
    comments; the team sees all of them. Drafts, proposals and the map are not shown.
    Assumed by Claude and not objected to: an administrator can switch the link off or
    replace it, and external comments are marked as external.
12. **What an author may change.** Wording, plus a choice from predefined styles. Not
    free placement. See the open point on adding below.
13. **Navigation.** Both a horizontal bar at the top, where the whole table of contents
    is visible at once, and a side area for other uses such as tools, bookmarks and
    comments. Navigation serves editing as much as reading: its job is to get an
    author to the place they want to change. A priority view lists what the author
    bookmarked and where comments are waiting.
    *2026-12-10, owner, on the lab:* “위에 네비게이션 바 있잖아, 생각해보니까 오른쪽에
    있는데 굳이 또 위에 있을 필요가 없지 않나”. The bar at the top repeats the page's own
    list on the right. In the `lab/` preview the bar is taken out; the page's own list
    and the Map do its work. Claude's reading: this replaces “a horizontal bar at the
    top” for the lab. Whether the Workspace itself gets no bar is not said; what the
    page's own list does not cover is listed in
    [lab-build-plan.md](lab-build-plan.md#navigation-after-the-owners-remark-of-2026-12-10).
14. **Order of work.** Group on screen first, check, and only then touch the source
    pages. Reasons are in [the inventory](component-inventory.md) and below.
15. **Parts are classified by kind of information and its rank, not by content.**
    (2026-12-04) A part is a title, a label, body text, a caution, evidence or an
    example, whatever it says; six technique panels are then one template with six
    fillings. Rank means the level of the information itself (a title above a
    sub-heading above body text above a note), not what contains what. Rank follows
    the concept, not the type size. Example given by the owner: in the technique
    panel, "Perspective Assignment" is the essence and "Role / Persona" is the easier
    way of saying it, so the small line above the title is the higher concept, by a
    small step.
16. **Format: a choice, with a default from the same kind.** (2026-12-04) Font, size
    and layout can be selected. The default is how the same kind is formatted in the
    other components of the same kind, and the format control says that this is the
    default. The interface is in English. This refines decision 12.
17. **A tab name and its panel title are edited separately.** (2026-12-04) In all six
    techniques they are the same words today, kept as two fields (`c3.block-8` and
    the panel block). They stay two parts; changing one does not change the other.
18. **A format change asks how far it goes.** (2026-12-04) Each time, the author
    chooses between this part only and every part of the same kind. Applied to all,
    the choice becomes the default they share.
19. **Editing opens in a popup beside the part, not in a side bar.** (2026-12-05)
    There is no docked edit panel. Finding a place is left to the navigation of
    decision 13. The right-hand panel in the `lab/` prototype is the prototype's own
    layout and is not the intended editor. Condition noted by Claude: the popup must
    not cover the wording being edited. Decision 22 supersedes this placement rule.
20. **Format is chosen as one of a few ready-made styles.** (2026-12-05) An ordinary
    team member does not set font, size and alignment one by one; they pick a named
    style, as with a title style in a slide program. This narrows decision 16: the
    default is still what the same kind uses elsewhere, and the control still says
    so. Storage paths and other technical details are not shown to a team member.
21. **The popup is where the wording is changed, and its size can be changed by
    dragging.** (2026-12-05) Wording and style are edited in the same popup. The popup
    opens larger than the first prototype's, and the person editing drags its corner
    to make it wider or taller, as with a window.

22. **Open the editing window in the centre and drag its title bar to move it.**
    (2026-12-06) The window opens larger with a short entrance effect. Its corner
    still resizes it.

23. **Double-click a part to edit it.** (2026-12-06) A single click selects it. The
    centred editing window also opens with Enter on a focused part or the Edit selected part button.
24. **The editing layer has a look of its own.** (2026-12-10) Not the module's theme:
    “모던하고 심플하게 … 맥킨토쉬감성으로다가”, and blur is welcome (“이런 블러를 활용하는
    것도 좋고”). Of seven example looks the owner chose “E”: frosted glass, pill
    controls, one dark accent, the system typeface; then, finding its cream ground
    confusing (“크림색은 헷갈리긴 하네”), a lilac ground. Fading in and out is to be the
    same throughout (“전체적인 페이드 인아웃 효과 조정”). Built in the `lab/` preview. The
    module page keeps its own look, so tool and content can be told apart. What Claude
    chose in building it (the colours of the marks among them) is in
    [lab-build-plan.md](lab-build-plan.md#the-look-of-the-editing-layer).
    The controls are not to take the top of the screen: “위에 상단에 하기엔 좀 아깝고,
    클로드 펫처럼 뭔가 떠다니고 위치를 자유롭게 둘 수 있도록”. Claude's reading, built in
    the lab and not yet confirmed by the owner: one floating pane that can be dragged
    anywhere and, since the owner's word the same day (“항상 가장자리에 있도록”), rests
    at the nearest edge when let go ([the controls float](lab-build-plan.md#the-controls-float),
    [always at an edge](lab-build-plan.md#always-at-an-edge)). By the side
    of the screen it stands upright (“옆쪽으로 가면 세로로 배치”); the side is where a
    side edge is the nearest edge, the owner's choice of three ways to divide the
    screen; the turn is to be smooth (“프레임수를 높여서 부드럽게”). Pushed over the
    side it hides, like a phone's mini player, and leaves a tab (“미니 플레이어 사이드로
    빠지면서 숨겨지는”).

## Decisions: module framework

These concern how the module describes itself, not the Workspace.

1. **The Core / Bridge labels no longer fit the content.** Core was defined as general
   and independent of the course, yet Core now holds course-specific parts, which is
   what Content Studio edits. Bridge has two defining traits: specific to a course,
   and practical. A Bridge item is Core content applied to a course and a situation.
2. **The names stay; the definitions are to be rewritten.**
3. **Two components, by amount.** Each part is described by how much understanding and
   how much practicality it carries. They vary independently; a part can be high in
   both. Placement is never an either-or.
4. **Information and tool are different marks, not a third axis.** What Content Studio
   edits is information; what Bridge provides is tools.
5. **Human and AI: direction is perspective.** A perspective presupposes understanding
   of its own subject. What position on that line means is undefined.
6. **No single unifying axis is sought.**

## Why the source pages are not cleaned up first

Checked on 2026-12-04 at `7d0c3bf`.

- A page applies approved Common content only if the number of blocks, their paths and
  their field names match the source exactly. Otherwise it shows the unedited source
  with "The latest shared content could not be loaded" (`pipelines/common-content.js`,
  `apply`). The repository holds 7 approved Common files with 445 blocks and 1,669
  fields keyed this way. The live database, pending requests, saved versions and
  browser drafts hold more that local tests cannot see.
- Unifying markup changes field names inside a block as well as block numbers, so a
  wrong mapping puts text in the wrong place without any error.
- Publishing compares each page with the hash in `pipelines/orientation-schema.json`
  and refuses with `source_schema_outdated` until the schema is rebuilt.
- There is no automated visual comparison in `checks/run-tests.sh`.

Grouping on screen changes none of these, because stored paths stay as they are.

## The pilot

Two components, chosen in the [independent review](component-inventory-review.md):

| Component | What it tests |
| --- | --- |
| C2 functional comparison (3 column headings, 10 cards, 13 blocks) | Can one visual group be read and edited at two levels: the group, then a card? |
| C3 prompt techniques, first group (labels, 6 panels, 6 bachelor examples) | Can one surface show Common wording and a bachelor example without confusing them? |

Steps:

1. View-only prototype in `lab/`. On the real page a part is chosen and a popup
   opens in the centre and gives its kind of information, a choice of ready-made styles with the
   default named, how far the style goes, and who would see a change. No saving.
   **Built; awaiting the owner.**
2. First editable slice, using the existing editor's functions and save path, English
   only, the C2 comparison first, behind a switch. Known difficulty: an editing
   session today covers one scope, one chapter and one language with one draft, and a
   technique panel spans Common and a bachelor.
   **Built 2026-12-08 for the C2 comparison; awaiting the owner.** How it is made:

   - Where: Common Studio, C2, English. A button, "Edit on the page · trial", is in
     the editor's toolbar and is off until pressed. It is remembered for the browser
     tab only. Other chapters, Dutch and the bachelor Studios do not show it.
   - What changes when it is on: the 13 blocks of the comparison stop opening the
     side editor. A click on the preview selects a part (a column heading, a card
     title, a card's text), a double-click opens a floating window on it, as in
     decisions 22 and 23. Every other block on the page keeps its Edit button.
   - Saving: the window's typing calls the editor's own text edit, and its Save
     draft presses the editor's own Save draft. The draft is therefore the same
     record under the same key, restored on reload, shown by the side editor, and
     sent to Control Tower as before. Nothing new is stored and no SQL is involved.
   - Code: `workspace/page-editing.js`, called from `workspace/common-studio.js`.
     Which fields make up a part is read from `lab/group-model.js`; what is stored
     stays the block path and field name, so a change to the kinds table cannot move
     saved text.
   - Left out on purpose: styles (decision 20 is not built; the styles are not
     agreed and a part has nowhere to store one), the C3 techniques and bachelor
     examples (the difficulty named above), Dutch, adding, hiding and moving.
   - Not what decisions 1 and 6 ask for yet: this is the preview inside Common
     Studio, not the Beta page itself, and the draft is still in the browser.
3. Stable identifiers and source clean-up, with a mapping, a freeze, a restore point
   and live-data verification.

## Open

- **Which styles exist.** Decision 20 settles that there are a few named styles per
  kind. Their names, their number and their values are not agreed, nor who may see
  the detailed settings behind them. The prototype offers three candidates: Default,
  Emphasis (one step larger, bold) and Subtle (one step smaller, lighter).
- **What counts as one component:** the visual group, the small part, or both levels
  (group for the map and presence, part for editing and proposals). Step 1 of the
  pilot exists to help decide this. Owner, 2026-12-09, asked whether the group
  should be marked together with a chosen part: “일단 전체를 여는 게 맞을 것 같애”
  (for now the whole should open). The lab now tints the whole block around the
  chosen part. Shown both windows, the owner added the same day: “전체로 열고 해당
  부분으로 바로 시작할수 있게 위치를 잡아주는게 좋을 것 같다” (open on the whole, and
  position it so work starts at that part). The lab's editing window now holds the
  whole block and starts at the opened part. Still open: whether the larger visual
  group (the comparison as one thing) is a level too.
- **The ladder of ranks.** Decision 15 settles that rank is the level of the
  information. The steps themselves are not agreed. The prototype uses Claude's
  proposal: six heading levels (page title, section title, sub-heading, group title,
  concept, title), then body, then supporting text, with tab labels, step labels and
  markers given no rank of their own. Only "concept just above title" comes from the
  owner. The name "Concept" is Claude's; the earlier name "label" was not understood.
- **The kinds themselves.** The 29 kinds in `lab/group-model.js` and their names are
  Claude's proposal from the markup, not the owner's list.
- **Text inside diagrams** does not wrap and needs a length limit if authors may edit
  it; step bar and narrow tab labels grow sideways. Measured 2026-12-04.
- Rewritten definitions of Core and Bridge; the meaning of position on the Human and
  AI line; names to replace "C1 to C3"; menu names.
- Whether search is needed at all if titles are short.
- A note or description attached to a change.

### Points for discussion: what an author can do to a part

Raised 2026-12-06 while starting on adding. The owner asked whether the three sizes
of adding below cover everything editing needs. They do not on their own. The lists
here are Claude's candidates, set down at the owner's request as points to discuss.
None of it is decided.

**The whole set, in four verbs.** Every editing need is one of four things done to a
part: change it, put one in, take one out, move it.

| Verb | Action | Where it stands |
|---|---|---|
| Change | Wording | In the `lab/` preview |
| Change | Style, from ready-made styles (decision 20) | In the `lab/` preview; the styles themselves are open |
| Change | Kind, such as body text turned into a caution | Not discussed; shown in the `lab/` preview as a candidate (stage 2) |
| Change | Different for one bachelor where the wording is Common | Not discussed; shown in the `lab/` preview as a candidate (stage 2) |
| Put in | Adding, in the sizes below | Under discussion; all three sizes shown in the `lab/` preview as candidates (stage 2) |
| Take out | Hiding (deactivating) as an alternative to deleting | Owner, 2026-12-10: “숨기기만 두고, 나중에 숨기기 목록에서, 삭제를 하지 뭐”. On the page a part is only hidden; deleting is done afterwards from the list of hidden things. Built that way in the `lab/` preview (stage 2) |
| Move | Order of cards, tabs or sections | Not discussed; shown in the `lab/` preview as a candidate (stage 2) |

**Adding, by size.** The notes list duplicating a template and adding a box or
section, drawn from existing shapes and from commonly used templates. This goes
beyond decision 12. Three sizes on a page:

1. One more of the same: another card in a C2 comparison column, a seventh tab in
   the C3 techniques.
2. One more part inside an existing box: a caution line in a card that has none.
3. A whole new section that the page did not have.

Owner (2026-12-06): all three are probably needed.

#### Choosing the insertion position

The author usually knows where new content belongs. Choose that position first, then choose what to add. The author can move the new item later.

**Design proposal.** On the left, the inset line adds content at the end of *Preparation*. On the right, the full-width line adds a new section between *Preparation* and *Practice*. The line and button label show the destination before the author clicks. The same distinction applies at other levels of the module.

![Two views of the same activity page. Add content sits inside Preparation. Add section sits in the gap before Practice.](insertion-position-example.png)

**Adding that the three sizes do not cover.**

- Inside a sentence: a link, or emphasis on some of the words. Nothing new is made;
  it happens within the wording.
- What is not text: a picture or a diagram.
- Larger than a section: a whole new page.

**Questions that follow.**

- Is the list of actions complete? Owner (2026-12-08): nothing is missing.
- Which of the actions an ordinary team member gets, and which only an administrator.
- Where an added part takes its shape from: a copy of its neighbour, or a list of
  templates.
- What keeps an added, moved or removed part from breaking its surroundings (a
  seventh tab in a bar made for six; see the measurements above and the conflicts
  the owner expects below).
- How adding, removing and moving appear as a proposal next to wording changes.

25. **One working copy; what is saved shows for everyone at once.** (2026-12-11)
    “페이지에 관리자 적용 빼고 그냥 다 반영시켜 바로바로.” There is no personal draft
    kept from the others and no proposal that an administrator applies. A saved change
    is on the page for every account. Replaces decisions 6 and 7 and the first right
    of an administrator in decision 10.
26. **A box can hold several options (“안”).** (2026-12-11) “하나의 박스를 여러 안으로
    해놓고 해당 버전은 어떤 거로 갈지 그 여러 안 중에 선택”. Saving asks: overwrite, or
    save as a new option. Anyone may overwrite anyone's option (“일단 누구의 안이든 덮어
    쓸 수 있는거로”), and every state an option has had is kept in an archive (“그 각
    버전은 다 아카이브 되도록”).
27. **A star marks the option that is shown.** (2026-12-11) “별표 (즐겨찾기처럼) 해서
    표시안을 보여주자”. Of a box's options the starred one is what the page shows. The
    editing window lists the box's options and the star is moved there, by anyone
    (“아무나 옮길 수 있고”).
28. **A key: one person at a time has a box open for editing.** (2026-12-11) “누가 해당
    창을 열고 있으면 다른 사람은 못열도록”. Replaces “It does not lock” in decision 9;
    the name on the box stays. The key is given back when the window is closed. After
    a time without typing or other activity that person gets a notice with a
    countdown; at its end the window closes or goes inactive and the key is given
    back. What was not saved then stays in that browser only (“로컬에만 남기는거로”); on
    coming back, a step doing the job of today's merge window
    (`workspace/draft-recovery.js`) brings it together with what is there now. Not
    that window as it is: “그 병합프로세스의 역할을 해야한다지 꼭 그거대로 해야된다는
    아니야. 개선할 점이 많아서.”
29. **A box someone else has open opens read-only, with a notice.** (2026-12-11) The
    options can be read and the star can still be moved, by those with the team member
    right only (“읽기전용과 안내문. 별표는 옮길 수 있지 읽기전용도. 단 권한상 team member
    만”). Claude's reading: administrators included; an external reviewer not.
30. **Closing a version is publishing, and it is the administrator's.** (2026-12-11)
    When, is at the administrator's discretion (“관리자 재량으로 마감”). At closing each
    box is compared with what the student site has now (“학생 사이트에 게시되어있는
    상태”) and with its options. The starred option is the default; the administrator
    goes through the boxes, keeps or changes each choice by clicking, so that options
    from different people can be mixed (“골라 섞는거”), and then publishes (“일단 별
    붙은거로 디폴트로 하되, 마지막에 다 셀렉을 한 뒤 publish”). Options not chosen go to
    an archive from which they can be taken out and looked at later.
31. **An option belongs to one item; a version to one language and bachelor; the
    archive has a tab of its own.** (2026-12-11) “안은 아이템 하나 단위야. 버전은 언어와
    bachelor 조합버전. 아카이브는 따로 탭을 만들어야지.” Where decisions 26 to 30 say
    “box”, the options and the star are those of a single item (one part, such as a
    title or a body text). A version that is closed and published is one combination
    of language and bachelor.
32. **The closing screen can be looked at in more than one way, chosen there.**
    (2026-12-11) “둘 다 하면 안되나? 옵션을 선택할 수 있게. 첫번째는 fast check 이렇게”.
    One way, “Fast check”, lists only the items that differ from the student site.
    The other shows the whole page as it looks, with every item and only the changed
    places marked; previous and next icons in the control bar scroll to the previous
    or next changed item (“페이지 모습 그대로 다 나오고 달라진 곳만 표시, 컨트롤바에서
    이전 다음 아이콘 누르면 다음 변경항목으로 자동 스크롤”).
33. **The key is on the block.** (2026-12-11) The whole block the editing window
    opens is locked while it is open; inside it, options are saved per item
    (decision 31). Claude recommended it as the plainest rule (one window, one key,
    one name on the block); the owner: “오케이 그렇게 해 블록단위로”.
34. **Adding, moving and hiding are options too.** (2026-12-11) A change to the
    structure is saved as an option and chosen with the star, like wording. How its
    before and after are shown: the arrangements of a row side by side, matched by
    part. A part the student site has carries the number of its place there into
    every column; a part that was added carries a letter, and a column without it
    leaves that row empty, so what follows stays level; a moved part shows its number
    at its new place. Nothing is drawn between columns. Proposed by Claude after the
    owner's objections (“뒤로 쫙 밀리면서 이게 위치대응이 안되지 않나”, “두개 추가하면
    어떡할거야”), built in the lab, and accepted from its screenshots: “이대로 좋아”.
35. **Every publication leaves a written summary.** (2026-12-11) Shown the outline
    with numbers and letters, the owner: “publish 될때마다 저렇게 텍정리를 하면 좋겠네
    아카이브랑 다 해서”. Each time a version is published, what changed is set down
    as text in that form and kept with the archive. After publishing the outline is
    numbered afresh (“목차 숫자도 다 다시 정렬하고”): what was published is the new 1 to
    n, and a part that was added has a number from then on.
36. **An option on a Common item is for every bachelor.** (2026-12-11) “common 이면
    모두.” Its options and its star are shared by all bachelors. Parts that differ by
    bachelor, the examples among them, have their options per bachelor.
    Published, a Common change is on every bachelor's page at once, in that language:
    “common 을 수정하는건 다 수정되는게 그냥 본질이야. 한번에 다 수정되어야지 모든
    페이지에서. 언어만 맞다면”.
37. **A change in one language is announced in the other.** (2026-12-11) Options are
    per language. While someone adds or changes something in one language, a notice
    tells them that the other language has nothing there yet and that its version
    will carry a mark saying so. In the other language, at that place, a notice says
    that the other language's version was changed or added to here. Owner: “입력할때
    다른 언어에는 현재 빈칸이고 … 그 쪽 버전에 표시가 되어있다고 안내문구. 그리고
    다른언어 버전에는 타 언어 버전에는 이 위치에 수정 혹은 추가가 있었음 이렇게
    안내문구”. The notice stays until that place is changed or filled in that
    language (“계속 남아있도록 해. 뭐 고치거나 채우면 사라지는거고”).
38. **An administrator can take a key back.** (2026-12-11) The person who had the
    block open is told, and what they had not saved stays in their browser, as when
    the countdown runs out (decision 28). Owner: “회수하면 알림이 가고 브라우저에
    남는거”.
39. **Only an administrator brings something back from the archive, for now.**
    (2026-12-11) “관리자만 일단”. Claude's reading: everyone on the team can look at
    the archive tab; bringing an archived option back as an option of its item is the
    administrator's.
40. **A closing covers all pages and is an occasion.** (2026-12-11) C1 to C3 are gone
    through and published together, not page by page. It is done against a deadline
    or, say, at the end of a month, as a settling of accounts: “한번에 게시. … 데드라인을
    정해놓거나, 월말이나 이렇게 해서 한번에 결산해서 올리는 어느정도 사이즈 있는
    이벤트야”. Between closings the student site does not change.
    Editing is not locked on that date; the size of it is the reason it is done in
    one go. The administrator will have a button for closing, later (“마감 날짜에
    잠기는건 아니야. … 마감 버튼이 있을거야 관리자한테 나중에”).
41. **Just before publishing, what changed meanwhile is shown once more.**
    (2026-12-11) While the administrator goes through the closing screen the team can
    still save options and move stars. Before the version is published, the places
    that changed since the closing was begun are put before the administrator again
    (“게시 직전 다시 확인”).
42. **The key's clock: 30 minutes, then 5, and “Are you there?”** (2026-12-11) After
    30 minutes without activity the notice asks “Are you there?” and counts down 5
    minutes (decision 28). The person can choose not to be asked for a while, in
    steps of half an hour (0.5, 1, 1.5 h and so on, up to 6 hours: “6시간까지”),
    picked as on the iPhone's timer.
    Once such a time is set, the control bar grows downward and shows it there; in
    that panel the countdown can be hidden and the time can be cancelled. Owner:
    “30분 5분으로 하고, Are you there? 라는 문구와, (30분단위로) 얼마동안 묻지 않기 …
    아이폰 타이머설정하듯이 디스플레이 해서, 키 락 타이머가 설정되면 아래 컨트롤바
    아래가 확장되면서 뜨고, 카운트다운을 숨기기도 가능하도록. 해제도 가능하게. 그
    확장패널에서”.
43. **Coming back: save as a new option, or discard.** (2026-12-11) What was left in
    the browser when a key was returned (decisions 28 and 38) is, on coming back,
    offered item by item with two choices: save it as a new option, without the star,
    or discard it (“새 안 저장 또는 버리기”). Nothing is overwritten there, so the
    choice between two copies that today's merge window asks for is not needed.
44. **Today's members are the team members; reviewers are apart.** (2026-12-11)
    “지금 멤버가 결국 team member 야. 리뷰어는 따로 빼는거고”. An account with the
    `member` role, which today may only preview and comment, becomes a team member
    of decision 10: it edits, saves options and moves the star. Someone who only
    reviews is not a member but a reviewer, kept separately. What a reviewer is (the
    link of decision 11 only, or also an account) is being asked.

45. **Sentences are changed by double-clicking them in the page.** (2026-12-12) The
    wording options route is the team's way to change a sentence. The chapter fields
    under Tools (drafts sent through Control Tower) are for what cannot be
    double-clicked. Checked on C2: 156 of 158 parts can be double-clicked; the two
    that cannot are the bachelor examples. "Bachelor examples" and "System map" do
    not overlap with wording options; "Shared text & navigation" does, for nearly
    all of its 63 items. The Editor now limits Tools to navigation, labels,
    structured examples and the system map. Earlier drafts with page wording
    need separation before sharing. See [team chapter options](workspace-rebuild.md).

46. **A reviewer has an account.** (2026-12-13) “계정도 주기”. Answers the question left
    in decision 44: a reviewer is not only a visitor on the link of decision 11 but a
    third kind of account beside team member and administrator. Today the database
    allows only `member` and `admin`, and nothing for reviewers is built. A reviewer
    previews and comments, nothing else (“미리보기와 댓글만”): no editor, options, star,
    Tools, Control Tower or publishing. A reviewer sees every comment (“모든 댓글 보기”),
    which replaces “a visitor sees only their own comments” of decision 11. The
    passwordless link of decision 11 stays beside the account (“링크 그대로 두기”, after
    first saying to drop it).



### Points for discussion: working together after 2026-12-11

Decisions 25 to 30 were given in answers to one question at a time. What they leave
unsaid, as far as Claude can see. None of it is decided.

- **“At once.”** Claude reads decision 25 as: when it is saved, for everyone, without
  reloading (decision 8). Not: while it is being typed.
- **What the Beta site shows.** Presumably the starred option of every box. Not said.
- **Structural options, what is left.** The comparison is decision 34. Claude's
  choices in building it are still open
  ([lab-build-plan.md](lab-build-plan.md#options-of-an-arrangement)): that such an
  option belongs to a row and not to an item, the names, and that the pane covers the
  page while the star is moved.
- **The archive.** Whether team members can look at it (Claude's reading of decision
  39: yes), and whether anything is ever removed from it.
- **Telling the team about a closing.** Whether a deadline is shown beforehand.
  Asked; the owner answered only that editing is not locked.
- **The publication summary.** Decision 35. Whether it also names who published and
  when, who made each chosen option, the options that went to the archive, and the
  wording before and after. Asked, not answered.
- **After publishing.** The numbering starts afresh (decision 35) and options not
  chosen go to the archive (decision 30); Claude reads this as every item starting
  again with one option. Not said.
- Feedback in two rounds, “choose one of the update options, publish” (the notes
  below) now has a form in decisions 26 and 30.

## Raised in the notes, not yet discussed

- **Feedback in two rounds:** preview, collect feedback and devise a solution, edit,
  annotate one's own draft, second feedback session, revise, choose one of the update
  options, publish. Supporting pieces named: real-time feedback, comment tags, and a
  way to show whether a comment was acted on.
- **Conflicts the owner expects:** real-time synchronisation; an edit to one component
  breaking or changing another; handling accumulated feedback comments.
- **Kinds of work:** small wording change, addition, deletion or hiding, translation
  as a version, and one more version kind that could not be read from the note.
- **AI Dock:** each person plugs their own AI into the Workspace, to type and edit for
  them and to give technical support with access to how the space is built, without
  permission to change the system. Claude's suggestion, not a decision: such edits go
  through the same draft and proposal path as a person's, so they cannot bypass an
  administrator.

## Log

- **2026-12-04** (Claude) Recorded the direction at the owner's go-ahead, before
  building the `lab/` prototype.
- **2026-12-04** (Claude) Owner: classify by kind of information and rank, not by
  content; let authors select font, size and layout, defaulting to the same kind
  elsewhere and saying so; interface in English. Recorded as decisions 15 and 16 and
  shown in the prototype. Also measured that text boxes grow with longer wording at
  1280, 390 and 320 px with nothing cut off, except text inside diagrams, the C3 step
  bar and the technique tab strip on narrow screens; bachelor example renderers were
  not measured.
- **2026-12-04** (Claude) Owner, asked which sense of rank: the level of the
  information. Decision 15 updated; the ladder of ranks is open. Prototype unchanged.
- **2026-12-04** (Claude) Owner on the small line above a technique title: it is the
  essence of the title and so ranks slightly above it. The prototype now calls it
  Concept, heading level 5 of 6, with Title at 6. `.sat-subtitle` in C2, which
  expands a title instead, became its own kind, Subtitle, without a rank.
  `sh checks/run-tests.sh`: all 67 test files passed.
- **2026-12-04** (Claude) Owner: a tab name and its panel title are edited
  separately. Recorded as decision 17. The prototype already lists them as two parts.
- **2026-12-04** (Claude) Owner: a format change offers the choice between this part
  and all parts of the kind. Recorded as decision 18 and added to the prototype as
  "Apply to". Checked in headless Chrome: 64 states at three widths, smallest
  distance between two frames 6 px, wording crossed 0.
  `sh checks/run-tests.sh`: all 67 test files passed.
- **2026-12-05** (Claude) Pushed `d56ac82`; Checks run 47510874996 and the Pages
  deployment succeeded; both groups open at the deployed `lab/` address. Owner:
  editing in a popup only (decision 19), and the controls must be simpler than the
  full set of settings the prototype shows (Open).
- **2026-12-05** (Claude) Owner: format is a choice among a few ready-made styles.
  Recorded as decision 20. Prototype not yet changed.
- **2026-12-05** (Claude) At the owner's go-ahead, rebuilt the prototype to decisions
  19 and 20: no side panel, a popup beside the chosen part, three candidate styles,
  a bar above the page for moving between parts, and no technical details. The lists
  by structure, by kind and as the editor lists it are gone with the panel. Checked
  in headless Chrome: 189 states at 1440, 700 and 390 px; the popup never covered the
  chosen part and stayed inside the window; smallest distance between two frames
  6 px; wording crossed 0; browser storage empty. Not checked: the built-in browser
  pane and the deployed address for this version.
- **2026-12-05** (Claude) Owner asked where text editing had gone. The prototype had
  never had it; it is now in the popup: wording boxes that change the page as they
  are typed, one per run where a part has emphasised words, and an undo for the part.
  Still a preview that nothing saves. Checked in headless Chrome: 198 states at three
  widths, no overlap or placement problem; in 4 phone states the part filled the
  window and the popup sat at the bottom over its last lines.
  `sh checks/run-tests.sh`: all 67 test files passed.
- **2026-12-05** (Claude) Owner: the popup must be larger, better still resizable by
  dragging (decision 21). The popup now opens 380 px wide and its lower-right corner
  drags it between 280 px and the window's width; the chosen size is kept for the
  next part until the page is reloaded. Checked in headless Chrome: dragged larger,
  smaller and past the window edge, the popup stayed inside the window and clear of
  the chosen part; the full walk again gave 198 states with no overlap or placement
  problem (3 phone states where the part fills the window).
  `sh checks/run-tests.sh`: all 67 test files passed. Not checked: the built-in
  browser pane, a touch screen (a phone has no corner to drag with a mouse), and the
  deployed address for this version.
- **2026-12-05** (Claude) Pushed `e6fc484`; Checks run 47516535735 and the Pages
  deployment succeeded. On the deployed address in headless Chrome at 1440 px: typing
  changed the title on the page and undo restored it, dragging the corner took the
  popup from 380 to 500 px wide with the popup still open, inside the window and
  clear of the part; no errors, browser storage empty. Not checked there: phone
  width, a touch screen, the built-in browser pane.

- **2026-12-05** (Codex) Restyled the selection popup and course picker with the
  module's teal palette. The title and scope share a header. Style presets and
  application scope have distinct selected and keyboard-focus states. Tested both
  pilots in headless Chromium at widths of 1280, 390 and 320 px with local source
  pages: text preview, emphasis, scope selection, undo, closing with Escape, course
  changes and horizontal fit. Desktop resizing was also exercised. The narrow
  widths used touch emulation.

- **2026-12-06** (Codex) Implemented decision 22 for both lab pilots. The floating window stays inside the module viewport, supports arrow-key movement from the title bar and honours reduced motion.

- **2026-12-06** (Codex) Both lab pilots use double-click to edit. The six C3 technique examples now preview edits to their weak and improved prompts and support undo.

- **2026-12-06** (Codex) Matched the lab popup’s entrance and exit to the module’s page fade, with immediate open and close under reduced motion.

- **2026-12-06** (Claude) Owner chose adding as the next subject, thought all three
  sizes of adding would be needed, and asked whether they cover every editing need.
  At the owner's request the answer is recorded under Open as points for discussion:
  four verbs (change, put in, take out, move), the actions under each with where
  each stands, and what the three sizes of adding leave out. Nothing decided; no
  code changed. `sh checks/run-tests.sh`: all 67 test files passed.

- **2026-12-08** (Codex) Added the [insertion position mockup](#choosing-the-insertion-position) for design discussion.
- **2026-12-08** (Claude) Owner: no action is missing from the list above; and the
  pace is to go up, starting with real saving. Built the first editable slice (pilot
  step 2) as described under The pilot. Checked in headless Chrome with the editor's
  isolated harness (`workspace/tests/page-editing.browser.cjs`): switch on, select,
  open the window, type, Save draft, undo, move the window, reload and find the draft
  restored, see the same field in the side editor, send to Control Tower with the
  backend simulated; C3 and Dutch show no switch. The existing 20-combination editor
  regression (`editor-operations.browser.cjs`) still passes, and the real Workspace
  page loads the new file without errors. `sh checks/run-tests.sh`: all 68 test files
  passed (one new: `page-editing.test.cjs`). Not checked: a signed-in session on the
  deployed Workspace, a phone, a touch screen, and a draft that needs recovery beyond
  the unit test.
- **2026-12-08** (Claude) Pushed `2cdc142` (the first editable slice); Checks run
  47983413071 and the Pages deployment succeeded, and the deployed Workspace serves
  `page-editing.js` and the changed `common-studio.js`. The switch itself was not
  tried there, because that needs a signed-in session.
- **2026-12-08** (Claude) At the owner's request the Workspace shows a notice to
  everyone who opens it: an update is in progress, first phase until Thursday 10
  December 2026. It is a block at the top of `workspace/index.html`;
  `workspace/workspace.js` takes it down after that day by the reader's clock. To
  extend it change `data-until` and the date in the sentence; to end it remove the
  block. Checked in headless Chrome at 1440 and 390 px (no overlap, no sideways
  scroll) and with the clock set to 10 and 11 December. `sh checks/run-tests.sh`:
  all 68 test files passed.

- 2026-12-08 · Studio box insertions now use stable neighbouring IDs during recovery and approval. Concurrent approvals retain the first approved box in a shared gap. English and Dutch use the current approved translations when projecting a compatible insertion. Page and section placement remain separate design work.

- **2026-12-09** (Claude) The owner asked for everything agreed here to be shown in
  the `lab/` prototype, in stages, each reviewed with Codex before the next begins.
  A build record, [lab-build-plan.md](lab-build-plan.md), holds the stages, their
  state, the builder's choices that are not decisions, how to check, and the review.
  Stage 1 is built: the page opens for reading and an "Edit mode" switch turns
  editing on in place (decision 1); a map opens over either (decisions 2 and 3, places
  only for now); a contents bar shows C1 to C3 with all sections at once and a side
  area holds bookmarks and tools (decision 13); every part of the three pages can be
  chosen, not only the two pilot groups; a part that differs by bachelor asks which
  bachelor before it can be typed (decision 5). Marks are now tints without lines.
  Nothing is saved; what is typed is held in memory for the visit. No decision was
  added. `sh checks/run-tests.sh`: all 69 test files passed.
  `workspace/tests/lab-view.browser.cjs` passed in headless Chrome at 1440 and 390 px.

- **2026-12-09** (Claude) Stage 1 of the lab was reviewed by Codex, who fixed four
  defects at the owner's request; Claude checked those fixes and closed four
  follow-ups. One thing changed in how decision 18 is shown: how far a style goes is
  now chosen before the style and stands above it in the window, and choosing it
  changes nothing by itself. Details in [lab-build-plan.md](lab-build-plan.md#review).

- **2026-12-10** (Claude) The owner said to go on to the next stage of the lab. Stage 2
  is built there: every action of “what an author can do to a part” can be tried as a
  preview, each labelled a candidate. Nothing in the tables above changes standing
  because of it; the lab only makes the candidates visible. Choices Claude made to
  build it are listed in [lab-build-plan.md](lab-build-plan.md#stage-2-what-an-author-can-do-to-a-part).

- **2026-12-10** (Claude) Decision 13 amended by the owner's remark on the lab: no
  contents bar above the page where the page's own list already stands on the right.
  Stage 2 review findings R12–R14 fixed.

- **2026-12-10** (Claude) Decision 24 added: the editing layer has its own look; the
  owner chose example “E” and it is built in the lab.

- **2026-12-10** (Claude) Decision 24 extended: lilac ground instead of cream, one fade
  for everything the editing layer shows and hides. A preview pane beside the page was
  raised by the owner and dropped (“오케이 빼고”).

- **2026-12-10** (Claude) Decision 24 extended again: the controls float instead of
  lying across the top. Built in the lab as Claude's reading of the owner's remark;
  the owner went on from it the same day.

- **2026-12-10** (Claude) Decision 24: the floating controls stand upright by the side;
  the owner chose division by the nearest edge. Built in the lab.

- **2026-12-10** (Claude) Decision 24: the floating controls can be put away over the
  side, at the owner's word. Built in the lab and pushed.


- **2026-12-10** (Codex, owner clarification) The floating control panel's cells
  should align in width and position. Deletion should be available directly on the
  page (“페이지에서 바로 삭제할 수 있게 변경”), replacing the Lab's earlier
  hidden-list-only rule. Implemented locally; see `lab-build-plan.md`.

- **2026-12-10** (Codex, owner follow-up) The hover highlight should carry a corner
  × for immediate deletion. Implemented for the highlighted part in edit mode with
  existing undo; the Actions panel still handles explicit card/section deletion.

- **2026-12-10** (Codex, owner follow-up) Delete must ask for confirmation. The
  floating controls must provide previous/next icons for Undo/Redo. Implemented
  alongside the correction to upright course and hint centering.

- **2026-12-10** (Claude) Decision 24: the floating controls always rest at the nearest
  edge, at the owner's word; see the lab build plan, “Always at an edge”.

- **2026-12-10** (Codex, owner follow-up) Delete confirmation uses the same lilac
  design as the floating controls. Language selection is included in the course
  list (English/Nederlands); language edits and history stay separate in memory.

- **2026-12-10** (Claude) Decision 13's side area is named Side menu in the lab and lies
  over the page instead of beside it, at the owner's word; see the lab build plan,
  “Side menu, over the page”.

- **2026-12-10** (Codex, owner follow-up) The opened course/language list now uses
  the same lilac visual design as the controls, including in upright and phone layouts.

- **2026-12-11** (Claude) The owner said to start stage 3 of the lab. Built there:
  decisions 3 and 6 to 10 as something to look at, with three made-up colleagues and
  no server. No decision was added or changed. What Claude had to choose to build it
  (what my draft is after a decision, that applying one proposal closes the others on
  the block, where names are drawn, that a proposal carries more than wording) is
  listed in [lab-build-plan.md](lab-build-plan.md#stage-3-working-together) as
  builder's choices.

- **2026-12-11** (Claude) Before pushing stage 3 the owner asked where its builder's
  choices belong. Claude proposed moving those about how the Workspace behaves to
  Open, and the owner answered them one at a time instead. The first answer changed
  the model: a key on an open box, one working copy with no administrator's approval,
  several options per box with a star for the one shown, and an administrator who
  closes a version by choosing per box and publishing. Recorded as decisions 25 to
  30; decisions 3, 6, 7, 9 and 10 carry a note of what replaced them. What the answers
  leave unsaid is under Open, “working together after 2026-12-11”. The lab's stage 3
  was built to the earlier model and has not been changed.
- **2026-12-11** (Claude) The owner added: an option is per item, a version is one
  language and bachelor, the archive has its own tab. Decision 31.
- **2026-12-11** (Claude) The owner: the closing screen offers a choice of views, the
  first named “Fast check”. Decision 32.
- **2026-12-11** (Claude) The owner settled the second view of the closing screen
  (decision 32) and that the key is on the block (decision 33).
- **2026-12-11** (Claude) The owner: structural changes are options with a star as
  well (decision 34), and asked how their before and after would be shown. Claude's
  candidate is under Open.
- **2026-12-11** (Claude) The owner: each publication is to leave a text summary in
  the outline's form, kept with the archive (decision 35).
- **2026-12-11** (Claude) The owner: outline numbers start afresh after publishing
  (decision 35); an option on a Common item is for every bachelor (decision 36).
- **2026-12-11** (Claude) The owner: a Common change, once published, is on every
  bachelor's page at once in that language (added to decision 36).
- **2026-12-11** (Claude) The owner: a change or addition in one language leaves a
  notice at the same place in the other, and the person typing is told so
  (decision 37).
- **2026-12-11** (Claude) The owner: the notice between languages stays until that
  place is changed or filled (decision 37); an administrator can take a key back,
  with a notice to its holder (decision 38).
- **2026-12-11** (Claude) The owner: only an administrator brings something back from
  the archive, for now (decision 39).
- **2026-12-11** (Claude) The owner: a closing publishes all pages at once and is a
  sizeable event, at a deadline or a month's end (decision 40).
- **2026-12-11** (Claude) The owner: editing is not locked for a closing, which is a
  button the administrator gets later (decision 40); what changed during a closing is
  confirmed again just before publishing (decision 41).
- **2026-12-11** (Claude) The owner set the key's clock: 30 minutes and a 5-minute
  countdown under “Are you there?”, a “do not ask for” time in half-hour steps, shown
  in a panel that grows from the control bar (decision 42).
- **2026-12-11** (Claude) The owner: “do not ask” goes up to 6 hours (decision 42);
  the closing button is in the map (noted at decision 3).
- **2026-12-11** (Claude) The owner: on coming back, what was left in the browser is
  saved as a new option or discarded (decision 43).
- **2026-12-11** (Claude) The owner settled the rest in further answers: “do not ask”
  up to 6 hours, the closing button in the map, and coming back as “save as a new
  option or discard” (decision 43). The before and after of a structural option was
  built in the lab to be looked at; it stays a candidate until the owner has seen it.
- **2026-12-11** (Claude) Shown the lab's comparison of arrangements in screenshots,
  the owner: “이대로 좋아”. The numbers-and-letters comparison is now part of
  decision 34.

- **2026-12-11** (Codex) Owner authorised the rebuild with a recoverable starting
  point and chose AI-Wise Workspace. Browser recovery is the first isolated slice;
  it does not reintroduce personal shared drafts. See `workspace-rebuild.md`.
- **2026-12-11** (Claude) After Codex's first step of the rebuild
  ([workspace-rebuild.md](workspace-rebuild.md)) the owner: the place where Beta is
  previewed is named Preview (“그건 프리뷰로 해줘”), the whole stays AI-Wise Workspace;
  archived recovery copies can be deleted; the new editor stays open without sign-in
  for now, and accounts are to be sorted out next. Noted for that: today a `member`
  may only preview and comment, and editing is the administrator's, enforced in the
  database (`supabase/TEAM_ACCESS_SETUP.md`); decisions 10 and 25 have every team
  member editing.
- **2026-12-11** (Claude) Sorting out accounts, the owner: today's members become
  the team members who edit; reviewers are a separate kind (decision 44).

- 2026-12-12 (Codex): owner authorised backup and wording-options/star storage preparation, with SQL applied by the owner. Latest development incorporated; verified Git bundle created. Additive SQL and editor connection prepared; database backup confirmation and live two-account checks remain pending. See [setup](../supabase/WORDING_SETUP.md).

- 2026-12-12 (Codex) Prepared decisions 28, 29, 33, 38, 42 and 43 for shared wording. See [keys setup](../supabase/WORDING_SETUP.md). Live installation and two-account test pending.

- 2026-12-12 (Codex) Prepared C1–C3 wording review, candidate recheck, archive and
  administrator restore. Existing Publish approval remains the transaction boundary.
  [Setup](../supabase/WORDING_SETUP.md). Structural options are not shared yet.

- 2026-12-12 (Codex) Prepared chapter layout sharing with explicit load, a team
  star and immutable saves. [Setup](../supabase/ARRANGEMENTS_SETUP.md).
  Structural publication and combined live verification remain pending.


- 2026-12-12 (Claude) Reviewed the server work. The star no longer blocks the key
  holder's save (decision 29); the three wording installers are one,
  [WORDING_SETUP](../supabase/WORDING_SETUP.md). Owner SQL pending. Open points in the
  [rebuild record](workspace-rebuild.md).
- 2026-12-12 (Claude) Decision 45: sentences are changed by double-click; the chapter
  fields are for what cannot be double-clicked. The overlap is not closed yet.
- 2026-12-13 (Claude) Decision 46: a reviewer has an account and only previews and
  comments. Not built.
- 2026-12-17 (Claude) AI Dock: the owner chose copy and paste with a guide for the AI
  (“네, 만들어 주세요”), because the team uses personal ChatGPT plans. Built and, at
  the owner’s word (“네, 배포해 주세요”), put on `development`; see the [rebuild record](workspace-rebuild.md#2026-12-17--ai-dock-first-version-claude).
- 2026-12-27 (Claude) AI Dock: the owner described the next version, in which a member's
  own AI saves to the Workspace from its own conversation. See [AI Dock](ai-dock.md).
