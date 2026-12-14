-- One public check per URL. Lead attribution and dismissal stay per project.
CREATE TABLE IF NOT EXISTS channel_checks (
 url TEXT PRIMARY KEY,
 state TEXT NOT NULL DEFAULT 'queued',
 score INTEGER,
 facts TEXT NOT NULL DEFAULT '[]',
 checked TEXT,
 due TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 paused INTEGER NOT NULL DEFAULT 0,
 claim TEXT, lease TEXT
);
CREATE INDEX IF NOT EXISTS checks_due ON channel_checks(paused,due,url);
CREATE TABLE IF NOT EXISTS channel_leads (
 project_id INTEGER NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
 url TEXT NOT NULL,
 name TEXT NOT NULL, category TEXT NOT NULL, origin TEXT NOT NULL, source_url TEXT NOT NULL,
 dismissed INTEGER NOT NULL DEFAULT 0,
 created TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 PRIMARY KEY(project_id,url)
);
CREATE INDEX IF NOT EXISTS leads_url ON channel_leads(url,dismissed);
CREATE TABLE IF NOT EXISTS channel_schedule (
 project_id INTEGER PRIMARY KEY REFERENCES projects(id) ON DELETE CASCADE,
 topic TEXT NOT NULL,
 enabled INTEGER NOT NULL DEFAULT 0,
 next_search TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 summary TEXT NOT NULL DEFAULT ''
);
CREATE TABLE IF NOT EXISTS channel_settings (id INTEGER PRIMARY KEY, enabled INTEGER NOT NULL DEFAULT 0);
INSERT OR IGNORE INTO channel_settings(id) VALUES(1);
INSERT OR IGNORE INTO channel_checks(url) SELECT url FROM catalog;
CREATE TRIGGER IF NOT EXISTS check_new_catalog AFTER INSERT ON catalog
BEGIN
 INSERT OR IGNORE INTO channel_checks(url) VALUES(NEW.url);
END;
CREATE TRIGGER IF NOT EXISTS check_new_lead AFTER INSERT ON channel_leads
BEGIN
 INSERT OR IGNORE INTO channel_checks(url) VALUES(NEW.url);
END;
