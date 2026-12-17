# Final review in the editor

Compatible with the first Dutch approval update in EDITOR_REVIEW_SETUP.sql.
The General C2 and C3 copies already approved remain intact.

Requires EDITOR_REVIEW_SETUP.sql and the existing aiwise-release worker.
After taking a database backup, the owner can run FINAL_REVIEW_SETUP.sql as
one transaction. Check Setup status → Final review. Refresh the editor.
There is no new worker or data conversion.

Opening the dialog reads selections. Approve for preview writes an approval
for each affected scope in one transaction, including linked layout changes
in the other language. Changes can reach the team Beta site at that point.
Closing the dialog does not undo approval. Existing pending requests are
left alone. Resolve identical pending requests in the request list first.

The next screen reviews the entire student site. Mark each change reviewed
before publishing. Open memos are shown separately. Only an administrator
can confirm publication. The database also enforces checks for older clients.

To roll back, restore the previous frontend and in one transaction drop the
require_final_checks trigger on public.workspace_beta_versions, then drop
public.workspace_final_review(jsonb), aiwise_private.final_review(jsonb)
and aiwise_private.require_final_checks(). Approved data and history remain.
