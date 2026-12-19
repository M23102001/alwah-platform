-- Migration 0007: D1 fallback storage for PDFs and certificate images when R2 is not yet enabled
CREATE TABLE IF NOT EXISTS media_blobs (
  key TEXT PRIMARY KEY,
  content_type TEXT NOT NULL,
  data_base64 TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now'))
);
