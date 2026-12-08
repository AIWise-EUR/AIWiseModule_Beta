# Studio box insertion order

Apply the complete [box insertion order migration](migrations/20261208090000_box_insertion_order.sql) after the bidirectional layout setup. The transaction updates comparison and approval functions. Existing submissions, approved content and publication jobs are retained.

Open a pending box insertion in Control Tower. Review its position in the section and both language previews. If its original neighbour disappeared or moved to another section, choose a new position before approving. A browser draft uses the same position choices during recovery.

Run the repository checks, including `supabase/tests/box_insertion_order.cjs`, and the read-only live check after installation.
