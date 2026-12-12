# Team chapter options

**2026-12-13:** run the installer again. Every active team member can now open the
panels, save options and move the star (decision 44); before, only administrators
could. Until it is run again, Setup status reports an earlier installer, and a team
member sees "Administrator required" in Team options. Sending a chapter for review
stays with administrators.

Use this installer after the existing bidirectional layout setup. Check for a completed
database restore point before changing the project. Run the whole
[CHAPTER_OPTIONS_SETUP.sql](CHAPTER_OPTIONS_SETUP.sql) transaction once in the
AI_Wise SQL Editor. It can be run again without removing options or changing
existing permissions on other tools. No Edge Function is needed.

Workspace → Setup status → Editing features should show **Team chapter options**
as installed. The field panel continues to support browser drafts if the RPC
is unavailable.

## Verify with two browser profiles

1. In a team member or administrator profile, open Editor → Tools → Bachelor examples.
   Edit one title, choose Save draft and check that another profile sees no change.
2. Choose Team options, give the copy a name and choose Save as new option.
   This is a copy of all saved fields for this chapter, scope and language.
   The browser draft stays in place. No option is automatically starred.
3. Choose Show for team. Refresh team preview in the other profile. Check the
   title. Double-click a sentence to edit its wording separately.
   Open the chapter panel in a second
   profile with no local draft to check the entire saved copy.
4. Try Navigation & labels and System map. Check that a second local
   draft is not replaced automatically. Load draft brings an option into
   the form. Save draft keeps that copy in this browser. Discard leaves
   the prior browser draft intact.
5. Save an option from a stale list. Refresh after the conflict. Try a
   different language and a different bachelor.
6. In a team member profile that is not an administrator, open the same panel,
   save an option and move the star. A nonmember cannot read a preview.

The private tables keep immutable chapter snapshots and star events.
A different approved baseline in either language starts a new list.
Existing records remain in the database. The installer does not import
browser files, change review requests or publish content. The full field
preview includes formatting and structural changes. Standard team wording
and layout choices retain their own review paths.

To disable the feature without deleting history, revoke execute on both
public.workspace_chapter_options(jsonb) and aiwise_private.chapter_options(jsonb)
from authenticated. Run the installer again to re-enable it.
