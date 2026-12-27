# Working in this repository

AI-Wise Beta: the module pages, the team workspace, and the Supabase backend behind
them. `development` is the working branch and deploys to the Beta site on every push.
The student site is a separate repository, `AIWise-EUR/AI-Wise`, written by the
publisher bot.

## First: wording or development?

- **Someone wants different wording on a module page** (a title, a sentence, an example,
  a translation): follow [docs/ai-guide.md](docs/ai-guide.md) and stop reading here.
  Wording is changed in the Workspace, not in this repository. **Do not edit, commit or
  push a file to change wording**, even if you can find the sentence in one. The guide
  names one exception, a trial on the branch `ai-fill`.
- **Someone wants the site or the Workspace to work differently** (code, layout, SQL,
  tests, records): read on.
- **Not clear which?** Ask.

Why: a team edit is a variation in Supabase, laid over the wording in the page file. An
edit to the file makes no variation, so there is no name, star or review; variations
already saved for that text stop matching and are refused; and a push deploys at once,
while Beta may go on showing the approved wording from Supabase.

These files hold wording. In development work, leave the wording in them as it is:

- `common/lobby.html`, `common/lobby-language.js`, `common/aiwise-c1-final.html`,
  `common/aiwise-c2-final.html`, `common/aiwise-c3-final.html`
- `course-specific/*/*.json`
- `content/approved/`, written by the publisher bot only

If development work cannot avoid changing wording there, or the number or order of the
text pieces, say so and ask the owner before you push.

## Layout

- `common/`, `course-specific/`, `pipelines/` — module pages and their loaders
- `common/courses/registry.json` — the bachelors and their courses; the only place a course is declared
- `workspace/` — team workspace (Studio, Control Tower, Beta review, Published)
- `supabase/` — migrations, Edge Functions, setup notes, tests
- `content/approved/` — approved content committed by the bot; do not edit by hand
- `checks/` — test runner and read-only live check
- `lab/` — prototypes for the Workspace remodel; `lab/group-view.html` is unlinked, saves nothing, and is not part of the student site. Its scripts are shared: `workspace/editor.html` (the new editor, see [docs/workspace-rebuild.md](docs/workspace-rebuild.md)) loads all of them except `together.js`, and `workspace/page-editing.js` loads `lab/group-model.js` when its switch is on. A change in `lab/` changes the editor
- `tools/ai-dock/` — reads module wording for a member's own AI; changes nothing. See [docs/ai-dock.md](docs/ai-dock.md)
- `docs/` — working records for larger changes; `docs/ai-guide.md` is for the AI assistants of team members, and its answer format is read by `workspace/ai-dock.js`

## Before you change anything

1. `git fetch` and start from the latest `development`.
2. Read the record for the area you are touching. Start at the Status table in
   [docs/course-structure.md](docs/course-structure.md): it indexes every record in
   `docs/`. Active work: the Workspace remodel, described in
   [docs/workspace-remodel-direction.md](docs/workspace-remodel-direction.md).
3. More than one agent works here. If a record names a step as in progress, do not
   start on it; pick another or ask the owner.

## Before you push

- `sh checks/run-tests.sh` must pass.
- Update the Status table and add a Log line in the record you worked from.
  The Log in `docs/course-structure.md` is also what the Workspace home feed shows for
  Claude and Codex: write the line as `- **YYYY-MM-DD** (Claude) …` or `(Codex)`, and
  open with one or two plain sentences a team member can read.
- SQL and Edge Function changes are applied by the owner in the Supabase dashboard.
  Ship them with a setup note in `supabase/`, and say so in your summary.
- After the owner applies them, run `checks/live-check.ts` (command in its header).
  Administrators can see the same kind of answer in the Workspace under Setup status
  (`#setup`); a new capability flag, table or function needs an item there.

## After you push

- Every push to `development` starts the Checks workflow (`.github/workflows/checks.yml`):
  the repository tests and the live check. Look at its result on the commit before
  calling the work done. It runs after the Beta deployment and cannot stop it.
- To try a change to the workflow itself, push a branch named `ci/<anything>`.

## Things that have gone wrong here

- Edge Function slugs are case-sensitive. The deployed commit worker is
  `GitHub-Publish`; the source folder is `supabase/functions/github-publish`.
- Local tests pass against a temporary database and a simulated GitHub. They do not see
  deployed function names, real rows, or Supabase safeguards. Check the live project.
- Requests marked "Browser only" in Control Tower live in one browser's storage and
  never reach Beta. Only "Team" requests do.
- Each setup SQL file that redefines `workspace_studio_capabilities()` replaces the
  whole report. On 2026-11-04 a later installer removed an earlier capability flag and
  blocked approvals. See
  [the incident record](docs/workspace-readiness-incident-2026-11-04.md).
- `?v=` on a script address does not tie files together. For about ten minutes after a
  deployment a cached page can load a new script beside old ones, so a script that
  needs a newly added file must cope with its absence.
- `common/lobby.html` and the three chapter pages are matched to stored text field by
  field. After any change to one, run `node pipelines/build-orientation-schema.cjs`;
  a change in the number or order of text pieces also needs new source rows.
- `checks/run-tests.sh` does not run `workspace/tests/*.browser.cjs`. Those need Node,
  Playwright and Chrome; commands are in
  [docs/editor-audit-handoff.md](docs/editor-audit-handoff.md).
