-- Marga database schema (P1)
-- Matches Resources/HLT-AG-27_schema.md section 9 exactly.
-- No documents, names, Aadhaar numbers, or user accounts are stored here.

CREATE TABLE IF NOT EXISTS saved_answers (
  key TEXT PRIMARY KEY,
  answer JSONB NOT NULL,
  made_on DATE NOT NULL
);

CREATE TABLE IF NOT EXISTS daily_counts (
  day DATE NOT NULL,
  visitor_id TEXT NOT NULL,
  what TEXT NOT NULL CHECK (what IN ('ai', 'reminder')),
  count INTEGER NOT NULL CHECK (count >= 0),
  PRIMARY KEY (day, visitor_id, what)
);

CREATE TABLE IF NOT EXISTS reminders (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  stop_code TEXT NOT NULL,
  channel TEXT NOT NULL CHECK (channel IN ('email', 'sms', 'whatsapp')),
  contact TEXT NOT NULL,
  lang TEXT NOT NULL,
  paper TEXT NOT NULL,
  last_safe_day DATE NOT NULL,
  send_on DATE NOT NULL,
  sent_on DATE
);

CREATE INDEX IF NOT EXISTS idx_reminders_stop_code
  ON reminders (stop_code);

CREATE INDEX IF NOT EXISTS idx_reminders_due
  ON reminders (send_on, last_safe_day)
  WHERE sent_on IS NULL;

CREATE TABLE IF NOT EXISTS rule_checks (
  rule TEXT NOT NULL,
  checked_on DATE NOT NULL,
  result TEXT NOT NULL CHECK (result IN ('same', 'different', 'missing', 'page_closed')),
  new_line TEXT,
  PRIMARY KEY (rule, checked_on)
);
