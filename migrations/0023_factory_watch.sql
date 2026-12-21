-- Account-wide, shared by scheduled jobs and the workbench.
CREATE TABLE IF NOT EXISTS browser_gate (
 id INTEGER PRIMARY KEY CHECK(id=1),
 until_at TEXT NOT NULL,
 limited INTEGER NOT NULL DEFAULT 0,
 last_limit TEXT
);
INSERT OR IGNORE INTO browser_gate(id,until_at) VALUES(1,'2000-01-01');
CREATE TABLE IF NOT EXISTS factory_watch (
 project_id INTEGER PRIMARY KEY REFERENCES projects(id) ON DELETE CASCADE,
 target TEXT NOT NULL,
 revision TEXT NOT NULL UNIQUE,
 enabled INTEGER NOT NULL DEFAULT 0,
 seo_terms TEXT,
 daily INTEGER NOT NULL DEFAULT 1 CHECK(daily BETWEEN 1 AND 5),
 checked TEXT,
 next_scan TEXT,
 snapshot TEXT NOT NULL DEFAULT '{}'
);
CREATE TRIGGER IF NOT EXISTS factory_pause AFTER UPDATE OF enabled ON project_automation
 WHEN NEW.enabled=0 BEGIN
 UPDATE factory_watch SET enabled=0,seo_terms=NULL WHERE project_id=NEW.project_id;
END;
