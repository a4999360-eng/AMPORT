CREATE TABLE IF NOT EXISTS push_subscriptions (
  id TEXT PRIMARY KEY,
  endpoint TEXT NOT NULL UNIQUE,
  p256dh TEXT NOT NULL,
  auth TEXT NOT NULL,
  user_agent TEXT DEFAULT '',
  active INTEGER NOT NULL DEFAULT 1,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS abandoned_carts (
  id TEXT PRIMARY KEY,
  session_key TEXT NOT NULL,
  token_nonce TEXT NOT NULL,
  customer_name TEXT NOT NULL,
  customer_phone TEXT NOT NULL,
  cart_json TEXT NOT NULL,
  coupon_code TEXT DEFAULT '',
  currency TEXT NOT NULL DEFAULT 'EGP',
  total_egp REAL NOT NULL DEFAULT 0,
  total_usd REAL NOT NULL DEFAULT 0,
  consent_given INTEGER NOT NULL DEFAULT 0,
  consent_at INTEGER NOT NULL,
  push_sub_id TEXT,
  status TEXT NOT NULL DEFAULT 'pending',
  remind_at INTEGER NOT NULL,
  owner_alerted_at INTEGER,
  reminded_at INTEGER,
  completed_at INTEGER,
  expires_at INTEGER NOT NULL,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_abandoned_due ON abandoned_carts(status, remind_at);
CREATE INDEX IF NOT EXISTS idx_abandoned_phone ON abandoned_carts(customer_phone, status);
CREATE INDEX IF NOT EXISTS idx_abandoned_created ON abandoned_carts(created_at DESC);

CREATE TABLE IF NOT EXISTS orders (
  id TEXT PRIMARY KEY,
  draft_id TEXT,
  customer_name TEXT NOT NULL,
  customer_phone TEXT NOT NULL,
  customer_email TEXT DEFAULT '',
  gov_code TEXT NOT NULL,
  gov_ar TEXT NOT NULL,
  city TEXT NOT NULL,
  address TEXT NOT NULL,
  notes TEXT DEFAULT '',
  payment_method TEXT NOT NULL,
  items_json TEXT NOT NULL,
  coupon_code TEXT DEFAULT '',
  currency TEXT NOT NULL DEFAULT 'EGP',
  subtotal_display TEXT NOT NULL,
  discount_display TEXT NOT NULL,
  shipping_display TEXT NOT NULL,
  total_display TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'New',
  created_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_orders_created ON orders(created_at DESC);

CREATE TABLE IF NOT EXISTS owner_push_subscriptions (
  id TEXT PRIMARY KEY,
  endpoint TEXT NOT NULL UNIQUE,
  p256dh TEXT NOT NULL,
  auth TEXT NOT NULL,
  user_agent TEXT DEFAULT '',
  active INTEGER NOT NULL DEFAULT 1,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);
