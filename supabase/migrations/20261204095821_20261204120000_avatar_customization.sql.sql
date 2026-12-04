/*
# Avatar customization (Loja de Avatar)

1. New Tables
- `avatar_configs`: one row per student storing the currently equipped avatar look.
  - `user_id` (uuid, primary key, defaults to the authenticated user, references auth.users on delete cascade)
  - `config` (jsonb, default '{}'): equipped item ids, e.g. {"hat": "crown", "color": "blue", "frame": "gold"}
  - `created_at` (timestamptz, default now())

2. Modified Tables
- None. Purchases of shop items continue to be recorded in the existing `shop_purchases` table (item_id text),
  which the avatar shop reuses to know which paid customizations a student already owns.

3. Security
- Enable RLS on `avatar_configs`.
- Grant SELECT/INSERT/UPDATE/DELETE to `authenticated` only (the app requires sign-in).
- Owner-scoped policies: each authenticated user can read and manage only their own avatar config row
  (auth.uid() = user_id). The owner column defaults to auth.uid() so inserts that omit user_id succeed.

4. Notes
- The customization catalog itself (item ids, names, costs, premium flags) lives in the frontend code,
  so no catalog table is needed. Only equipped state is persisted per user.
- Free items need no purchase record; premium-gated items are validated against
  `student_profiles.is_premium` by the frontend before offering them.
*/

CREATE TABLE IF NOT EXISTS avatar_configs (
  user_id uuid PRIMARY KEY DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  config jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE avatar_configs ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, UPDATE, DELETE ON avatar_configs TO authenticated;

DROP POLICY IF EXISTS "Users can view own avatar config" ON avatar_configs;
CREATE POLICY "Users can view own avatar config"
ON avatar_configs FOR SELECT
TO authenticated
USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can insert own avatar config" ON avatar_configs;
CREATE POLICY "Users can insert own avatar config"
ON avatar_configs FOR INSERT
TO authenticated
WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can update own avatar config" ON avatar_configs;
CREATE POLICY "Users can update own avatar config"
ON avatar_configs FOR UPDATE
TO authenticated
USING (auth.uid() = user_id)
WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can delete own avatar config" ON avatar_configs;
CREATE POLICY "Users can delete own avatar config"
ON avatar_configs FOR DELETE
TO authenticated
USING (auth.uid() = user_id);
