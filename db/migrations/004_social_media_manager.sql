-- Social Media Manager foundation. Additive only: preserve all existing NUSATEK data and skill memory.
CREATE TABLE IF NOT EXISTS social_settings (
  id integer PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  timezone text NOT NULL DEFAULT 'Asia/Makassar',
  schedule_mode text NOT NULL DEFAULT 'recommended' CHECK (schedule_mode IN ('recommended','fixed')),
  posts_per_day integer NOT NULL DEFAULT 2 CHECK (posts_per_day BETWEEN 1 AND 6),
  schedule_times text[] NOT NULL DEFAULT ARRAY['08:00','19:00']::text[],
  auto_adjust_by_performance boolean NOT NULL DEFAULT true,
  skip_if_not_ready boolean NOT NULL DEFAULT true,
  owner_reports boolean NOT NULL DEFAULT true,
  emergency_stop boolean NOT NULL DEFAULT false,
  approved_categories text[] NOT NULL DEFAULT ARRAY['education','general','brand','engagement']::text[],
  updated_at timestamptz NOT NULL DEFAULT now()
);
INSERT INTO social_settings(id) VALUES (1) ON CONFLICT (id) DO NOTHING;
CREATE TABLE IF NOT EXISTS social_accounts (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  platform text NOT NULL CHECK (platform IN ('instagram','facebook','tiktok','youtube','whatsapp_business','linkedin','x')),
  account_label text NOT NULL CHECK (char_length(account_label) BETWEEN 1 AND 100),
  account_scope text NOT NULL DEFAULT 'company' CHECK (account_scope IN ('personal','company','business_unit')),
  business_unit text NOT NULL DEFAULT '',
  handle text NOT NULL DEFAULT '',
  external_account_id text,
  connection_status text NOT NULL DEFAULT 'not_connected' CHECK (connection_status IN ('not_connected','pending_oauth','connected','error','disabled')),
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS social_accounts_platform_idx ON social_accounts(platform, active, created_at DESC);
CREATE TABLE IF NOT EXISTS social_posts (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  account_id bigint REFERENCES social_accounts(id) ON DELETE SET NULL,
  title text NOT NULL DEFAULT '',
  content text NOT NULL CHECK (char_length(content) BETWEEN 1 AND 10000),
  content_category text NOT NULL DEFAULT 'general' CHECK (content_category IN ('education','general','brand','engagement','promotion','official','sensitive','personal')),
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','awaiting_approval','scheduled','publishing','published','failed','cancelled')),
  scheduled_at timestamptz,
  approved_by_owner boolean NOT NULL DEFAULT false,
  approved_at timestamptz,
  platform_post_id text,
  published_at timestamptz,
  last_error text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS social_posts_schedule_idx ON social_posts(status, scheduled_at);
CREATE INDEX IF NOT EXISTS social_posts_account_idx ON social_posts(account_id, created_at DESC);
CREATE TABLE IF NOT EXISTS social_publish_logs (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  post_id bigint REFERENCES social_posts(id) ON DELETE SET NULL,
  platform text NOT NULL DEFAULT '',
  outcome text NOT NULL,
  detail text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);
