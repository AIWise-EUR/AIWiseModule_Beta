# Team layouts for AI-Wise Workspace

## 2026-12-13 upgrade

Run the current installer even if the previous version was installed. It
preserves all options, stars and history. Reload open editor tabs afterwards.
Check **Workspace → Setup status → Editing features → Team layouts**.
Keep the upgraded functions in place. Older installers assume a single event
counter and cannot safely append to the upgraded history.

With two profiles viewing the same list, move the star in one and save a new
option in the other. The save should succeed and keep the star. Reverse the
order and check that an existing option can still be starred after a save.
Two competing saves or two competing star changes still require the second
person to refresh and review.

The owner can run [ARRANGEMENTS_SETUP.sql](ARRANGEMENTS_SETUP.sql) in the AI_Wise
Supabase SQL Editor after the wording setup. Check that a recent database backup
is available first. Run the whole transaction once. It is safe to rerun.
No Edge Function, key, account or student deployment change is required.

The installer adds two private RLS tables and a membership-checked RPC. A save
appends an immutable option. Each change of star appends a separate event.
The server checks chapter and language, the expected version, the request ID
and the operation format. There are no browser table grants. Layouts are
independent of source wording leases. Each save creates a new option, so one
editor cannot overwrite another's work. The star is shared.

Open **Team layouts** in the editor. Review the chapter and language and the
actions before saving. Each option spans all courses with matching structure
in this language. A layout holds up to 300 actions, 50 additions and 128 KiB
of request JSON. It includes moves, additions, hides and deletions, plus
plain Common text entered on added parts. Source wording, bachelor variations,
links, styles, type changes and local comparison columns are separate.
Removing an item from a layout does not delete its source or its earlier versions.

## Combined verification

1. In Workspace setup, check Team layouts. As a member, add a card, type a
   title, move it, hide another card and delete a third. Save a new team layout.
2. Star the option. With another profile, open the same chapter and language.
   The team choice comes first. Loading requires confirmation and replaces the
   current chapter layout including edits on added parts. Export local work first
   if needed. Check Undo and Redo and refresh. Check the other language separately.
3. Try to move the star after another profile has moved it. Reopen the list to review the newer
   version. Verify that a nonmember cannot read or write options.
4. Confirm that the wording closing preview and the student site are unchanged.

The star is a team choice. Each person explicitly loads a layout into their
browser. Structural publication is outside this installer. To disable sharing
while retaining history, revoke execute on both functions from authenticated.
Browser recovery stays available. Rerun the installer to restore access.
