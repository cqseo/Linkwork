CREATE TABLE IF NOT EXISTS execution_plans (
 task_id INTEGER PRIMARY KEY REFERENCES tasks(id),
 draft_json TEXT NOT NULL DEFAULT '{}',
 recipe_json TEXT NOT NULL DEFAULT '{}',
 preview_json TEXT NOT NULL DEFAULT '{}',
 preview_at TEXT,
 attempt_at TEXT,
 outcome_json TEXT NOT NULL DEFAULT '{}',
 updated TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
