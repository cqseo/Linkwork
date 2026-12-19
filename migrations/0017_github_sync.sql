-- Shared, read-only candidate pool. No triggers into projects or channel checks.
CREATE TABLE IF NOT EXISTS github_sync (
  id INTEGER PRIMARY KEY CHECK (id=1),
  enabled INTEGER NOT NULL DEFAULT 0 CHECK (enabled IN (0,1)),
  claim TEXT, lease TEXT, next_run TEXT, attempted TEXT, synced TEXT,
  error TEXT, revision TEXT, sources TEXT NOT NULL DEFAULT '[]',
  snapshot TEXT NOT NULL DEFAULT '[]'
);
INSERT OR IGNORE INTO github_sync(id) VALUES(1);
