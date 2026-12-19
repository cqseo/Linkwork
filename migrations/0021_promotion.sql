-- Only a confirmed project grant creates a row. Directory fields are sealed.
CREATE TABLE IF NOT EXISTS promotion_plans (
 project_id INTEGER PRIMARY KEY REFERENCES projects(id) ON DELETE CASCADE,
 revision TEXT UNIQUE NOT NULL,
 target TEXT NOT NULL,
 daily INTEGER NOT NULL CHECK(daily BETWEEN 1 AND 5),
 entries TEXT NOT NULL,
 payload TEXT NOT NULL,
 created TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS promotion_log (
 reservation TEXT PRIMARY KEY,
 project_id INTEGER NOT NULL REFERENCES projects(id),
 revision TEXT NOT NULL,
 entry TEXT NOT NULL,
 day TEXT NOT NULL DEFAULT (date('now','+8 hours')),
 kind TEXT NOT NULL CHECK(kind IN ('attempt','existing','blocked')),
 detail TEXT NOT NULL DEFAULT '',
 task_id INTEGER REFERENCES tasks(id),
 created TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 UNIQUE(project_id,revision,entry)
);
CREATE INDEX IF NOT EXISTS promotion_daily ON promotion_log(project_id,day,kind);
CREATE TRIGGER IF NOT EXISTS revoke_promotion AFTER UPDATE OF enabled ON project_automation
WHEN NEW.enabled=0
BEGIN
 DELETE FROM promotion_plans WHERE project_id=NEW.project_id;
END;
