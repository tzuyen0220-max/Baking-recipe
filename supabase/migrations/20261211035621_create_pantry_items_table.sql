/*
# Create pantry_items table (ingredient library)

1. New Tables
- `pantry_items`: user-maintained ingredient library used to auto-fill recipe ingredient rows.
- `id` (uuid, primary key, default gen_random_uuid())
- `user_id` (uuid, not null, default auth.uid(), references auth.users on delete cascade)
- `name` (text, not null) — ingredient name, e.g. 山茶花高筋麵粉
- `purchase_weight_g` (numeric) — package weight in grams
- `purchase_price` (numeric) — package price in TWD
- `hydration_pct` (numeric) — default water content %, e.g. flour 0, water 100, milk 87
- `is_flour_base` (boolean, not null, default false) — default flour-base checkbox
- `created_at` (timestamptz)

2. Security
- Enable RLS on `pantry_items`.
- Grant SELECT / INSERT / UPDATE / DELETE to `authenticated` only.
- Owner-scoped policies: auth.uid() = user_id.
*/

CREATE TABLE IF NOT EXISTS pantry_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  name text NOT NULL,
  purchase_weight_g numeric,
  purchase_price numeric,
  hydration_pct numeric,
  is_flour_base boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS pantry_items_user_idx ON pantry_items (user_id);

ALTER TABLE pantry_items ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, UPDATE, DELETE ON pantry_items TO authenticated;

DROP POLICY IF EXISTS "select_own_pantry_items" ON pantry_items;
CREATE POLICY "select_own_pantry_items" ON pantry_items
FOR SELECT TO authenticated
USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "insert_own_pantry_items" ON pantry_items;
CREATE POLICY "insert_own_pantry_items" ON pantry_items
FOR INSERT TO authenticated
WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "update_own_pantry_items" ON pantry_items;
CREATE POLICY "update_own_pantry_items" ON pantry_items
FOR UPDATE TO authenticated
USING (auth.uid() = user_id)
WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "delete_own_pantry_items" ON pantry_items;
CREATE POLICY "delete_own_pantry_items" ON pantry_items
FOR DELETE TO authenticated
USING (auth.uid() = user_id);