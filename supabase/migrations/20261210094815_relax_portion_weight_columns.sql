/*
# Simplify portion spec fields (computed portion weight)

1. Plain-English
The portion weight per piece and baked weight per piece are now computed in the app
(dough total / count, and manual baked total). They no longer need dedicated columns.

2. Changes
- `recipes`: keep existing columns for safety; the app stops reading/writing
  `portion_weight_g` and `baked_per_piece_g`. No data is dropped or destroyed.

3. Security
- No policy or grant changes; RLS and grants remain as before.
*/

ALTER TABLE recipes
  ALTER COLUMN portion_weight_g DROP NOT NULL,
  ALTER COLUMN baked_per_piece_g DROP NOT NULL;