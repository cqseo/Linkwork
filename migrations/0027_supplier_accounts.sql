-- Public contact evidence is separate from platform credentials and live sessions.
CREATE TABLE IF NOT EXISTS supplier_setup (
 project_id INTEGER PRIMARY KEY REFERENCES projects(id) ON DELETE CASCADE,
 watch TEXT NOT NULL, checked TEXT, next_check TEXT DEFAULT CURRENT_TIMESTAMP,
 brand TEXT, mobile TEXT, email TEXT,
 company TEXT, contact TEXT, title TEXT,
 permission TEXT CHECK(permission IN ('both-v1') OR permission IS NULL),
 approved_at TEXT
);
CREATE TABLE IF NOT EXISTS supplier_accounts (
 project_id INTEGER NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
 site TEXT NOT NULL CHECK(site IN ('ec21','exporthub')),
 revision TEXT NOT NULL UNIQUE, box TEXT NOT NULL,
 status TEXT NOT NULL DEFAULT 'prepared' CHECK(status IN ('prepared','verified','conflict')),
 created TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 PRIMARY KEY(project_id,site)
);
CREATE TRIGGER IF NOT EXISTS supplier_clear_grant AFTER UPDATE OF enabled,revision ON factory_watch
 WHEN NEW.enabled=0 OR NEW.revision<>OLD.revision BEGIN
 UPDATE supplier_setup SET permission=NULL,contact=NULL,title=NULL,company=NULL WHERE project_id=NEW.project_id;
END;
