CREATE TABLE IF NOT EXISTS rate_limits (
  ip TEXT NOT NULL,
  bucket TEXT NOT NULL,
  window_start INTEGER NOT NULL,
  count INTEGER NOT NULL,
  PRIMARY KEY (ip, bucket, window_start)
);
CREATE TABLE IF NOT EXISTS reviews (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  handle TEXT NOT NULL,
  name TEXT NOT NULL,
  rating INTEGER NOT NULL,
  body TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending',
  created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS newsletter (
  email TEXT PRIMARY KEY,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS reviews_handle_status ON reviews (handle, status);
CREATE TABLE IF NOT EXISTS mod_auth (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  password_hash TEXT NOT NULL,
  salt TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS mod_sessions (
  token_hash TEXT PRIMARY KEY,
  expires_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS summaries (
  handle TEXT PRIMARY KEY,
  payload TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS stock_alerts (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  handle TEXT NOT NULL,
  email TEXT NOT NULL,
  created_at TEXT NOT NULL,
  UNIQUE(handle, email)
);
CREATE TABLE IF NOT EXISTS insights (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  kind TEXT NOT NULL,
  text TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS loyalty_settings (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  earn_rate REAL NOT NULL DEFAULT 1,
  signup_bonus INTEGER NOT NULL DEFAULT 50,
  review_bonus INTEGER NOT NULL DEFAULT 20,
  referral_bonus INTEGER NOT NULL DEFAULT 40,
  birthday_bonus INTEGER NOT NULL DEFAULT 30,
  daily_cap INTEGER NOT NULL DEFAULT 400,
  silver_spend REAL NOT NULL DEFAULT 500,
  gold_spend REAL NOT NULL DEFAULT 1500,
  silver_mult REAL NOT NULL DEFAULT 1.25,
  gold_mult REAL NOT NULL DEFAULT 1.5
);
INSERT OR IGNORE INTO loyalty_settings (id) VALUES (1);
CREATE TABLE IF NOT EXISTS loyalty_members (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  email TEXT NOT NULL UNIQUE,
  phone TEXT,
  birthday_month INTEGER,
  referral_code TEXT NOT NULL UNIQUE,
  referred_by INTEGER,
  verified_at TEXT,
  year_spend REAL NOT NULL DEFAULT 0,
  points INTEGER NOT NULL DEFAULT 0,
  pending INTEGER NOT NULL DEFAULT 0,
  birthday_year INTEGER,
  created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS loyalty_otp (
  email TEXT PRIMARY KEY,
  code_hash TEXT NOT NULL,
  expires_at INTEGER NOT NULL,
  attempts INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS loyalty_sessions (
  token_hash TEXT PRIMARY KEY,
  member_id INTEGER NOT NULL,
  expires_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS loyalty_ledger (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  member_id INTEGER NOT NULL,
  kind TEXT NOT NULL,
  points INTEGER NOT NULL,
  status TEXT NOT NULL,
  ref TEXT,
  reason TEXT,
  created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS loyalty_orders (
  order_id TEXT PRIMARY KEY,
  member_id INTEGER,
  email TEXT,
  subtotal REAL NOT NULL,
  status TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS loyalty_rewards (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  member_id INTEGER NOT NULL,
  points INTEGER NOT NULL,
  amount REAL NOT NULL,
  code TEXT,
  status TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS ziina_orders (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  order_ref TEXT NOT NULL UNIQUE,
  intent_id TEXT UNIQUE,
  status TEXT NOT NULL,
  fulfillment TEXT NOT NULL DEFAULT 'unfulfilled',
  customer_name TEXT NOT NULL,
  phone TEXT NOT NULL,
  email TEXT NOT NULL,
  emirate TEXT NOT NULL,
  address TEXT NOT NULL,
  note TEXT,
  items_json TEXT NOT NULL,
  subtotal REAL NOT NULL,
  shipping REAL NOT NULL,
  total REAL NOT NULL,
  amount_fils INTEGER NOT NULL,
  currency TEXT NOT NULL DEFAULT 'AED',
  test INTEGER NOT NULL DEFAULT 1,
  redirect_url TEXT,
  loyalty_awarded INTEGER NOT NULL DEFAULT 0,
  notify_channel TEXT,
  notify_detail TEXT,
  created_at TEXT NOT NULL,
  paid_at TEXT,
  shipped_at TEXT,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS ziina_orders_status ON ziina_orders (status, created_at);
