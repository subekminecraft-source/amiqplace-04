-- AmiQPlace — dane sklepów użytkownika (projekty, szablony, ustawienia)
-- Uruchom w Supabase → SQL Editor (ten sam projekt co auth-config.js)

CREATE TABLE IF NOT EXISTS user_shop_data (
  user_id             UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  projects            JSONB NOT NULL DEFAULT '[]'::jsonb,
  active_project_id   TEXT,
  deleted_projects    JSONB NOT NULL DEFAULT '[]'::jsonb,
  plan                TEXT NOT NULL DEFAULT 'trial',
  panel_prefs         JSONB NOT NULL DEFAULT '{}'::jsonb,
  store_notifications JSONB NOT NULL DEFAULT '[]'::jsonb,
  updated_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_user_shop_updated ON user_shop_data (updated_at DESC);

CREATE OR REPLACE FUNCTION user_shop_set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_user_shop_updated ON user_shop_data;
CREATE TRIGGER trg_user_shop_updated
  BEFORE UPDATE ON user_shop_data
  FOR EACH ROW EXECUTE FUNCTION user_shop_set_updated_at();

ALTER TABLE user_shop_data ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users read own shop data" ON user_shop_data;
CREATE POLICY "Users read own shop data"
  ON user_shop_data FOR SELECT
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users insert own shop data" ON user_shop_data;
CREATE POLICY "Users insert own shop data"
  ON user_shop_data FOR INSERT
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users update own shop data" ON user_shop_data;
CREATE POLICY "Users update own shop data"
  ON user_shop_data FOR UPDATE
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users delete own shop data" ON user_shop_data;
CREATE POLICY "Users delete own shop data"
  ON user_shop_data FOR DELETE
  USING (auth.uid() = user_id);
