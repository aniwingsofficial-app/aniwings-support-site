CREATE TABLE IF NOT EXISTS supporters (
  payment_id TEXT PRIMARY KEY,
  order_id TEXT,
  name TEXT NOT NULL,
  github TEXT NOT NULL DEFAULT '',
  currency TEXT NOT NULL CHECK (currency IN ('INR', 'USD')),
  amount INTEGER NOT NULL CHECK (amount > 0),
  note TEXT NOT NULL DEFAULT '',
  created_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_supporters_created_at
  ON supporters (created_at DESC);
