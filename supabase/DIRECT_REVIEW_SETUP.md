# Direct approval in the Editor

Use this once [Final review](FINAL_REVIEW_SETUP.md) is installed. Keep the current
release worker. No Edge Function deployment is needed for this change.

1. Confirm the latest Supabase database backup. Pause approvals and finish or
   cancel any prepared wording release. Resolve pending requests before switching.
2. In Supabase SQL Editor run all of [DIRECT_REVIEW_SETUP.sql](DIRECT_REVIEW_SETUP.sql)
   together. A busy table, unexpected function version, missing checklist,
   pending request or prepared wording release stops the transaction. If it
   stops, check the error before retrying. Keep the guards in place.
3. Reload Workspace as an administrator. Check **Final review** and
   **Direct approval** in Setup status. Open a preview without approving it.
   Compare history counts before and after with this read-only query.

```sql
select status, count(*) from public.workspace_submissions group by status;
```

The editor records approved changes and their Beta content in one transaction.
Student publication still requires the final checks. Review history, previous
releases and sync jobs stay in place. Legacy functions remain for dependencies
and recovery. Signed-in clients lose access to the old submission and decision
calls. Running older installers can restore those grants. Keep this step last.

## Recovery

To restore the previous approval workflow, pause approvals and run all of
[DIRECT_REVIEW_ROLLBACK.sql](DIRECT_REVIEW_ROLLBACK.sql) once. It restores the
previous function, trigger and grants and removes the pending restriction.
Existing approvals and releases remain. Setup status will flag Direct approval
until the new setup runs again.
