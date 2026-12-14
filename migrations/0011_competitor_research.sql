-- Each run fixes the peer set. The browser can pause or resume after any batch.
CREATE TABLE IF NOT EXISTS competitor_runs (
  id TEXT PRIMARY KEY,
  project_id INTEGER NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  peers TEXT NOT NULL,
  summary TEXT NOT NULL,
  created TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_peer_runs ON competitor_runs(project_id,created DESC);
CREATE TABLE IF NOT EXISTS competitor_pages (
  id INTEGER PRIMARY KEY,
  run_id TEXT NOT NULL REFERENCES competitor_runs(id) ON DELETE CASCADE,
  source_url TEXT NOT NULL,
  state TEXT NOT NULL DEFAULT 'queued' CHECK(state IN ('queued','reading','found','absent','failed','excluded')),
  claim TEXT, lease TEXT, checked TEXT, evidence TEXT NOT NULL DEFAULT '{}',
  UNIQUE(run_id,source_url)
);
CREATE INDEX IF NOT EXISTS idx_peer_pages ON competitor_pages(run_id,state,id);
