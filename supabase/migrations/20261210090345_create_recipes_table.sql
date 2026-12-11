/*
# Create recipes table for bakery recipe versions

1. New Tables
- `recipes`: one row per recipe VERSION. A recipe family (e.g. 皇冠土司) is grouped by `family_id`;
  each version row stores a full snapshot of that version (ingredients as JSONB, steps as JSONB,
  photos as JSONB array, environment/fermentation/baking numeric fields).

2. Columns
- `id` (uuid, primary key, default gen_random_uuid())
- `user_id` (uuid, not null, default auth.uid(), references auth.users on delete cascade) — owner
- `family_id` (text, not null) — stable grouping key shared by all versions of one recipe
- `version_label` (text, not null) — e.g. "v1.0 原始版"
- `version_number` (integer, not null, default 1) — sort order within a family
- `name` (text, not null) — recipe name
- `source` (text) — original recipe reference (text or URL)
- `notes` (text) — taste / result notes
- `room_temp_c`, `humidity_pct`, `dough_final_temp_c` (numeric) — environment
- `fermentation` (jsonb) — [{stage, minutes, tempC}] for bulk proof / rest / final proof
- `portion_weight_g` (numeric), `portion_count` (integer), `baked_total_g` (numeric), `baked_per_piece_g` (numeric)
- `ingredients` (jsonb, not null, default '[]') — [{name, weightG, pricePerKg, isFlourBase}]
- `steps` (jsonb, not null, default '[]') — [{text}] ordered list
- `baking` (jsonb) — {topTempC, bottomTempC, minutes, steam}
- `photos` (jsonb, not null, default '[]') — [{url, caption, path}]
- `created_at`, `updated_at` (timestamptz)

3. Security
- Enable RLS on `recipes`.
- Grant SELECT / INSERT / UPDATE / DELETE to `authenticated` only.
- Owner-scoped policies: each user can only touch rows where auth.uid() = user_id.
  Google OAuth sign-in provides the authenticated session.
*/

CREATE TABLE IF NOT EXISTS recipes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  family_id text NOT NULL,
  version_label text NOT NULL,
  version_number integer NOT NULL DEFAULT 1,
  name text NOT NULL,
  source text,
  notes text,
  room_temp_c numeric,
  humidity_pct numeric,
  dough_final_temp_c numeric,
  fermentation jsonb NOT NULL DEFAULT '[]'::jsonb,
  portion_weight_g numeric,
  portion_count integer,
  baked_total_g numeric,
  baked_per_piece_g numeric,
  ingredients jsonb NOT NULL DEFAULT '[]'::jsonb,
  steps jsonb NOT NULL DEFAULT '[]'::jsonb,
  baking jsonb,
  photos jsonb NOT NULL DEFAULT '[]'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS recipes_user_family_idx ON recipes (user_id, family_id);

ALTER TABLE recipes ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, UPDATE, DELETE ON recipes TO authenticated;

DROP POLICY IF EXISTS "select_own_recipes" ON recipes;
CREATE POLICY "select_own_recipes" ON recipes
FOR SELECT TO authenticated
USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "insert_own_recipes" ON recipes;
CREATE POLICY "insert_own_recipes" ON recipes
FOR INSERT TO authenticated
WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "update_own_recipes" ON recipes;
CREATE POLICY "update_own_recipes" ON recipes
FOR UPDATE TO authenticated
USING (auth.uid() = user_id)
WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "delete_own_recipes" ON recipes;
CREATE POLICY "delete_own_recipes" ON recipes
FOR DELETE TO authenticated
USING (auth.uid() = user_id);