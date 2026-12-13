# Home page setup

The first page of the module, `common/lobby.html`, becomes Common content with the
chapter name `home`. Team members open it in the Editor (Map → Home), double-click a
sentence or a card text, and share wording options and stars as on C1–C3. Team
layouts work there too. The record is in
[docs/workspace-rebuild.md](../docs/workspace-rebuild.md).

## What the owner does, in this order

1. Deploy both Edge Functions from this repository:
   `supabase/functions/github-publish` (deployed slug `GitHub-Publish`) and
   `supabase/functions/aiwise-release`. The new versions also work before step 2.
2. Run `HOME_PAGE_SETUP.sql` in the SQL Editor.
3. Run `WORDING_SETUP.sql` again, then `ARRANGEMENTS_SETUP.sql` again, then
   `PAGE_VERSIONS_SETUP.sql` (again, if it was run before). That order matters:
   `ARRANGEMENTS_SETUP.sql` reopens the earlier layout endpoint, and
   `PAGE_VERSIONS_SETUP.sql` closes it again and accepts the page `home`.
4. Open Setup status (`#setup`). "Home page editing" should read Installed.

Do step 2 when no wording closing is prepared (Review & publish shows no pending
selection): the new source rows change the Beta copy a prepared closing was checked
against, and it would have to be cancelled and reviewed again.

If step 2 is run before step 1, preparing a student release fails with
`invalid_version_content` until the functions are deployed. Nothing is published
wrongly; deploy the functions and prepare again.

## What changes

- `workspace_content_sources` accepts `common/home` and gets two rows: the English
  text of the page, and its Dutch (the page's own four Dutch descriptions, the rest
  English). Comments can be addressed to a home item.
- `workspace_store_release_candidate` accepts two more files, `lobby.html` and
  `lobby-language.js`, both or neither. From the next release the student site's
  first page is written by the release, like the chapters. Until now that file was
  kept by hand in `AIWise-EUR/AI-Wise`.
- `WORDING_SETUP.sql`, `ARRANGEMENTS_SETUP.sql` and `PAGE_VERSIONS_SETUP.sql` accept
  the page `home`. A page version of the home page holds a layout and no fields.
- No approval, release or existing content changes on install.

## Limits

- Dutch wording on the home page cannot be shared yet. The Dutch page has no
  approved copy to close against, and an option saved there would stop every Dutch
  closing, so the server refuses it. The Dutch page keeps its own Dutch.
- Text formatting and added boxes are not available on the home page.
- Team layouts are Editor previews, as on C1–C3. They are not published.
- The page title, image descriptions and the two arrow icons are not editable yet.

## Verification

1. Setup status: "Home page editing" is Installed.
2. Editor → Map → Home. Double-click the title, save a new option, give it a star.
   A second team member sees it after Refresh team preview.
3. Review & publish lists the home item among the wording choices.
4. After a release, `https://aiwise-eur.github.io/AI-Wise/lobby.html` shows the
   chosen wording, and `checks/live-check.ts` passes.
