# Editor submissions to Control Tower

This upgrade needs the existing home page, wording, chapter and page version
installers. Confirm a recent database backup and keep the current Edge Function
source. Finish or cancel any prepared wording release before switching. Close
older editor tabs during the upgrade.

1. Deploy [aiwise-release](functions/aiwise-release/index.ts) to the existing
   function of that name. Keep the same settings and secrets. The worker reads
   the replay scripts from the Beta repository at the release commit.
2. Run [EDITOR_REVIEW_SETUP.sql](EDITOR_REVIEW_SETUP.sql) in the SQL Editor.
   It runs in a transaction. Stop if it reports an incompatible approval
   or review definition. Do not reapply older installers over this one.
3. Reload Workspace as an administrator. Under Setup status → Editing features,
   verify Editor review. This checks the RPC only. Open Submit for review to
   inspect the saved stars without creating a request. Members retain Archive.
4. When ready for a real change, submit with a summary and follow the request
   links. Review each scope in Control Tower. Inspect the current Beta preview
   and checklist before final review. Publication remains a separate action.

The editor submits one page and language at a time. Shared layout operations
and common fields go together. Bachelor fields form a separate request.
Unstarred drafts and local formatting stay out. Submissions retain the selected
content even if someone changes a star. If chapter fields use an old source,
remove that page star and save a fresh version against the approved source.
The original remains in Page variations. English and Dutch structural links
for chapter fields still use the existing projection rules.

Update 2026-12-17: Dutch examples that were added with a course and never edited
can be submitted and approved as they stand. Open the C2 or C3 page in Dutch and
choose Submit for review. Until that first approval the release has no Dutch copy
and shows English. To update an existing installation, run the whole
EDITOR_REVIEW_SETUP.sql again. It keeps submissions, approvals and stars. No Edge
Function changes.

Before any new approvals, a rollback can restore the pre-upgrade database
backup and previous worker and frontend together. A restore affects other
writes too. After approvals, preserve the database and correct forward to
avoid losing later requests. Keep the layout-aware worker while approved
layouts exist.
