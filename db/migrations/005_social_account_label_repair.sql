-- NUSATEK 77 Social Manager schema repair.
-- Additive and idempotent: preserves existing accounts, posts, and agent skill memory.
ALTER TABLE social_accounts ADD COLUMN IF NOT EXISTS account_label text;
UPDATE social_accounts
SET account_label = 'Akun #' || id::text
WHERE account_label IS NULL OR btrim(account_label) = '';
ALTER TABLE social_accounts ALTER COLUMN account_label SET NOT NULL;
ALTER TABLE social_accounts ALTER COLUMN account_label SET DEFAULT 'Akun';
