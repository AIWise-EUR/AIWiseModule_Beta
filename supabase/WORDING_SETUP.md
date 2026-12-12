# Shared wording — owner setup

One installer, [WORDING_SETUP.sql](WORDING_SETUP.sql), for the new editor's wording
options, stars, block editing keys, closing and archive. Project: AI_Wise
(`cvcvdiohckwgpgoxibia`). It replaces the three installers of 2026-12-12
(`WORDING_OPTIONS_SETUP`, `BLOCK_KEYS_SETUP`, `WORDING_CLOSING_SETUP`), which are
removed from the repository. Do not run copies of those from history: the first one
hands saving back to the writer that has no editing keys.

## Apply

1. Confirm a recent, completed restore point under
   [Database backups](https://supabase.com/dashboard/project/cvcvdiohckwgpgoxibia/database/backups).
2. Open the [SQL Editor](https://supabase.com/dashboard/project/cvcvdiohckwgpgoxibia/sql/new),
   paste the whole file and run it. It is one transaction.
3. Workspace home → Setup status → Editing features. Both wording items say Installed.

Safe to run again at any time: on a database that already has the three earlier
installers (the live one, since 2026-12-12), and on one that has none. Saved options,
revisions, stars, held keys and the archive are kept. No release, approval or content
row changes on install. No Edge Function.

Run it again after any older setup file that redefines
`aiwise_private.approved_beta_copy()` (`CONTENT_SCOPES_SETUP.sql`,
`BIDIRECTIONAL_LAYOUT_SETUP.sql`). Such a file removes the step that lets Preview and
Publish read prepared closing choices. Setup status reports that as a problem under
"Wording closing and archive"; this installer keeps the newer query and puts the step back.

## What changed from the three installers

- **The star has its own counter.** Moving a star no longer changes the version a save
  is checked against, so someone moving the star on a block cannot make the key holder's
  save fail. A star is still refused when the options were saved since it was loaded,
  or when someone else moved the star first.
- **One file, one final state.** The writer, the key guard and the closing step are
  always replaced together. `workspace_wording` capabilities report `installer: 2`.
- **Closing status reports `overlay`.**

## What it installs

Private tables `wording_items`, `wording_options`, `wording_revisions`,
`wording_events`, `block_keys`, `wording_closings`; the entry points
`workspace_wording(p_request jsonb)` and `workspace_wording_closing(p jsonb)`; the
trigger `finish_wording_close` on `workspace_beta_versions`. Browsers have no table
access. Active members and administrators save options and move stars; a save needs
the block's key. Only administrators review, prepare and cancel a closing, take a key
back, and restore from the archive.

Behaviour, unchanged:

- An item is chapter + language + Common or bachelor + item key, with a hash of the
  source wording. A source mismatch is refused instead of replaying old wording.
- One key covers a source block in one language, across bachelors. 30 minutes idle,
  then a 5 minute warning; "do not ask" in 30 minute steps up to six hours. Polling
  never renews a key. Closing the editing window releases it.
- A closing covers one bachelor and one language for C1–C3, Common included. One
  prepared closing at a time feeds the existing Preview and Publish. If wording, a star
  or Beta changes during review, approval is refused until the closing is cancelled
  and prepared again. Final approval archives every option of the closed items.

## Verify with two accounts

Two signed-in browser profiles, A and B.

1. A opens a text item, edits it, Team wording options → save as new option. B opens
   the same block: read only, A's name shown, the option listed without a star.
2. B moves the star while A still has the block open. A then replaces the option with
   new wording: **the save succeeds** (before this installer it was refused).
3. A closes the window. B chooses Edit and saves. A's stale save is refused; A's
   wording stays in the browser.
4. Administrator takes a key back; the former holder is told within 15 seconds.
5. Closing & archive: review, prepare, inspect Preview, cancel. Nothing is published.

Tests on a temporary database cover both install paths and the cases above
(`supabase/tests/wording_options.cjs`, `wording_closing.cjs`). They do not see the live
project.

## Rollback

Cancel any prepared closing first. To stop team saves without losing work, revoke
execute on `public.workspace_wording` and `public.workspace_wording_closing` from
`authenticated`; run the installer again to restore. Keep the tables. A code rollback
alone does not remove the publication trigger.
