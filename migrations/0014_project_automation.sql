-- A manual pass never enables scheduling. A short lease also covers manual runs.
CREATE TABLE IF NOT EXISTS project_automation (
 project_id INTEGER PRIMARY KEY REFERENCES projects(id) ON DELETE CASCADE,
 enabled INTEGER NOT NULL DEFAULT 0 CHECK(enabled IN (0,1)),
 next_run TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 audit_queue TEXT,
 claim TEXT,
 lease TEXT,
 last_run TEXT,
 last_trigger TEXT,
 summary TEXT NOT NULL DEFAULT '{}',
 next_followup TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS project_automation_due ON project_automation(enabled,next_run,project_id);
