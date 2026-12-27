# Bachelor – course structure

Working record for moving AI-Wise from a flat course list (`aws1`, `ped`, `other`) to
courses identified by **bachelor and course**, each with its own student URL.

This file is the handoff point between people and agents (Claude, Codex). Read
[Status](#status) first, update it when a step changes state, and add a line to the
[Log](#log) at the end of every working session.

## Decisions

Agreed with the project owner (Seyoon) between 2 and 4 October 2026.

1. **One repository, one Publish.** The existing all-courses student site stays. Each
   course also gets its own folder and URL in the same `AI-Wise` repository. A single
   Publish updates every URL in one commit, so Common content can never differ between
   courses. Separate repositories per course were rejected for that reason.
2. **Identity is (bachelor, course).** Every course belongs to one bachelor. The study
   year is part of the course name, not a level of its own. The same course name under
   two bachelors is two separate entries; nothing is shared between them automatically.
3. **Three content layers, one direction of inheritance.**

   | Layer | Applies to | Holds |
   |---|---|---|
   | Common | every course | C1 and shared copy |
   | Bachelor default | every course of that bachelor | orientation examples (C2, C3) |
   | Course | that course only | optional overrides of the examples; activity pages; preset prompts |

   A course without its own examples shows the bachelor default. Activity pages are
   always owned by the course and are never inherited.
4. **Restructure now.** `aws1` and `ped` are not kept as course IDs. Their examples
   become the bachelor defaults of Psychology and Pedagogical Sciences. Only a handful
   of approvals exist today, so this is the cheapest moment.
5. **"Other courses" is removed.** It has no place in a bachelor – course list.
6. **Separation, not access control.** A course URL pins its course and carries only
   that course's content, so students do not wander into another course. Someone who
   knows another URL can still open it; there is no login.
7. **Share links.** Updated by the owner on 7 October: show the current fixed student
   links directly below Published on the first Workspace map, with a Copy button per
   course. List/mobile view provides the same links. Course names open the student
   home in a new tab; the bachelor appears below each name. A separate page and
   publication-status tracking for future courses are deferred.
8. **Claude implements; Codex continues from this record.** Do not work on the same
   step from two agents at once.

### Courses at the start

| Bachelor | Course | Examples | Activities | URL path |
|---|---|---|---|---|
| Psychology | B1 – Academic Writing Skills I | Psychology default | yes (today's AWS I pages) | `psychology/aws1/` |
| Psychology | B1 – Psychodiagnostics | Psychology default | none yet | `psychology/psychodiagnostics/` |
| Pedagogical Sciences | B1 – 1.1 Inleiding in opvoeding en onderwijs | Pedagogical Sciences default | none yet | `pedagogical-sciences/inleiding/` |

URL paths are final once a link has been given to students.

9. **Earlier versions stay as saved.** V1–V5, prepared releases and finished commit
   jobs keep the ids they were frozen with (`aws1`, `ped`, `other`). When a newer cycle
   is compared with them, those ids are read as today's, so the rename is not a change.

## How it is built

- **Registry: `common/courses/registry.json`.** The single list of bachelors and
  courses. Module pages, the workspace and the release builder all read this file.
  A course is addressed as `<bachelor>.<course>` (`psychology.aws1`); its URL path is
  `<bachelor>/<course>/`. `aliases` map the earlier ids to today's: on a course, for
  links and remembered choices (`?course=aws1`); on a bachelor, for the scope ids
  inside saved versions.
- **Content scope.** Approved content is stored per scope: `common` or a bachelor id.
  The `course` column of the content tables holds the scope. Every course of a
  bachelor is rendered from that bachelor's rows and its content file.
- **Database: `workspace_content_scopes`.** Lists the valid scopes. The database knows
  bachelors, not courses, so adding a course to an existing bachelor is a registry edit
  with no SQL. The bachelors in this table and in the registry must match;
  `supabase/tests/content_scopes.cjs` and `checks/live-check.ts` both compare them.
- **Workspace.** `workspace/course-registry.js` exposes the registry as
  `window.AIWiseCourseRegistry` (`courses()`, `bachelors()`, `scope()`, `scopeName()`,
  `previewCourse()`). Content Studio is opened per bachelor (`#studio/psychology`).

## Open questions

- **Course overrides (layer 3) are not built.** The registry and the database can
  describe them later (a third scope kind), but today every course shows its
  bachelor's examples unchanged. No course needs an override yet. Proposed when one
  does: per slot, merged over the bachelor default.
- **Some browser tests are stale.** Of the eleven `workspace/tests/*.browser.cjs`
  files, `shared-studio`, `studio-courses` and `studio-slots` (last changed
  2026-09-28) still use `aws1`/`ped` routes and have not been updated or run since
  the course ids changed. The two editor files were run on 2026-11-30 with
  playwright-core and installed Chrome; the other six were not run that day. None is
  part of `checks/run-tests.sh`.
- **Module pages are cached for up to ten minutes.** Their `course-loader.js` URL
  was not version-bumped, because that changes the page hash recorded in
  `pipelines/orientation-schema.json`. A stale copy falls back to default examples
  until the cache expires.

## Where the course list is fixed today

Checked against `development` at `e0a9c49`. These are the places that must read the
registry instead of a literal list.

**Database**

- `workspace_content_sources.course` check constraint and the paired chapter check
  (`20260930062634_orientation_content_languages.sql`). `workspace_submissions` and
  `workspace_beta_content` reference this table by `(course, chapter, locale)`.
- `workspace_beta_memos.page` check: the allowed `?course=` values are in a regular
  expression in the same migration.
- Review inbox: `20261001164531_review_inbox.sql`, line 26.
- Tables that store a course value without a constraint: `workspace_github_jobs`,
  `workspace_beta_checks`, `aiwise_private.beta_draft_checks`, and the `content` JSON of
  `workspace_beta_versions` and `workspace_releases`.

**Workspace**

- `beta-review.js` (three lists), `control-tower.js`, `tutorials.js`
- Display names: `beta-checklist.js`, `beta-item-details.js`, `beta-update-list.js`,
  `shared-studio.js`, plus literal names in `workspace.js`, `courses.js`,
  `content-studio.js`, `overview.js`
- `courses.js` reads `common/courses/index.json` and keeps added courses in
  `localStorage` only. It is not a shared registry.

**Module pages and loaders**

- `pipelines/course-loader.js`: file path per course in `fetchCourse`, the `extends`
  merge, and the course chooser. `data-force-course` on `<html>` already pins a course.
- `pipelines/beta-content.js` and `pipelines/published-content.js`: allowed course list.
- `common/courses/index.json`, `common/courses/other.json`,
  `course-specific/aws1/course-specific-content_aws1.json`, `course-specific/ped/ped.json`

**Edge Functions**

- `supabase/functions/aiwise-release/index.ts`: required content keys, the three course
  files, and a fixed set of eleven flat destination files. The matching allowlist is in
  `workspace_store_release_candidate` (`20261001083839_publish_based_versions.sql`).
- `supabase/functions/github-publish/index.ts`: allowed course list and the
  `content/approved/<locale>/<course>/<chapter>.json` path.

## Plan

Steps 1–3 ship together. In between, the workspace and the database would disagree
about which courses exist.

| # | Step | Owner action in Supabase |
|---|---|---|
| 1 | **Registry.** `common/courses/registry.json` with the three courses above. | none |
| 2 | **Content scopes.** `aws1` → `psychology`, `ped` → `pedagogical-sciences`; retire `other`; replace the fixed checks with a scopes table. | run SQL |
| 3 | **Workspace, loaders, functions.** Studio, Control Tower, Beta, the module loader and both Edge Functions read the registry. | redeploy `GitHub-Publish` and `aiwise-release` |
| 4 | **Per-course publishing.** The release contains the all-courses site plus one folder per course with a pinned course and only that course's content. Widen the release file allowlist. | run SQL, redeploy `aiwise-release` |
| 5 | **Share links page.** | none |
| 6 | **Activities.** Move the AWS I activity pages into `psychology/aws1/`. | none |
| 7 | **Course overrides**, when a course first needs its own examples. | run SQL |

Every step that changes SQL or an Edge Function needs a setup note in `supabase/` in
the style of the existing `*_SETUP.md` files, because only the owner can apply it.

## Status

| # | Step | State | Notes |
|---|---|---|---|
| General | AI Orientation | Independent lobby, PED chapter content in English and Dutch | [General setup](../supabase/GENERAL_ORIENTATION_SETUP.md) |
| 1 | Registry | on `development` | |
| 2 | Content scopes | live | SQL applied by the owner on 2026-10-04 |
| 3 | Workspace, loaders, functions | live; in regular use | approvals have been committed by the publisher bot under the new scope ids since 2026-10-05 |
| 4 | Per-course publishing | fixed share links implemented; folder bundles pending | `?course=<bachelor.course>&fixed=1`; no SQL/function changes for this stage |
| 5 | Share links | English/Dutch pairs; module badge shows bachelor name | Ten fixed lobby links with Copy, below Published in map and list views; [record](fixed-course-links.md) |
| 6 | Activities | not started | |
| 7 | Course overrides | not started | not needed yet |
| 8 | Published ID compatibility | live; browser verified | [Hotfix and full-transition plan](published-course-compat.md) |
| 9 | Studio block editing | live; cross-chapter box fix verified | [Compatibility and rollout](studio-block-editing.md); original IDs unchanged |
| 10 | Psychology SAT empty template | live; verified 2026-11-30 | Both Psychology C2 source rows hold the S.A.T slots, and the approved English and Dutch copies of 2026-11-09 contain an authored example; [setup](../supabase/PSYCHOLOGY_SAT_SETUP.md) |
| 11 | Studio draft recovery | C2 duplicate-placement recovery fix; all 62 test files passed | [Visual comparison, location diagnostics and backups](studio-draft-recovery.md); no SQL or function changes |
| 12 | Control Tower item approval | live; signed-in previews verified | [Comparison rules and rollout](control-tower-item-approval.md) |
| 14 | S.A.T per-cycle editing | live; activation verified | Empty cycles hidden; per-box Add/Delete; [record](sat-phase-editing.md) |
| 15 | C2 reading link | live; browser verified | Passeport citation links to the verified preprint; [record](studio-block-editing.md#2026-10-07-passeport-reading-link) |
| 16 | Shared course registration | SQL and Edge deployed, Bachelor entry added | Shared, independent and copied examples in [Add course](../supabase/WORKSPACE_COURSES_SETUP.md) |
| 17 | Common language structure | live; superseded by step 18 on 2026-11-05 | Dutch reader review notice removed; approved English layout, preserved Dutch drafts and translations; [record](common-language-structure-sync.md) |
| 18 | Bidirectional language layout and DPAS editing | Live; 61 test files and ten live checks passed | Shared structure, separate translations; [record](bidirectional-layout.md) |
| 19 | Shared heading shortcuts | live; Common and DPAS browser verified | [Entry points and coverage audit](shared-heading-shortcuts.md) |
| 20 | Content fit and six DPAS examples | Beta deployed; six DPAS slots confirmed; draft recovery fix validated; 61 test files passed | [Record](content-fit-and-examples.md) |
| 21 | Fourth C2 example section | 61 test files passed; browser layout verified | Restored-draft carousel navigation corrected; independent title/body; shared heading typography; existing text retained; [record](studio-block-editing.md#2026-11-06-fourth-c2-example-section) |

| 22 | Editor refactor restore point | Baseline archived and independently restored; no runtime changes | Tag `backup/editor-pre-refactor-2026-11-12`; 62 baseline test files passed; isolated `refactor/editor-core-2026-11-12` branch |
| 23 | Editor operation consolidation | Live on Beta at `46e1c83` (2026-11-30); independently verified | Shared text lifecycle/targets, collection remapping and capability predicates; 63 test files; 20 real-browser combinations match baseline stored drafts and submission gates |
| 24 | Editor target definitions and coverage | Gaps corrected in step 25; independently verified 2026-11-30 | [Definitions and current behavior mapping](editor-target-model.md); [independent verification guide and Claude prompt](editor-audit-handoff.md); source catalog and 19 approved snapshots covered; legacy differences explicitly retained |
| 25 | Independent editor review corrections | Live on Beta at `46e1c83` (2026-11-30); independently verified | Crash fixes; shared field/capability definitions; 64 test files, 20 baseline-equivalent saved records, 2,634 real controls, all five box templates; [results](editor-target-model.md#최종-검증-결과) |
| 26 | Cached-page recovery for the editor scripts | Live on Beta at `46e1c83` (2026-11-30); 65 test files passed | A page cached before `editor-targets.js` existed loads the matching scripts instead of failing on Edit item; `workspace/tests/editor-module-recovery.test.cjs` |
| 27 | Setup status screen | Live on Beta at `9329b0e` (2026-11-30); 66 test files passed; not yet run by a signed-in administrator on the live project | Administrator-only, read-only list of what the Workspace needs from Supabase and GitHub, with a cause, a next step and a code per item; `#setup`, linked under Team management; `workspace/setup-status.js` |
| 28 | Checks after each push | Live on `development` since `f55a31d` (2026-12-01); first run `46572952310` passed | `.github/workflows/checks.yml` runs `checks/run-tests.sh` and `checks/live-check.ts` on every push to `development`; reports after the deployment, cannot stop it |
| 29 | Component inventory of the Common pages | Recorded 2026-12-03; read-only; grouping not reviewed by the owner or re-checked by a second agent | 122 content blocks in 22 proposed families, 121 interface blocks; half of the content blocks are fragments of ten larger groups; [record](component-inventory.md); `checks/component-inventory.cjs` |
| 30 | Workspace remodel direction | Recorded 2026-12-04; agreed with the owner in conversation; nothing built except step 31 | Editing on the module page, Control Tower as a map, personal drafts and side-by-side proposals, presence, external review links; group on screen before touching the source pages; [record](workspace-remodel-direction.md) |
| 44 | Workspace rebuild | New workspace tutorial checks live title and body updates in WebKit and Chromium. Editor docks at screen center in line with Tools and save status with a single horizontal row or a side column with item bookmarks. Daily AI updates and full team filtering on Home. My page paused. [Editor release checks](workspace-rebuild.md#editor-release-checks) cover editing, recovery and simultaneous team saves. [Drag and resize boxes](workspace-rebuild.md#drag-and-resize-boxes) deferred for the next update. Popup text types are editable locally and limited to what a card already has. Tools is one open list. General opens with a direct start. English and Dutch show a credit below Start and a collapsible team note with a stable footer. Contact names show a copy hint on hover and keyboard focus. Corner deletion supports boxes and sections. Show edits compares wording and whole-page layouts in place. Chapter and language recovery choices open on conflict. Browser recovery, wording, keys and closing installed. Reviewed 2026-12-12: star and installer defects fixed, SQL applied by the owner 2026-12-12, Setup status clear. Dashboard omits Preview and Published site shortcuts. Sidebar and sign-in redesigned; Workspace editor is the main entry for chapters and bachelor examples. Chapter drafts, structured examples, and shared labels open inside the Editor. System map is hidden in Tools. Team chapter options installed for members. Course Profiler hidden from home and navigation. Tools contains Recovery. Labels and structured examples open on the page. Page variations sits beside Show edits and text variations follow the selection. The editor review worker and SQL were verified on 2026-12-16. Studio links now open Editor. Review history replaces the tower map. Final review verified. Browser drafts share one format and Review history is read-only. Direct approval awaits owner SQL. Workspace home shows the feed of saved wording | [Rebuild and rollback record](workspace-rebuild.md) Home page (lobby) editable in the Editor; awaits Edge Function deployment and owner SQL. |
| 45 | AI Dock: a member's own AI saves to the Workspace | Concept and division of work recorded 2026-12-27; nothing built; proposed points await the owner | Codex or Claude Code adds a variation through the editor's save function; [record](ai-dock.md) |
| 31 | Workspace prototype (`lab/`) | Stage 1 done (reviewed by Codex, findings closed, the owner moved on 2026-12-10). Stage 2 built and reviewed 2026-12-10, R12–R14 browser regressions rechecked by Codex; aligned controls, direct deletion, themed confirmation, hover-highlight × and styled EN/NL course choices with borderless hover implemented 2026-12-10; owner requested Beta deployment for review; the contents bar above the page taken out at the owner's word: adding, moving, hiding and deleting, another kind, different for one bachelor, emphasis and links, all candidates. 69 test files and three browser checks pass Stage 3 (working together, simulated with sample colleagues) built 2026-12-11 to the model of drafts and proposals, which the owner replaced the same day (direction record, decisions 25 to 30); to be rebuilt | Built in four stages with a review after each: [build record](lab-build-plan.md). Stage 1: the module page opens for reading and an Edit mode switch turns editing on in place; a contents bar lists C1 to C3 with all sections, a side area holds bookmarks and tools, a map shows where you are; every part of the three pages can be chosen, reworded and styled in the centred window; a part that differs by bachelor asks which bachelor first. Nothing is saved. Earlier (2026-12-04 to 12-06): two pilot groups, kinds of information, ready-made styles, the movable window. [lab/README.md](../lab/README.md) |
| 32 | Editing on the page, first slice | Built 2026-12-08 behind a switch; checked in headless Chrome; not yet tried by the owner on the deployed Workspace | In Common Studio, C2, English, a switch lets a part of the functional comparison be chosen on the preview and reworded in a floating window. It saves through the existing draft, so review and publishing are unchanged. No SQL. `workspace/page-editing.js`; [record](workspace-remodel-direction.md#the-pilot) |

## How to verify

- `sh checks/run-tests.sh` runs the tests under Deno (52 files).
  Run it before every push.
- `deno run --allow-read=. --allow-net=cvcvdiohckwgpgoxibia.supabase.co,api.github.com,aiwise-eur.github.io,raw.githubusercontent.com checks/live-check.ts`
  checks the live setup without credentials or writes. Run it after the owner applies
  SQL or redeploys a function.
- Tests in `workspace/tests/` and `supabase/tests/` were written with the features and
  run under Node as well. Extend them for new behaviour; do not rewrite them for Deno.
- Neither covers what only the live project shows: deployed function names, real rows,
  Supabase safeguards. After each owner action, confirm in the workspace as well.

## Log

- **2026-12-25** (Claude) In AI-Wise Preview, Review changes opens a wide sheet where changes are grouped by page with before and after side by side. One button marks a page as reviewed, and Publish to students appears there when all are done. On branch `review-chunks`, not pushed.

- 2026-12-24 (Codex) Aligned General C2 and C3 source examples with the approved PED copies in both languages. C1 stays shared. The General lobby and course identity stay independent.

- **2026-12-22** (Codex) Open New workspace tutorial from Home or the editor Tools menu. Existing links still work.

- **2026-12-22** (Codex) Practice Mode updates the sample card as you type in WebKit. Closing the window keeps both title and body changes in the sample.

- **2026-12-22** (Codex) Click “Try it on the sample” or an example in any Practice Mode step. The first step selects the title so you can start typing.

- **2026-12-21** (Codex) Open Practice Mode from Home or the editor Tools menu. Try editing a sample lesson, saving a version and reviewing it without affecting your project.

- **2026-12-21** (Codex) The docked editor buttons now line up with Tools and the save status. The drag handle sits above the buttons.

- **2026-12-21** (Codex) The editor controls settle at screen center along the top or bottom edge. Docking and turning now move more slowly.

- **2026-12-17** (Codex) Prepared [direct approval](workspace-rebuild.md#direct-approval) and restricted obsolete submission calls. Owner SQL pending.

- **2026-12-17** (Codex) Retired the standalone draft and decision screens.
  [Editor and review history](workspace-rebuild.md#editor-and-review-history)
  describes backup, compatibility and the remaining database dependencies.

- **2026-11-15** (Codex) Updated the portable verification guide and Claude prompt
  to pin the corrected runtime at `6d8a1ec`, including negative fixtures and stateful
  browser checks. Earlier review pins remain in Git history for reproduction.

- **2026-11-15** (Codex) Applied independent review corrections in order: fixed
  formatted Common field reopening and optional notes on new examples; added explicit
  allowed shapes, negative fixtures and capability/empty-state contracts; compared
  2,634 real controls against the separate definitions; then connected the validated
  definitions to field controls, formatting, list bounds and editor entry gates.
  Also fixed orphan formatting when intentionally omitting an emptied optional note.
  Full suite: 64 test files passed. Twenty saved draft records and all submission
  gates match the pre-refactor baseline (savedAt excluded); stateful regressions and
  all five box templates pass. Approved content, translations, storage/recovery,
  layout synchronization and backend files unchanged. Isolated browser profiles and
  mock services only; no Neus browser access, production writes or deployment.


- **2026-11-15** (Codex) Added the independent verification handoff and Claude prompt,
  pinned to `4dbc2c1`: isolated checkout, prerequisites, full/target/browser commands,
  expected results, comparison limits and reporting format. Verified the documented
  Deno audit CLI produces the expected JSON. Documentation only; no runtime changes.

- **2026-11-15** (Codex) Built a read-only target inventory and classification model
  before the next runtime refactor. Audited 243 Common blocks / 879 source fields,
  18 course slots across three bachelor sources, and 19 approved snapshots. No
  unmatched stored targets. Added five checks against existing behavior, including
  actual formatting-tool eligibility on all Common fields and variable/fixed list
  validation. Documented XML tag structural synchronization, virtual fourth-section
  ownership, map formatting limitations, legacy actor compatibility and translation
  history policy instead of silently normalizing them. All 64 test files passed.
  Neither runtime scripts nor
  existing content, browser storage or backend data were changed in this step.

- **2026-11-12** (Codex) Consolidated editor operations on
  `refactor/editor-core-2026-11-12`, starting from `c444116` (still latest
  `origin/development` when fetched). `change()` now owns history/write/notification;
  `editText()` uses plain-slot or rich-text target adapters for normal fields,
  added boxes, the fourth example section and the legacy translation panel.
  Formatting and structural changes reuse the lifecycle. `remapCollection()`
  shares formatting/language-map remapping for examples and SAT, retaining existing
  box IDs/families and duplication rules. Repeated capability predicates are
  consolidated without changing their policies. UI constructors and collection
  defaults remain specialized; this is the first consolidation, not a replacement
  of the entire editor. Existing exported helper names remain available.
  No data-schema, storage-key, approved-content, backend, save/recovery, submission,
  or publication changes. Existing notification differences and the legacy Dutch
  translation panel's no-history input behavior are intentionally retained.
  Validation: all **63 test files passed**, including 9 new operation regressions;
  real Chrome edit/save/reload across **20 scope/chapter/language combinations**,
  course C2 next/previous navigation, and **14 mocked submissions** passed with
  production network access blocked. Repeated the same browser workflow against
  both baseline editor scripts: all 20 saved records match exactly after excluding
  `savedAt`, and submission eligibility matches (the same 6 source/review gates
  remain). The baseline already selects SAT instead of the first example when
  restoring a C2 draft at numeric item index 0; the comparison explicitly opens
  `c2.examples` and leaves that unrelated behavior unchanged. Browser tests use
  isolated profiles, local copies of approved fixtures and no production writes.
  Original browser work, online requests, Beta and student releases are untouched.

- **2026-11-04** (Codex) Added English/Nederlands share links for each of the four
  courses. Both start at the lobby as requested; descriptive text follows the
  selected language and course. Current Published lobby receives the same helper
  without changing the frozen V11 content. See `fixed-course-links.md`.

- **2026-11-04** (Codex) Prepared Common language structure synchronization on a separate branch. Added boxes follow approved English, Dutch edits and deleted translations are preserved, and frozen review/published copies use their own English source. No new SQL/functions or production deployment. See [record](common-language-structure-sync.md).

- **2026-11-04** (Codex) Diagnosed Dutch approval blocking as capability drift:
  the SAT installer erased `approval_merge` while the approval RPCs remained live.
  The frontend now uses the guarded read-only preparation RPC as the authoritative
  readiness check, validates the response, and never falls back to legacy approval.
  Three pending real Dutch Common snapshots have matching English source releases
  and zero merge conflicts in read-only JavaScript/SQL comparison. No real request
  was approved. `workspace-courses` remains undeployed (six recent 404s); its error
  guidance now names the missing/unreachable service. DPAS and a full migration
  readiness repair are prepared separately; registry activation must wait for the
  matching server setup. See [incident analysis](workspace-readiness-incident-2026-11-04.md).

- **2026-11-02** (Codex) Replaced browser-only Add course with administrator-checked
  shared registry registration, using the new `workspace-courses` function. The
  canonical registry remains the only course list; no parallel database registry or
  SQL migration. Courses and Content Studio load the current shared list; Studio
  shows course links under their existing bachelor. ID and bachelor are immutable;
  names remain editable. Local entries are preserved and can be registered from
  their original browser. Stale writes, lost responses and account changes fail
  safely. Course registration does not create course overrides or publish to
  students. DPAS's actual bachelor is not assumed or registered. Owner deployment
  is still required; see `supabase/WORKSPACE_COURSES_SETUP.md`.
  All 49 test files passed, including 11 focused server/bridge cases. The real
  Workspace browser fixture passed with two isolated administrator sessions,
  covering validation, conflicts, local preservation, Studio discovery, name
  editing and absent deployment. No live test courses were created.

- **2026-11-02** (Codex) Extended draft recovery with known cache-version handling,
  changed-location diagnostics, popup choices and replacement text, exact preview,
  original backups and final editor/Control Tower options. No live drafts, pending
  requests, SQL, functions or student content were modified. See
  `studio-draft-recovery.md` for compatibility boundaries and verification.
  PR #30 merged at `a843f88`; Pages run `41443414176` succeeded. All four live
  Workspace runtime files match the tested source byte-for-byte.

- 2026-10-06 — Added fixed-course share links for the three registered courses.
  `fixed=1` pins the explicit course without writing browser preferences; the
  existing course pill becomes a read-only name and no chooser is created.
  Fixed context follows chapters, home, system-map iframe, late-added links and
  programmatic questionnaire navigation. Non-AWS fixed courses hide AWS activities;
  ordinary unfixed links retain the chooser. All 45 test files passed; local browser
  checks covered Psychodiagnostics C1 → C2 → C3 → home → reload and AWS activity
  navigation. This is URL-scoped navigation, not per-course content bundles or an
  access-control boundary. Student V9 content and existing drafts/submissions stay
  unchanged; no owner Dashboard step is required. See `fixed-course-links.md`.

- 2026-10-06 — Diagnosed Neus preview/load failure using actual approved data. A
  Psychology C2 box was being rendered on C1/C3. Restricted course box rendering
  to chapters present in the document; all 44 test files and browser draft recovery
  passed. Existing drafts, submissions and V9 content retained. See the incident
  entry in `studio-block-editing.md`; Control Tower cancelled-run status is separate.

- 2026-10-05 — Owner activated item approval. All seven live checks passed. Three
  real signed-in pending requests reached comparison and final preview successfully;
  each was cancelled without recording a decision. See `control-tower-item-approval.md`.

- 2026-10-05 — Added Control Tower three-way approval with field/box comparisons,
  explicit conflict choices or custom text, exact final preview, immutable submitted
  snapshots and separate approval audit. No-op approvals keep the current Beta release
  and create no publishing job. SQL activation belongs to the owner; no Edge Function
  change. Three actual stuck requests were checked read-only and remain pending.
  See `control-tower-item-approval.md` for the ID-less list limitation and tests.


- 2026-10-05 — Added real three-way comparison of saved browser drafts and current
  Beta in Common and Content Studio. Visual explanation, explicit overlap choices,
  original backups, baseline recheck and ordinary submission flow; existing pending
  requests are untouched. See `studio-draft-recovery.md` for recovery rules and tests.

- 2026-10-05 — Owner activated Studio block editing. Live functions matched supplied
  source; the seven live checks passed. Real authenticated Common Studio requests
  successfully reached Control Tower as Team/Awaiting approval (C1 responsibility,
  C2 choice notice plus earlier intersubjective box, C3 closing dialogue box).
  Existing requests were retained. Same-chapter requests retain the stale-approval
  guard; the C2 combined request explicitly identifies the earlier request it includes.
- 2026-10-05 — Added empty Psychology S.A.T source fields using PED's exact three
  phase/twelve-step structure and existing renderer. No example prose copied. Added
  guarded, repeatable owner SQL, old-browser-draft compatibility and tests. Only the
  owner SQL and real blank-template submission remain pending; no Edge Function
  change is required. See `supabase/PSYCHOLOGY_SAT_SETUP.md`.

- **2026-10-05** (Codex) Added isolated Beta/Published preferences and exact legacy
  course aliases. Full tests pass, including generated Published loader scenarios.
  See [Published compatibility record](published-course-compat.md) for the current
  V5 hotfix and the later ID-transition plan. No SQL or Edge Function change.

- **2026-10-04** (Claude) Recorded the decisions and the plan. No code changed.
- **2026-10-04** (Claude) Built steps 1–3 on `claude/course-structure`. The owner chose
  to keep V1–V5 as saved (decision 9) and to drop "Other courses". All tests pass under
  Deno. Seen working in a real browser against the unchanged live database: module
  pages for all three courses and for the earlier ids, the course chooser, Course
  Profiler, and Content Studio for both bachelors and for Common (opened without
  signing in, by calling its render function). Not seen: anything behind sign-in
  (Control Tower, Beta review, submissions, approvals) and everything after the SQL
  change, which only the owner can apply. Verify those on the Beta site right after
  rollout.
- **2026-10-04** (Claude) Merged `claude/course-structure` into `development` at the owner's request. Owner steps pending: the SQL script, then redeploy `GitHub-Publish` and `aiwise-release`.
- **2026-10-04** (Claude) The owner ran the SQL script and redeployed both functions. `checks/live-check.ts` passes all seven checks: scopes match the registry and the approved PED chapter is served under `pedagogical-sciences`. Seen on the Beta site: `?course=ped` opens Pedagogical Sciences – Inleiding with the approved examples. Still to confirm by use: signed-in workspace screens, the next approval's automatic commit (new `GitHub-Publish` code) and the next release preparation (new `aiwise-release` code).
- **2026-10-05** (Claude) Sidebar: the Courses section lists bachelors; choosing one opens its courses in the second column, beside the row (inline on narrow screens). Seen in a browser at desktop and phone width.
- **2026-10-05** (Claude) Sidebar: every expandable row (Course Profiler Manager, Content Studio, Beta, each bachelor) now opens a floating list sized to its items beside that row, replacing the full-height second column.

- **2026-10-05** (Codex) Published hotfix `32aad6d` and Beta compatibility source
  `6e159dd` deployed successfully. Verified new/legacy IDs, unavailable-course chooser,
  and Beta → Published return without preference collision. Content V5 and pending
  approvals were not changed. Full ID transition remains a separate planned task.

- **2026-10-05** (Codex) Integrated English box/card additions and text formatting into
  Studio using an optional extension. No source label rewrite or pending-row migration.
  See [Studio editing record](studio-block-editing.md) for tests and owner activation.

- **2026-10-07** (Codex) Added Share link under Published on the Workspace home map
  and list views. Uses registry course names and fixed student lobby URLs, with
  per-course Copy feedback and a manual-copy fallback. No content, drafts, pending
  requests, database or publishing workflow changes. See `fixed-course-links.md`.

- **2026-10-07** (Codex) S.A.T cycles now hide when all four step bodies are empty.
  English Content Studio has collapsible per-cycle editors and Add/Delete with Undo.
  Variable cycle counts preserve old snapshots and format paths. Validation-only SQL
  and one `aiwise-release` Dashboard deployment enable structural authoring; no data
  migration or change to Control Tower item identity. See `sat-phase-editing.md`.

- **2026-10-07** (Codex) Owner activated S.A.T Add/Delete. Capability, deployed
  function, phase-count validation, all seven live checks and enabled signed-in
  editor controls verified. See `sat-phase-editing.md`; existing browser draft
  review remains a separate step and no saved draft was changed.

- **2026-10-07** (Codex) Added a verified Passeport (2026) DOI link in the shared
  Studio rich-text renderer for the C2 choice notice. Preserves authored text and
  formatting, drafts, pending requests and Published snapshot; no SQL/function
  deployment. Future releases retain the link. See `studio-block-editing.md`.

- **2026-10-07** (Codex) Passeport link deployment verified: Beta `c016928`,
  Published `5f82117`; both Pages runs succeeded and the live student link opened
  the correct Zenodo preprint in a new tab. All 47 test files passed.

- **2026-11-05** (Codex) Prepared bidirectional structure approvals with separate language wording and DPAS C2/C3 editing fixes. See [bidirectional-layout.md](bidirectional-layout.md); backend activation follows the owner setup procedure.

- **2026-11-05** (Codex) Owner authorized backend deployment for this change. GitHub-Publish v10 and bidirectional_layout are live; existing content/request/version fingerprints unchanged. All 61 test files and ten live checks passed; Beta 8e51a58 verified, student V11 unchanged.

- **2026-11-05** (Codex) Added direct C2 shared-heading editing in Common and bachelor Studio, keeping the selected language and existing draft guards. Added a visible shared-label entry and audited remaining indirect fields. All 61 test files and isolated browser checks passed. See [shared-heading-shortcuts.md](shared-heading-shortcuts.md); no backend change.

- **2026-11-05** (Codex) Removed reading-card height limits, made tables wrap at mobile widths, sized SAT nodes to translated labels, and pinned Studio Beta links to their preview course. Approved five blank DPAS Part C additions through the normal two-language review flow; existing Dutch SAT content is retained. Example-specific added boxes remain on hold. See [record](content-fit-and-examples.md).

- **2026-11-06** (Codex) Added the fourth C2 example section, “What the model doesn’t know”, using the existing approved box format. Existing matching boxes render as the fourth layer; every example has its own title and text editor. No saved content is rewritten on opening; no SQL or Edge Function installation is required.

- **2026-11-06** (Codex) Matched the fourth C2 section heading to the existing uppercase label style, including font, size, weight and spacing. Saved title wording is unchanged.

- Removed the pending-translation notice from Dutch chapter reading pages.

- C2 Content Studio preview arrows and dots now select the owning example even when a restored draft lists S.A.T first. The toolbar, active card and editing target use the same item.

- **2026-11-09** (Codex) Added verified IndexedDB backup archiving, quota-error retries and portable exports of unsaved work/recovery choices. Standalone archive page lets an already-open editor keep its in-memory work during rollout. Existing drafts and online state are not migrated. See `studio-draft-recovery.md`.

- 2026-11-09 — C2 recovery now reconciles independently added same-family/example boxes under the approved identity, preserving authored Dutch text. See studio-draft-recovery.md.

- 2026-11-09 — Module bottom-left badges now display registry bachelor names (Psychology, Pedagogical Sciences, DPAS). Course identities, fixed links, content lookup and individual course chooser entries remain unchanged. Existing loader checks cover all four fixed course links and the unpinned badge.

- **2026-11-12** (Codex) Preserved deployed baseline `c444116a8913474d79c873f37fe688b6fbf92c8c` before editor unification. Tagged source, created full-history bundle and source ZIP, verified independent restoration and all 62 tests. Future work is isolated; code rollback must preserve subsequent approved content and online/browser work. See the restore-point section of `studio-draft-recovery.md`.

- **2026-11-30** (Claude) Independent verification of the editor refactor at `6d8a1ec`,
  in a separate checkout, following `editor-audit-handoff.md`. Deno 2.9.7, Node 26.13.1,
  playwright-core 1.65.1 with installed Chrome 154. Full suite: 64 test files passed.
  Target definitions: 9 checks passed; every summary figure matches the guide (243
  Common blocks / 879 fields, 3,818 field occurrences, 44 boxes, 0 unexplained, no
  issues). Browser: 20 combinations and 14 mocked submissions passed on the refactor
  and with the two pre-refactor editor scripts; the 20 saved records are identical
  (savedAt excluded). Stateful check passed, 2,634 controls and all five box templates.
  Separately from the repository's tests, the same seeded random edit sequences
  (typing, formatting, choices, card and S.A.T operations, undo, navigation; 11
  set-ups, two seeds, 120 steps) were run against both versions. Course content,
  S.A.T and the legacy Dutch translation panel saved the same drafts. In Common the
  pre-refactor code stops with `Cannot read properties of null (reading 'closest')`
  when a formatted field is reopened; the refactor does not, which confirms that fix.
  Some checkpoints differed between runs of the same code (timing in the random
  driver, most often DPAS C3 Dutch), so that set-up counts as no difference found
  rather than proven identical. No regression introduced by the refactor was found.
  Found during review: the new `content-studio.js` and `studio-editing.js` need
  `editor-targets.js`, which a page cached before this change does not load. On the
  verified commit that page cannot open Edit item until it is reloaded (reproduced).
  Also noted, no change made: `validateCourseValue` rejects the earlier actor value
  `student`; it is used by the audit only and must not be wired to saving as it is.
  Not covered: live database rows, real browser drafts, signed-in screens.

- **2026-11-30** (Claude) Added recovery for that cached page. `content-studio.js`
  loads the matching `editor-targets.js` and `studio-editing.js` before editing starts
  when either is missing or older; `studio-editing.js` requests `editor-targets.js`
  when loaded without it; `editor-targets.js` falls back to the parent lookup when a
  cached `common-content.js` has no `textHost`. Nothing runs when the page is current.
  Three mismatched-script pages were reproduced in a real browser: all open, edit and
  save with the change and fail without it. Full suite: 65 test files passed. The 20
  saved records still match the pre-refactor baseline; stateful check passed. No
  storage, content, SQL or Edge Function change. Not merged or deployed.

- **2026-11-30** (Claude) At the owner's request, fast-forwarded `development` to the
  refactor branch at `46e1c83` and pushed. Pages run `46351207037` succeeded. The live
  `index.html`, `content-studio.js`, `studio-editing.js`, `editor-targets.js` and
  `common-content.js` match the tested source byte for byte, and the live Workspace
  page loads all four editor scripts with no console errors. `checks/live-check.ts`:
  10 passed, 0 failed; student site unchanged at V26. No SQL or Edge Function change.
  Not seen: signed-in Studio editing on the live site. The owner should open one item,
  edit and save. Rollback, if needed, follows the restore-point section of
  `studio-draft-recovery.md` (revert the refactor commits; do not reset to the tag).

- **2026-11-30** (Claude) Brought the records in line with the live project, read-only,
  using the public browser key and `checks/live-check.ts` (10 passed). Capability
  report: `blocks`, `sat_phases`, `example_boxes`, `approval_merge` and
  `bidirectional_layout` all 1, so the capability drift of 2026-11-04 is repaired.
  `workspace-courses`, `GitHub-Publish` and `aiwise-release` all answer. Psychology C2
  has the S.A.T slots in both source rows and an authored example in both approved
  copies. Steps 3, 10, 16 and 17 and the Status tables of five other records were
  stale and are corrected; setup notes that still said "pending" now say what was
  applied. Still open and unchanged: folder bundles (4), activities (6), course
  overrides (7), and the recommendations in the 2026-11-04 incident record. The
  Supabase connector available to this session has no access to the project, so
  function versions, grants and signed-in behaviour were not inspected.

- **2026-11-30** (Claude) Added the administrator Setup status screen recommended in
  the 2026-11-04 incident record. Thirteen read-only items in five groups: connection
  and whether the open tab matches the deployed page; one item per capability flag,
  naming the feature it switches off and its setup note; bachelors against the
  registry and source text per area and language; Beta sync, student publishing and
  the latest Pages run; the Add course service. Each failure is sorted into not
  installed, refused, unreachable or unexpected, and anything that could not be read
  is shown as "Could not check" rather than as ready or broken. Copy report gives the
  same list as plain text with codes such as `capability.approval_merge.absent`.
  The screen calls no RPC that writes. `workspace.js` reaches it through optional
  calls so a page cached before this change still routes. Fourteen checks in
  `workspace/tests/setup-status.test.cjs` use a simulated backend, including the
  2026-11-04 capability drift. Seen in a real browser on the actual Workspace page at
  desktop and 390px width with a simulated administrator and backend, healthy and
  with seven problems; no page errors or horizontal overflow. Full suite: 66 test
  files passed. No SQL or Edge Function change. Not seen: the screen with a real
  administrator session, so table read access and the `workspace-courses` answer on
  the live project are unconfirmed until the owner opens it. The other half of that
  recommendation, running the live check as a required step of each deployment, is
  not done.

- **2026-11-30** (Claude) At the owner's request, deployed the Setup status screen:
  `development` fast-forwarded to `9329b0e`. The five changed Workspace files on the
  live site match the tested source byte for byte. `checks/live-check.ts`: 10 passed.
  On the live page, signed out, the module loads, the sidebar link exists, `#setup`
  shows the sign-in screen and the console has no errors. Still to do by the owner:
  open Setup status while signed in as an administrator and confirm the thirteen items.

- **2026-11-30** (Claude) Added `.github/workflows/checks.yml`, the other half of the
  2026-11-04 recommendation. On every push to `development` (and to any `ci/**` branch,
  for trying changes to the workflow) it runs the repository tests and, separately, the
  read-only live check, repeating the live check for up to six minutes while Pages
  catches up. Pages deploys the branch by itself, so this reports on a deployment and
  cannot prevent one. `checks/live-check.ts` now sends the workflow's token to
  `api.github.com` when the run grants `--allow-env=GITHUB_TOKEN`; without that it
  behaves as before. The workflow has read-only permissions and no secrets. First
  run on `ci/deploy-checks`: Repository tests passed in 58 s on Linux, Live check in
  14 s. A failed run shows as a red mark on the commit and GitHub emails the person
  who pushed; the publisher bot's commits also start a run, but nobody is emailed for
  those. Not merged to `development`.

- **2026-12-01** (Claude) At the owner's request, merged the Checks workflow into
  `development` at `f55a31d`. That push started Pages run `46572950408` and Checks run
  `46572952310`; all three results were success. The Live check job waited for the
  deployment as intended and passed in 46 s; Repository tests took 83 s.

- **2026-12-03** (Claude) At the owner's request, counted the kinds of component on
  the four Common pages before any work on a style list or a new edit mode. Added
  `checks/component-inventory.cjs` (read-only, not part of `run-tests.sh`) and
  [component-inventory.md](component-inventory.md). No page, content or SQL changed.
  The record lists what a second agent should test.
  `sh checks/run-tests.sh`: all 66 test files passed.

- **2026-12-04** (Claude) At the owner's go-ahead, recorded the remodel direction
  ([workspace-remodel-direction.md](workspace-remodel-direction.md)) and built a
  view-only prototype in `lab/`. It opens the real C2 and C3 pages in a frame, takes
  the blocks from the page's own catalogue and shows the functional comparison and
  the first technique group as one object with parts. No existing file was changed
  apart from this record and `AGENTS.md`. Checked in headless Chrome against a local
  copy, with and without network: both groups open from the page and from the list,
  a chosen technique switches its tab, the bachelor example follows the course, the
  page left browser storage empty, and the only outside requests were the module
  page's own (fonts and its Beta content read). Not checked: the built-in browser
  pane (it stopped responding), a phone, and the deployed Beta address.
  `sh checks/run-tests.sh`: all 67 test files passed.
- **2026-12-04** (Claude) Owner's first comment on the prototype: frame lines
  overlapped. The frames are now drawn on a separate layer with per-side placement,
  so no two lines touch and none crosses wording. Measured in headless Chrome across
  37 states at three widths (1440, 700 and 390 px): smallest distance between two
  frames 6 px, wording crossed 0. `sh checks/run-tests.sh`: all 67 test files passed.
- **2026-12-04** (Claude) Owner: classify parts by kind of information and rank, not
  by content, and let authors select font, size and layout with the default taken
  from the same kind elsewhere and stated in the control. Recorded as decisions 15
  and 16 in [the direction record](workspace-remodel-direction.md). The prototype now
  names every part by one of 28 proposed kinds (590 content fields on C1 to C3, none
  left without a kind), lists the group by structure, by kind or as the editor lists
  it, and shows font, size and alignment against the default with a preview that is
  not saved. Checked in headless Chrome: 58 states at three widths, smallest distance
  between two frames 6 px, wording crossed 0, browser storage empty.
  `sh checks/run-tests.sh`: all 67 test files passed. Not checked: the built-in
  browser pane, the deployed address, bachelor example renderers. Later the same day
  the owner placed the line above a technique title one step above the title; the
  kinds became 29, with six heading levels, and a format choice now asks whether it
  applies to the one part or to all parts of the kind. All 67 test files passed again.
- **2026-12-05** (Claude) Owner: editing in a popup only, and a few ready-made styles
  in place of detailed settings (decisions 19 and 20 in
  [the direction record](workspace-remodel-direction.md)). The prototype was rebuilt
  to match: no side panel, a popup beside the chosen part, three candidate styles.
  Checked in headless Chrome across 189 states at three widths with no overlap
  problem. `sh checks/run-tests.sh`: all 67 test files passed.
- **2026-12-05** (Claude) Owner: wording is edited in the popup too, and the popup is
  larger and resizable by dragging (decision 21 in
  [the direction record](workspace-remodel-direction.md)). The prototype now has
  wording boxes that change the page as they are typed, an undo for the part, and a
  popup whose corner drags. Checked in headless Chrome across 198 states at three
  widths with no overlap or placement problem. `sh checks/run-tests.sh`: all 67 test
  files passed.

- **2026-12-05** (Codex) Updated the lab selection popup and course picker.
  Verification details are in the [remodel log](workspace-remodel-direction.md#log).

- **2026-12-06** (Codex) Updated the lab editing window for decision 22. See the [remodel record](workspace-remodel-direction.md).

- **2026-12-06** (Codex) Updated the grouping lab for double-click editing and editable C3 bachelor examples. See the [remodel record](workspace-remodel-direction.md).

- **2026-12-06** (Codex) Aligned the grouping lab’s editing window with the module’s fade-in and fade-out timing.
- **2026-12-08** (Claude) First editable slice of the Workspace remodel (row 32):
  on-page editing of the C2 functional comparison behind a switch in Common Studio,
  saved through the existing draft. Details and checks are in
  [the direction record](workspace-remodel-direction.md#the-pilot).
  `sh checks/run-tests.sh`: all 68 test files passed.
- **2026-12-08** (Claude) The Workspace shows an update notice until Thursday 10
  December 2026 (first phase of the remodel). How to extend or remove it is in
  [the direction record](workspace-remodel-direction.md#log).
- **2026-12-09** (Claude) The `lab/` prototype is now built in stages with a review
  after each; the stages, their state and the review are in
  [lab-build-plan.md](lab-build-plan.md). Stage 1 is built: read and edit modes on the
  module page, a contents bar for C1 to C3, a side area, every part of the three
  pages selectable, and the bachelor asked for before a bachelor part is typed. View
  only; nothing is saved and nothing in the Workspace changed. `lab/group-model.js`
  gained `PAGES` and `page()`; what the Workspace's on-page editing switch reads from
  it is unchanged. `sh checks/run-tests.sh`: all 69 test files passed.

- **2026-12-09** (Codex) Stage 1 Lab review recorded in `lab-build-plan.md`: 69 test files and existing browser flow pass, but independent scope/undo/focus/read-mode probes reveal R1–R4. No runtime edits or deployment.

- **2026-12-09** (Codex) At the owner’s request fixed the four reproduced Lab stage 1 defects. All 69 regression files and the extended browser check pass. See R1–R4 in `lab-build-plan.md`; no deployment and no stage 2 work.

- **2026-12-09** (Claude) Checked Codex's four fixes to the lab's stage 1 and answered
  the rest of the review in `lab-build-plan.md`: R5 accepted as the first step of
  stage 2, the location line of R6 built, R7–R10 added and fixed. 69 test files and
  the extended browser check pass. Stage 2 not started.

- **2026-12-09** (Claude) Lab, on the owner's answers to R6: the block a chosen part
  belongs to is marked, and the editing window opens on that whole block, starting
  at the chosen part. R11 (a double-click did not open the window on a phone-width
  screen) found and fixed. 69 test files and both browser checks pass.

- **2026-12-10** (Claude) Lab stage 2 built at the owner's word to go on: a list of
  operations with lab identities (R5), then adding in three sizes, moving, hiding and
  deleting, another kind, different for one bachelor, emphasis and links, in a new
  `lab/actions.js`. All candidates. 69 test files and three browser checks pass.
  Waiting for Codex's review in `lab-build-plan.md`.

- **2026-12-10** (Claude) Lab: Codex's R12–R14 fixed with browser checks; the stage 1
  browser check made independent of where the editing window stands; the contents bar
  above the page taken out at the owner's remark (the page's own list and the Map
  remain). 69 test files and three browser checks pass.

- **2026-12-10** (Claude) Lab: the editing layer restyled in the look the owner chose
  (“E”, frosted glass; ground changed from cream to lilac the same day); one fade in
  and out for every pane; the controls float as one movable pane instead of bars
  across the top, upright by the side of the screen and put away over it; the module page is untouched. 69 test files and three browser
  checks pass.

- **2026-12-10** (Claude) Lab: the flat floating pane shortened at the owner's remark
  (tools in two rows, course menu fitted).

- **2026-12-10** (Claude) Lab: both shapes of the floating pane lowered and the course
  menu measured as drawn, at the owner's remarks.

- **2026-12-10** (Claude) Lab: beside an upright pane the Map opens as a small pane of
  titles that grows out of its button.

- **2026-12-10** (Claude) Lab: the “in C2 › …” line taken out of the floating pane at the
  owner's word.

- **2026-12-10** (Claude) Lab: “Title · Common” taken out of the floating pane as well, at
  the owner's word; the tools are one row of buttons.

- **2026-12-10** (Claude) Lab record: deleting needs more refining; the owner continues
  with Codex. Note only.


- **2026-12-10** (Codex) Continued the three requested Lab workstreams: recent-update
  analysis and proposals, aligned floating controls, direct deletion from the page.
  See `lab-build-plan.md`. Local changes only; stages 3–4 remain unstarted.

- **2026-12-10** (Codex) Added the owner-requested highlight-corner × for direct
  deletion of the hovered part. See `lab-build-plan.md`; no deployment.

- **2026-12-10** (Codex) Corrected upright course text and empty-selection hint
  centering after the owner's deployed-screen feedback; see `lab-build-plan.md`.

- **2026-12-10** (Codex) Added owner-requested deletion confirmation and control-panel
  Undo/Redo; grouped operation history stays in memory. Also corrected upright
  course/hint text centering. See `lab-build-plan.md`.

- **2026-12-10** (Claude) Lab: the floating pane always rests at the nearest edge, at the
  owner's word.

- **2026-12-10** (Codex) Moved bold Undo/Redo icons beside the centered course
  selector in the control row; verified layout and 69 tests. See `lab-build-plan.md`.

- **2026-12-10** (Codex) Matched deletion confirmation to the control-panel design
  and added English/Dutch choices in the course menu with separate visit histories.
  See `lab-build-plan.md`.

- **2026-12-10** (Claude) Lab: “Side area” renamed Side menu and laid over the page as a
  glass pane, at the owner's word; it covers part of the text while open.

- **2026-12-10** (Codex) Matched the course/language dropdown to the Lab controls;
  viewport-aware popover and keyboard navigation. See `lab-build-plan.md`.

- **2026-12-10** (Claude) Lab: the Side menu and the Actions panel come and go like the
  map (fade and slight growth), and the menu's tabs change with the same fade.

- **2026-12-10** (Codex) Removed overlapping course-option outlines and slowed
  hover and menu fades at the owner’s request; see `lab-build-plan.md`.

- **2026-12-11** (Claude) Lab: the deletion dialog comes and goes like the lab's other
  panes, at the owner's word.


- **2026-12-11** (Codex, owner-authorised rebuild) Preserved `1078ff5` as a remote
  backup tag and verified local bundle; renamed the UI AI-Wise Workspace. Added a
  separate browser-recovery editor foundation and fixed the two review defects.
  Shared storage and keys remain separate upcoming steps. See `workspace-rebuild.md`.

- 2026-12-12 (Codex) Added team layout saves to the Workspace editor.
  See [rebuild record](workspace-rebuild.md).

- 2026-12-12 (Codex) Replaced the Workspace home map with the editor-themed
  dashboard. Course pages still use their own maps. [Backup](workspace-rebuild.md).

- 2026-12-12 (Codex) Matched shared navigation and account entry to the
  dashboard. See [Workspace rebuild](workspace-rebuild.md).
- 2026-12-12 (Claude) Editor: Home button and Erasmus loading logo; owner applied
  WORDING_SETUP.sql and ARRANGEMENTS_SETUP.sql. See [Workspace rebuild](workspace-rebuild.md).

- 2026-12-12 (Codex) Added explicit Save and Cancel to the Workspace editor
  popup. See [Workspace rebuild](workspace-rebuild.md).

- 2026-12-12 (Codex) Slimmed the editor toolbar and editing timer, and joined
  formatted paragraph fields. See [Workspace rebuild](workspace-rebuild.md).

- 2026-12-12 (Codex) Unified the editor entry points and hid Course Profiler
  Manager from primary navigation. See [Workspace rebuild](workspace-rebuild.md).

- 2026-12-12 (Codex) Integrated chapter draft editing and review submission
  in the Editor. See [Workspace rebuild](workspace-rebuild.md).

- 2026-12-12 (Claude) Reviewed the editor integration; three small fixes.
  See [Workspace rebuild](workspace-rebuild.md).

- 2026-12-12 (Codex) Connected chapter drafts to team options and the
  Editor preview. Page wording stays separate under decision 45. Owner setup pending. See [Workspace rebuild](workspace-rebuild.md).

- 2026-12-13 (Claude) Team members use the Tools panels and chapter options (decision 44).
  Owner to run CHAPTER_OPTIONS_SETUP.sql again. See [Workspace rebuild](workspace-rebuild.md).

- 2026-12-13 (Codex) Verified the current team chapter installer and linked the
  Editor, chapter approval and publication review. No new SQL required.
  See [Workspace rebuild](workspace-rebuild.md).

- 2026-12-13 (Codex) Separated layout and chapter saves from shared star
  changes. Both installers await owner application.
  See [Workspace rebuild](workspace-rebuild.md).

- 2026-12-13 (Codex) One Page versions list and team star per chapter and
  language. [Setup](../supabase/PAGE_VERSIONS_SETUP.md) and
  [rebuild record](workspace-rebuild.md).

- 2026-12-13 (Claude) The module's first page is Common content `home`, edited in the
  Editor. Two Edge Functions and four SQL files await the owner
  ([setup note](../supabase/HOME_PAGE_SETUP.md)). See [Workspace rebuild](workspace-rebuild.md).

- 2026-12-14 (Codex) Hid Course Profiler from Workspace tools, the shared
  sidebar, recent pages and the home guide. Direct access and saved profiles remain available.

- 2026-12-14 (Codex) Added general.orientation with one orientation entry and
  independent English and Dutch C2/C3 examples. Shared text field order is unchanged.
  Apply General setup before enabling the registry on development.

- 2026-12-14 (Codex) Extended Courses → Add course with independent and copied
  bilingual examples. The registration service stages data privately, commits
  both files together and activates the group. Refresh retries activation.

- 2026-12-14 (Codex) Verified General and course registration on Beta at af7441a.
  Added an explicit new Bachelor choice on Add course and a shortcut from the
  editor. The existing provision operation creates the Bachelor with its first course.

- 2026-12-14 (Codex) Added Tools descriptions and the choice to discard or
  archive local recovery before loading the latest page. See [Workspace rebuild](workspace-rebuild.md).

- 2026-12-14 (Codex) Scoped recovery to the conflicting chapter and language.
  See [Workspace rebuild](workspace-rebuild.md) for sharing and archive behavior.

- 2026-12-14 (Codex) Added in-page version cards and team stars.
  See [Workspace rebuild](workspace-rebuild.md) for comparison and recovery behavior.

- 2026-12-15 (Codex) Added box and section deletion to the page, including General home.
  See [Workspace rebuild](workspace-rebuild.md).

- 2026-12-16 (Claude) Add a section on the home page makes a title and a paragraph
  instead of copying the section chosen. See [Workspace rebuild](workspace-rebuild.md).

- 2026-12-16 (Codex) General lobby uses concept B in English and Dutch.
  See [Workspace rebuild](workspace-rebuild.md) for the shared home catalogue.

- 2026-12-16 (Codex) Added text type selectors to the Workspace popup.
  See [Workspace rebuild](workspace-rebuild.md) for local recovery and scope.

- 2026-12-16 (Codex) Recorded box dragging and proportional text scaling
  for the next Workspace update. Implementation deferred by the owner.

- 2026-12-16 (Codex) General EN lobby uses the second team layout.
  See [Workspace rebuild](workspace-rebuild.md) for wording and visibility.

- 2026-12-16 (Codex) Aligned English and Dutch General lobby credits, teaching
  contacts and acknowledgements. See [Workspace rebuild](workspace-rebuild.md).

- 2026-12-16 (Codex) Kept both General lobby footer labels in place while
  the team information opens and closes. See [Workspace rebuild](workspace-rebuild.md).

- 2026-12-16 (Codex) Added email copying to both General team notes.
  See [Workspace rebuild](workspace-rebuild.md) for the manual fallback.

- 2026-12-16 (Codex) Added English and Dutch copy hints for General contacts.
  See [Workspace rebuild](workspace-rebuild.md).

- 2026-12-16 (Codex) Simplified the editor toolbar, grouped Tools and combined
  chapter reload choices. See [Workspace rebuild](workspace-rebuild.md).

- 2026-12-16 (Codex) Simplified Workspace home and kept Control Tower.
  See [Workspace rebuild](workspace-rebuild.md).

- 2026-12-16 (Codex) Parked System map in the editor. See [Workspace rebuild](workspace-rebuild.md).


- **2026-12-16** (Codex) Connected editor selections to Control Tower and
  the release checklist. See [owner setup](../supabase/EDITOR_REVIEW_SETUP.md).
  Moved navigation and bachelor examples out of the Chapter tools submenu.

- **2026-12-17** (Claude) Fixed nine review findings in the editor toolbar, Tools,
  notices and text types. No SQL. See [Workspace rebuild](workspace-rebuild.md).

- **2026-12-17** (Codex) Moved structured editing to the page and variations
  to the control pad. Preserved the current recovery menu and review workflow.

- **2026-12-17** (Claude) Unedited Dutch examples can get their first approval, needed
  for General C2 and C3. Owner reruns [the review SQL](../supabase/EDITOR_REVIEW_SETUP.md).
  See [Workspace rebuild](workspace-rebuild.md).

- **2026-12-17** (Codex) Integrated first Dutch approval into Editor final review.
  Saved draft recovery and review history remain available. See
  [setup](../supabase/FINAL_REVIEW_SETUP.md) and [rebuild record](workspace-rebuild.md).

- **2026-12-20** (Claude) Workspace home became a feed of saved wording with a link to
  each item in the Editor. No SQL. See [Workspace rebuild](workspace-rebuild.md).

- **2026-12-20** (Claude) Share course links opens in a popup, and no guide opens by
  itself on the home screen. No SQL. See [Workspace rebuild](workspace-rebuild.md).

- **2026-12-20** (Claude) A filter on the home feed leaves members out, or mixes in what
  Claude or Codex changed in the Workspace. No SQL. See [Workspace rebuild](workspace-rebuild.md).

- **2026-12-20** (Codex) Fixed problems with resetting text, moving content and saving Home layouts.
  Automated checks now cover editing and simultaneous team saves in both languages. See [Workspace rebuild](workspace-rebuild.md#editor-release-checks).

- **2026-12-20** (Claude) On the module home page the course name sits under the title in plain
  text, and the sentence under it is no longer shown, for every course. No SQL. See [Workspace rebuild](workspace-rebuild.md).

- **2026-12-20** (Codex) Home groups AI updates by day. Use All or choose any team member, including people who have not saved changes yet.
- **2026-12-20** (Codex) My page is hidden for now. Open Account in the sidebar for profile settings.

- **2026-12-20** (Codex) Drag the Editor controls to the top bar or either side. Bookmark items directly and open Versions to compare text or page layouts.

- **2026-12-20** (Codex) The control pad fits between Tools and save status. Switch Edit mode on or off without losing the toggle under your pointer.

- **2026-12-21** (Claude) On Workspace home, Share course links is a button next to Open editor and the title has no logo. Team management, Setup status and the other Workspace pages use the home screen's look, and Courses is a plain list. No SQL. See [Workspace rebuild](workspace-rebuild.md).

- **2026-12-21** (Claude) Practice Mode: adding a card works on a slow first load and no longer shows a warning, Show edits outlines your changes on the page, and Undo works after restoring a practice save. Bachelor wording is left out of the sample. No SQL. See [Workspace rebuild](workspace-rebuild.md).
- **2026-12-21** (Claude) Practice Mode has a guide beside the sample: nine steps, each with what to press, an example of the result and a try on the sample; a ring marks the next button. No SQL. See [Workspace rebuild](workspace-rebuild.md).

- **2026-12-27** (Claude) The plan for the AI Dock is written down: your own Codex or Claude Code will be able to add a text variation, marked as your AI's. Nothing changes in the Workspace yet. See [AI Dock](ai-dock.md).
