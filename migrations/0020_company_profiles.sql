-- Optional, project-scoped public copy. Not an account or a publication grant.
CREATE TABLE IF NOT EXISTS company_profiles (
 project_id INTEGER PRIMARY KEY REFERENCES projects(id) ON DELETE CASCADE,
 fields TEXT NOT NULL CHECK(json_valid(fields)),
 revision INTEGER NOT NULL DEFAULT 1,
 updated TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
