-- AI platform: multi-provider registry, model catalogue, routing, failover and usage.

CREATE TABLE IF NOT EXISTS ai_providers (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  slug TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  provider_name TEXT NOT NULL,
  description TEXT,
  provider_type TEXT NOT NULL DEFAULT 'cloud',
  protocol TEXT NOT NULL DEFAULT 'openai',
  category TEXT NOT NULL DEFAULT 'general',
  status TEXT NOT NULL DEFAULT 'active',
  is_default INTEGER NOT NULL DEFAULT 0,
  display_order INTEGER NOT NULL DEFAULT 100,
  base_url TEXT NOT NULL,
  endpoints_json TEXT NOT NULL DEFAULT '{}',
  headers_json TEXT NOT NULL DEFAULT '{}',
  organization_id TEXT,
  project_id TEXT,
  timeout_ms INTEGER NOT NULL DEFAULT 45000,
  max_retries INTEGER NOT NULL DEFAULT 2,
  rate_limit_rpm INTEGER,
  extra_json TEXT NOT NULL DEFAULT '{}',
  last_test_at TEXT,
  last_test_ok INTEGER,
  last_test_error TEXT,
  last_test_latency_ms INTEGER,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS ai_provider_secrets (
  provider_id INTEGER PRIMARY KEY,
  ciphertext TEXT NOT NULL,
  iv TEXT NOT NULL,
  key_version TEXT NOT NULL DEFAULT 'v1',
  fingerprint TEXT,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (provider_id) REFERENCES ai_providers(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS ai_models (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  provider_id INTEGER NOT NULL,
  model_id TEXT NOT NULL,
  display_name TEXT,
  description TEXT,
  context_window INTEGER,
  max_output_tokens INTEGER,
  capabilities_json TEXT NOT NULL DEFAULT '[]',
  pricing_input REAL,
  pricing_output REAL,
  pricing_cached REAL,
  currency TEXT NOT NULL DEFAULT 'USD',
  pricing_unit TEXT NOT NULL DEFAULT 'per_1m_tokens',
  pricing_source TEXT NOT NULL DEFAULT 'none',
  price_status TEXT NOT NULL DEFAULT 'unknown',
  pricing_updated_at TEXT,
  status TEXT NOT NULL DEFAULT 'new',
  is_enabled INTEGER NOT NULL DEFAULT 1,
  is_favorite INTEGER NOT NULL DEFAULT 0,
  is_default INTEGER NOT NULL DEFAULT 0,
  last_tested_at TEXT,
  last_test_ok INTEGER,
  last_test_error TEXT,
  last_latency_ms INTEGER,
  success_count INTEGER NOT NULL DEFAULT 0,
  failure_count INTEGER NOT NULL DEFAULT 0,
  raw_json TEXT NOT NULL DEFAULT '{}',
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE (provider_id, model_id),
  FOREIGN KEY (provider_id) REFERENCES ai_providers(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_ai_models_provider ON ai_models(provider_id);
CREATE INDEX IF NOT EXISTS idx_ai_models_price ON ai_models(price_status);

CREATE TABLE IF NOT EXISTS ai_discovery_logs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  provider_id INTEGER NOT NULL,
  status TEXT NOT NULL,
  discovered_count INTEGER NOT NULL DEFAULT 0,
  added_count INTEGER NOT NULL DEFAULT 0,
  updated_count INTEGER NOT NULL DEFAULT 0,
  unavailable_count INTEGER NOT NULL DEFAULT 0,
  message TEXT,
  started_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  finished_at TEXT,
  FOREIGN KEY (provider_id) REFERENCES ai_providers(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS ai_provider_health (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  provider_id INTEGER NOT NULL,
  model_id TEXT NOT NULL DEFAULT '*',
  state TEXT NOT NULL DEFAULT 'closed',
  consecutive_failures INTEGER NOT NULL DEFAULT 0,
  opened_at TEXT,
  next_probe_at TEXT,
  last_error TEXT,
  last_failure_type TEXT,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE (provider_id, model_id),
  FOREIGN KEY (provider_id) REFERENCES ai_providers(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS ai_usage_logs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER,
  conversation_id TEXT,
  provider_id INTEGER,
  model_id TEXT,
  task_type TEXT,
  mode TEXT,
  prompt_tokens INTEGER NOT NULL DEFAULT 0,
  completion_tokens INTEGER NOT NULL DEFAULT 0,
  total_tokens INTEGER NOT NULL DEFAULT 0,
  cost_estimate REAL,
  currency TEXT NOT NULL DEFAULT 'USD',
  latency_ms INTEGER,
  status TEXT NOT NULL DEFAULT 'ok',
  failover_count INTEGER NOT NULL DEFAULT 0,
  error_code TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_ai_usage_created ON ai_usage_logs(created_at);
CREATE INDEX IF NOT EXISTS idx_ai_usage_provider ON ai_usage_logs(provider_id);

CREATE TABLE IF NOT EXISTS ai_failover_logs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  conversation_id TEXT,
  user_id INTEGER,
  attempt INTEGER NOT NULL DEFAULT 1,
  from_provider_id INTEGER,
  from_model TEXT,
  to_provider_id INTEGER,
  to_model TEXT,
  failure_type TEXT NOT NULL,
  reason TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS ai_routing_policies (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  scope TEXT NOT NULL DEFAULT 'global',
  user_id INTEGER,
  mode TEXT NOT NULL DEFAULT 'auto',
  primary_provider_id INTEGER,
  primary_model TEXT,
  secondary_provider_id INTEGER,
  secondary_model TEXT,
  allowed_provider_ids TEXT NOT NULL DEFAULT '[]',
  disallowed_provider_ids TEXT NOT NULL DEFAULT '[]',
  task_models_json TEXT NOT NULL DEFAULT '{}',
  failover_enabled INTEGER NOT NULL DEFAULT 1,
  max_retries INTEGER NOT NULL DEFAULT 2,
  max_switches INTEGER NOT NULL DEFAULT 2,
  retry_delay_ms INTEGER NOT NULL DEFAULT 800,
  timeout_ms INTEGER NOT NULL DEFAULT 45000,
  max_cost_per_request REAL,
  monthly_budget REAL,
  prefer_latency INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE (scope, user_id)
);

CREATE TABLE IF NOT EXISTS ai_settings (
  key TEXT PRIMARY KEY,
  value_json TEXT NOT NULL DEFAULT '{}',
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

INSERT OR IGNORE INTO ai_routing_policies (scope, user_id, mode) VALUES ('global', NULL, 'auto');
