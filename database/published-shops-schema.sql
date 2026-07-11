-- AmiQPlace — publiczne sklepy (hosting) + własne domeny
-- Uruchom w Supabase → SQL Editor (ten sam projekt co auth-config.js)
-- Wymaga wcześniej: database/user-shop-schema.sql

CREATE TABLE IF NOT EXISTS published_shops (
  slug           TEXT PRIMARY KEY,
  project_id     TEXT NOT NULL,
  user_id        UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  store_name     TEXT NOT NULL,
  status         TEXT NOT NULL DEFAULT 'published' CHECK (status IN ('published', 'draft')),
  published_at   TIMESTAMPTZ,
  storefront     JSONB NOT NULL,
  seo            JSONB NOT NULL DEFAULT '{}'::jsonb,
  updated_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, project_id)
);

CREATE INDEX IF NOT EXISTS idx_published_shops_user ON published_shops (user_id);
CREATE INDEX IF NOT EXISTS idx_published_shops_status ON published_shops (status);

CREATE TABLE IF NOT EXISTS shop_custom_domains (
  hostname            TEXT PRIMARY KEY,
  shop_slug           TEXT NOT NULL REFERENCES published_shops(slug) ON DELETE CASCADE,
  user_id             UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  status              TEXT NOT NULL DEFAULT 'pending_dns'
                        CHECK (status IN ('pending_dns', 'verifying', 'active', 'error', 'not_connected')),
  verification_token  TEXT,
  ssl_status          TEXT DEFAULT 'none',
  primary_domain      BOOLEAN DEFAULT true,
  www_redirect        BOOLEAN DEFAULT true,
  dns_records         JSONB NOT NULL DEFAULT '[]'::jsonb,
  connected_at        TIMESTAMPTZ,
  last_checked_at     TIMESTAMPTZ,
  error_message       TEXT,
  updated_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_shop_domains_slug ON shop_custom_domains (shop_slug);
CREATE INDEX IF NOT EXISTS idx_shop_domains_status ON shop_custom_domains (status);

CREATE OR REPLACE FUNCTION published_shops_set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_published_shops_updated ON published_shops;
CREATE TRIGGER trg_published_shops_updated
  BEFORE UPDATE ON published_shops
  FOR EACH ROW EXECUTE FUNCTION published_shops_set_updated_at();

DROP TRIGGER IF EXISTS trg_shop_domains_updated ON shop_custom_domains;
CREATE TRIGGER trg_shop_domains_updated
  BEFORE UPDATE ON shop_custom_domains
  FOR EACH ROW EXECUTE FUNCTION published_shops_set_updated_at();

ALTER TABLE published_shops ENABLE ROW LEVEL SECURITY;
ALTER TABLE shop_custom_domains ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public read published shops" ON published_shops;
CREATE POLICY "Public read published shops"
  ON published_shops FOR SELECT
  USING (status = 'published');

DROP POLICY IF EXISTS "Owner insert published shops" ON published_shops;
CREATE POLICY "Owner insert published shops"
  ON published_shops FOR INSERT
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Owner update published shops" ON published_shops;
CREATE POLICY "Owner update published shops"
  ON published_shops FOR UPDATE
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Owner delete published shops" ON published_shops;
CREATE POLICY "Owner delete published shops"
  ON published_shops FOR DELETE
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Public read active custom domains" ON shop_custom_domains;
CREATE POLICY "Public read active custom domains"
  ON shop_custom_domains FOR SELECT
  USING (status = 'active');

DROP POLICY IF EXISTS "Owner manage custom domains" ON shop_custom_domains;
CREATE POLICY "Owner manage custom domains"
  ON shop_custom_domains FOR ALL
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);
