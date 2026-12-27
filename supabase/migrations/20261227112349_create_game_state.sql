/*
# Create game_state table (single-tenant save slot)

1. New Tables
- `game_state`
  - `id` (integer, primary key, always 1 — the single save slot for this prototype)
  - `data` (jsonb, not null — the full serialized game state: faction, commander name, resources, buildings, reports)
  - `updated_at` (timestamptz, not null, default now())

2. Security
- Enable RLS on `game_state`.
- Grant SELECT, INSERT, UPDATE to `anon` + `authenticated` — this prototype has no sign-in,
  so the browser always talks to the Data API as `anon`.
- Policies allow full CRUD scoped to the single row because the data is intentionally
  shared/single-slot for this local prototype.
*/

CREATE TABLE IF NOT EXISTS game_state (
  id integer PRIMARY KEY,
  data jsonb NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE game_state ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, UPDATE ON game_state TO anon, authenticated;

DROP POLICY IF EXISTS "game_state_select" ON game_state;
CREATE POLICY "game_state_select" ON game_state
FOR SELECT TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "game_state_insert" ON game_state;
CREATE POLICY "game_state_insert" ON game_state
FOR INSERT TO anon, authenticated WITH CHECK (true);

DROP POLICY IF EXISTS "game_state_update" ON game_state;
CREATE POLICY "game_state_update" ON game_state
FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);
