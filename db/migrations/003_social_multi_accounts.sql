-- NUSATEK 77 Social Publishing: multi-account registry.
-- This migration stores account labels only. OAuth credentials/tokens are not stored here.
CREATE TABLE IF NOT EXISTS social_accounts (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  platform text NOT NULL CHECK (platform IN ('instagram','facebook','tiktok','youtube','linkedin','x')),
  account_name text NOT NULL CHECK (char_length(account_name) BETWEEN 1 AND 100),
  account_handle text NOT NULL CHECK (char_length(account_handle) BETWEEN 1 AND 150),
  connection_status text NOT NULL DEFAULT 'not_connected'
    CHECK (connection_status IN ('not_connected','pending_oauth','connected','error')),
  provider_account_id text,
  connected_at timestamptz,
  last_error text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (platform, account_handle)
);
CREATE INDEX IF NOT EXISTS social_accounts_platform_idx
  ON social_accounts(platform, created_at DESC);
