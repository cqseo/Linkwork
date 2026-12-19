-- Administrator's inventory. Never used by submission or scheduling code.
CREATE TABLE IF NOT EXISTS outreach_accounts (
 id INTEGER PRIMARY KEY,
 host TEXT NOT NULL,
 name TEXT NOT NULL,
 home_id INTEGER NOT NULL REFERENCES projects(id),
 alias TEXT NOT NULL COLLATE NOCASE CHECK(length(alias) BETWEEN 1 AND 30),
 method TEXT NOT NULL CHECK(method IN ('unknown','company','email','google','github','other')),
 status TEXT NOT NULL CHECK(status IN ('verify','ready','expired','blocked','archived')),
 policy TEXT NOT NULL CHECK(policy IN ('unknown','single','multi')),
 max_sites INTEGER CHECK(max_sites IS NULL OR (policy='multi' AND max_sites BETWEEN 2 AND 9999)),
 reviewed TEXT,
 revision INTEGER NOT NULL DEFAULT 1,
 updated TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 UNIQUE(host,alias),
 UNIQUE(id,host)
);
CREATE TABLE IF NOT EXISTS outreach_account_sites (
 project_id INTEGER NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
 host TEXT NOT NULL,
 account_id INTEGER NOT NULL,
 linked TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 PRIMARY KEY(project_id,host),
 FOREIGN KEY(account_id,host) REFERENCES outreach_accounts(id,host)
);
CREATE INDEX IF NOT EXISTS outreach_sites_by_account ON outreach_account_sites(account_id);
CREATE TRIGGER IF NOT EXISTS outreach_site_added AFTER INSERT ON outreach_account_sites
BEGIN
 UPDATE outreach_accounts SET revision=revision+1,updated=CURRENT_TIMESTAMP WHERE id=NEW.account_id;
END;
CREATE TRIGGER IF NOT EXISTS outreach_site_removed AFTER DELETE ON outreach_account_sites
BEGIN
 UPDATE outreach_accounts SET revision=revision+1,updated=CURRENT_TIMESTAMP WHERE id=OLD.account_id;
END;
