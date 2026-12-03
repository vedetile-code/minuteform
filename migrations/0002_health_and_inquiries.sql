-- Health-check snapshots (public status page; no PII) and enterprise contact form.
CREATE TABLE IF NOT EXISTS health_checks (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  at INTEGER NOT NULL,
  ok INTEGER NOT NULL,
  api TEXT NOT NULL,
  database TEXT NOT NULL,
  payments TEXT NOT NULL,
  db_ms INTEGER,
  source TEXT,
  detail TEXT
);
CREATE INDEX IF NOT EXISTS idx_health_at ON health_checks(at);
CREATE TABLE IF NOT EXISTS enterprise_inquiries (
  id TEXT PRIMARY KEY,
  at INTEGER NOT NULL,
  name TEXT,
  email TEXT,
  company TEXT,
  message TEXT,
  status TEXT NOT NULL DEFAULT 'new'
);
CREATE INDEX IF NOT EXISTS idx_inq_status ON enterprise_inquiries(status, at);
