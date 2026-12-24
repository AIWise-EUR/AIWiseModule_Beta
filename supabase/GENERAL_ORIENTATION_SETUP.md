# General AI Orientation

Run [the General migration](migrations/20261214000000_general_orientation.sql)
once in the SQL Editor of the Workspace project before deploying the updated registry.
It adds the General scope and four C2/C3 source rows (English and Dutch).
A conflicting source or scope aborts the transaction. Matching rows are preserved.
Existing course content, approvals and published releases stay unchanged.

Run the repository live check after installation. In the editor, choose General
in both languages and confirm the home page, C2 examples and C3 prompts.
The General fixed link uses `common/lobby.html?course=general.orientation&fixed=1&lang=en`
or `lang=nl`. Shared home and chapter wording still follows the common catalog.
General uses its own neutral summary. The two other home cards are hidden.

Student links require a new snapshot with General and a separate Publish.
Dutch publication follows the existing translation approval process.

Before the first Publish, approve Dutch C2 and C3. They can be approved without an
edit. See [Editor submissions](EDITOR_REVIEW_SETUP.md).

For the December 24 PED snapshot, apply `migrations/20261224000000_general_ped_sources.sql` after the original installation. It checks the prior General source and leaves approvals intact. Existing approvals take precedence. Publish only after checking all four approved General chapter copies against PED.
