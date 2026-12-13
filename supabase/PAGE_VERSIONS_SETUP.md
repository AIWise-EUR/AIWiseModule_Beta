# Page versions

Before upgrading AI_Wise, confirm a recent completed Supabase database backup.
The old layout and chapter installers with independent star counters must be
installed first. Pause team edits and close old tabs for the switch. Run the full
[PAGE_VERSIONS_SETUP.sql](PAGE_VERSIONS_SETUP.sql) once in SQL Editor. Reopen
the editor. Check Workspace → Setup status → Editing features → Page versions.

The upgrade imports existing layout and chapter copies with their names and
timestamps. A single selection stays selected. Multiple selections are grouped
in one previous team selection. The old event tables remain in place and the
old write endpoints lose browser access. Rerun this installer after updating
either underlying installer. No new keys or Edge Functions are needed.

## Verify

1. In a test chapter, save a navigation draft. Move a card, open Page versions,
   select the draft and save. Check that a single named entry appears in the
   field panel and the page list. A new save does not move the star.
2. Star the entry from another profile. Refresh the team preview. Confirm the
   label and card position together. Load a different version and check Undo.
   Browser drafts remain on the device and take priority inside the form.
3. Save from an open list after a teammate changes the star. Verify both
   changes survive. Two competing star changes require a refresh.
4. Check another language and bachelor. Each language and chapter has one
   shared list. Examples render only for the corresponding bachelor. The
   system map has its own list. Page wording retains its separate versions.

A page version references immutable layout and field records. The page save,
validation and all component writes share a transaction. Existing records
remain readable by ID through the new function. The preview is separate from
approval. Layout operations are still excluded from student publication.

## Rollback

If execution fails, the SQL transaction rolls back. For a code rollback after
installation, pause edits, keep the page tables and export the database before
restoring the previous code and both previous component installers. Those
clients cannot reconstruct combined selections. Avoid writes through old
clients and reinstall the page function before resuming team editing.
