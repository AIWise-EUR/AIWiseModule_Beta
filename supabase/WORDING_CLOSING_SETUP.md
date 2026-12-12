# Closing shared wording

The owner runs the complete WORDING_CLOSING_SETUP.sql transaction in AI_Wise
after the wording and block-key installers. Confirm the current database restore
point. Do not rerun the earlier installers over this one. The installer changes
the private candidate query, keeps the original as unstaged_beta_copy, and
adds a publication trigger. It does not publish, queue a release or edit content.
No new Edge Function is needed. Use Setup status to verify installation.

Open **Closing & archive** in the editor. Administrators choose one bachelor
and language for C1–C3. Common choices affect all bachelors in that language.
Fast check filters by difference from the last successfully deployed publication. All options
also shows unchanged and unstarred alternatives. Full page previews changed
wording in the module and jumps between changes. The source is the current
course template. A mismatched source is blocked. Only saved wording enters
this workflow. Browser-only structure, styles and drafts are not included.

Review choices, then prepare. One shared candidate at a time feeds the existing
site-wide Preview and Publish workflow. Approved Beta changes from other scopes
are included as before. Inspect Preview before final approval. Cancel prepared
choices to withdraw the overlay without reverting team edits. If the team changes
wording or stars or Beta changes during review, cancel the stale candidate and
prepare again. Closing does not reserve editing keys.

The existing Publish confirmation assigns the release number and freezes the
archive in the approval transaction. GitHub delivery is asynchronous. A queued
or failed deployment is not live. Use the existing release screen to retry a
failed release. The archive shows delivery state. Team members can read saved
alternatives. Only administrators can restore them as new unstarred copies
while the source block is free. No historic revision is overwritten.

For rollback cancel any pending choices first. Keep the archive and revision
tables. A code rollback alone will not remove the publication trigger. Do not
drop history or restore an old database over newer edits to disable the UI.
