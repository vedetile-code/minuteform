CREATE TABLE IF NOT EXISTS accounts (
  id TEXT PRIMARY KEY, email TEXT, company TEXT, plan TEXT NOT NULL DEFAULT 'free', status TEXT NOT NULL DEFAULT 'active',
  key_hash TEXT UNIQUE, key_prefix TEXT, stripe_customer TEXT, stripe_subscription TEXT,
  usage_month TEXT, usage_count INTEGER NOT NULL DEFAULT 0, created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS idx_acc_sub ON accounts(stripe_subscription);
CREATE INDEX IF NOT EXISTS idx_acc_cus ON accounts(stripe_customer);
CREATE TABLE IF NOT EXISTS claims (
  token_hash TEXT PRIMARY KEY, plan TEXT NOT NULL, account_id TEXT, upgrade INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL, fulfilled_at INTEGER, redeemed_at INTEGER);
CREATE TABLE IF NOT EXISTS forms (
  id TEXT PRIMARY KEY, public_id TEXT UNIQUE NOT NULL, account_id TEXT NOT NULL, name TEXT NOT NULL,
  redirect_url TEXT, notify_json TEXT NOT NULL DEFAULT '[]', ntfy_topic TEXT, signing_secret TEXT NOT NULL,
  retention_days INTEGER NOT NULL DEFAULT 30, allowed_origins TEXT, reply_message TEXT, enabled INTEGER NOT NULL DEFAULT 1,
  created_at INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS idx_forms_acc ON forms(account_id);
CREATE TABLE IF NOT EXISTS submissions (
  id TEXT PRIMARY KEY, form_id TEXT NOT NULL, account_id TEXT NOT NULL, created_at INTEGER NOT NULL,
  data_json TEXT NOT NULL, ip_hash TEXT, origin TEXT, notified INTEGER NOT NULL DEFAULT 0);
CREATE INDEX IF NOT EXISTS idx_sub_form ON submissions(form_id, created_at);
CREATE TABLE IF NOT EXISTS stripe_events (id TEXT PRIMARY KEY, type TEXT, received_at INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS audit (id INTEGER PRIMARY KEY AUTOINCREMENT, account_id TEXT, at INTEGER NOT NULL, action TEXT NOT NULL, detail TEXT);
CREATE INDEX IF NOT EXISTS idx_audit_acc ON audit(account_id, at);
CREATE TABLE IF NOT EXISTS rate (k TEXT PRIMARY KEY, n INTEGER NOT NULL, reset_at INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS deliveries (id INTEGER PRIMARY KEY AUTOINCREMENT, submission_id TEXT, target TEXT, status INTEGER, at INTEGER NOT NULL);
