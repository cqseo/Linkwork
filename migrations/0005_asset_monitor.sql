CREATE TABLE IF NOT EXISTS asset_checks (
 asset_id INTEGER PRIMARY KEY REFERENCES assets(id),
 status TEXT NOT NULL DEFAULT 'unchecked',
 last_attempt TEXT,
 next_check TEXT NOT NULL DEFAULT '1970-01-01 00:00:00',
 detail TEXT NOT NULL DEFAULT '',
 failures INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS asset_checks_due ON asset_checks(next_check,asset_id);
CREATE TABLE IF NOT EXISTS monitor_settings (id INTEGER PRIMARY KEY CHECK(id=1), enabled INTEGER NOT NULL DEFAULT 0);
INSERT OR IGNORE INTO monitor_settings(id,enabled) VALUES(1,0);
