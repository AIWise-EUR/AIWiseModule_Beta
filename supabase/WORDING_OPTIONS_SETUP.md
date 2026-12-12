# Shared wording options — owner setup

Prepared 2026-12-12. **Not applied to the live database.**
Project: AI_Wise (`cvcvdiohckwgpgoxibia`). This adds the new editor's wording
options, immutable revisions and a shared star per item. It does not publish,
replace old Studio approvals, or install block editing keys.

## 1. Backup before applying

Code/history backup was created and verified as a complete Git bundle:
`../backups/aiwise-pre-wording-2026-12-12.bundle` beside the Codex checkout.
It includes `origin/development` at `14f05cb1d78d3f0dcfb205cc9b86f166ec28dffc`.
Restore code for inspection with `git clone <bundle-path> <new-directory>` then
`git checkout 14f05cb`. Never force-push a restore over newer team work.

**This is not a database backup.** The connected MCP can inspect/query the DB
but has no backup download operation; pg_dump and Supabase CLI are not installed
in this environment. No full database backup or restore has been verified here.

Before SQL, open [Database backups](https://supabase.com/dashboard/project/cvcvdiohckwgpgoxibia/database/backups)
and confirm a recent, completed restore point. If available, download it and keep
it outside Git. If no backup is available, take a logical dump using Supabase's
[backup/restore instructions](https://supabase.com/docs/guides/platform/migrating-within-supabase/backup-restore)
and verify it in a separate temporary project before continuing. Do not paste DB
passwords or service-role keys into chat, or put backups in this public repository.
[Backup limitations](https://supabase.com/docs/guides/platform/backups) include
Storage object files; those need a separate backup if used.

## 2. Apply one file

1. Open [SQL Editor](https://supabase.com/dashboard/project/cvcvdiohckwgpgoxibia/sql/new).
2. Paste all of `supabase/WORDING_OPTIONS_SETUP.sql` and Run once. It is transactional
   and safe to rerun unchanged. Prerequisites are the existing team-access and
   content-scopes setup, already present in this project.
3. In Workspace home, sign in as an active member/admin. Open the new editor.
   Select a text item → **Team wording options**. Missing SQL is explicitly reported;
   it never silently falls back to calling a browser copy a team save.
4. Administrator: Workspace home → Setup status → **Shared wording options and stars**.
   This uses its own RPC capability report; existing capability flags are untouched.

The installer creates four private tables (`wording_items`, `wording_options`,
`wording_revisions`, `wording_events`) and `workspace_wording(p_request jsonb)`.
No existing content rows, Auth accounts or publication tables are changed. Both
active members and admins may save options, overwrite an option, and move the star.
Pending, revoked and anonymous accounts cannot read or write them. Immutable history
is retained privately; archive viewing/restoring is deliberately not exposed yet.

## 3. Verify after application

Use two active workspace accounts in separate browser profiles:

- A edits an existing title/body, opens Team wording options, and saves as new.
- B opens that item; it sees the option. New options are **unstarred**.
- B chooses its star; A uses Refresh team wording and sees it. Common items share
  options across courses/bachelors within one language; bachelor items stay scoped.
- A and B load the same item, then A saves. B's stale save/star must be rejected.
  Refresh preserves the local wording; choose the intended save explicitly again.
- Overwrite an option; its revision number increases. The prior revision remains
  in the private revisions table. Saved team changes are not reverted by local Undo.
- Reload and re-open: options/star persist. Local unsaved wording overrides the
  displayed team star until the local edit is cleared. This is stated on screen.
- Disable a member in team access; its next read/write must fail.
- Run `checks/live-check.ts` as documented in its header. It checks the existing
  project integrations; the new capability is checked in Setup status while signed in.

Disposable PGlite tests and a mock-RPC Chrome test cover the contract locally.
**Two-account live verification remains pending until you apply SQL.**

## Boundaries of this slice

Only wording arrays on existing source items are shared. Added items, locally
changed scope, links/emphasis, structural options and styles remain local. Stable
source identity uses chapter + language + Common/bachelor + model item key, plus
SHA-256 of the original fields. A source mismatch is refused instead of replaying
old wording on changed source. Reconciliation and permanent source IDs are later work.

Refresh is explicit; there is no Realtime presence or block key yet. Server item
versions protect against overwriting a concurrently saved option/star. A network
failure is not announced as a successful save; refresh to confirm whether it reached
the server before retrying. Request IDs make an identical API retry idempotent.

Rollback without deleting work: stop loading `wording-options.js` and remove the
optional hook from the editor. Keep the new tables and history. Do not drop the
new tables as an automatic rollback; export/review their data first.
