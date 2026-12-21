-- One active task per official marketplace. No contacts, cookies or credentials.
CREATE TABLE IF NOT EXISTS supplier_runs (
  project_id INTEGER NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  site TEXT NOT NULL CHECK(site IN ('ec21','exporthub')),
  revision TEXT NOT NULL UNIQUE,
  watch TEXT NOT NULL,
  mode TEXT NOT NULL CHECK(mode IN ('register','login','product')),
  phase TEXT NOT NULL,
  expires TEXT NOT NULL,
  updated TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  task_id INTEGER REFERENCES tasks(id),
  PRIMARY KEY(project_id,site)
);
CREATE TRIGGER IF NOT EXISTS supplier_pause AFTER UPDATE OF enabled ON factory_watch
WHEN NEW.enabled=0 BEGIN
  UPDATE supplier_runs SET phase='stopped',expires=CURRENT_TIMESTAMP WHERE project_id=NEW.project_id AND task_id IS NULL;
END;
