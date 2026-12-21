-- Expand only the two seller CHECK constraints. Preserve all existing rows and triggers.
CREATE TABLE market_grants(
 project_id INTEGER NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
 site TEXT NOT NULL CHECK(site IN ('suppliergo','tradewheel')),
 watch TEXT NOT NULL, approved_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 expires TEXT NOT NULL, consumed TEXT, PRIMARY KEY(project_id,site)
);
CREATE TRIGGER market_revoke AFTER UPDATE OF enabled,revision ON factory_watch
WHEN NEW.enabled=0 OR NEW.revision<>OLD.revision BEGIN
 UPDATE market_grants SET consumed=CURRENT_TIMESTAMP WHERE project_id=NEW.project_id AND consumed IS NULL;
END;
CREATE TABLE supplier_runs_new (
  project_id INTEGER NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  site TEXT NOT NULL CHECK(site IN ('ec21','exporthub','suppliergo','tradewheel')),
  revision TEXT NOT NULL UNIQUE,
  watch TEXT NOT NULL,
  mode TEXT NOT NULL CHECK(mode IN ('register','login','product')),
  phase TEXT NOT NULL,
  expires TEXT NOT NULL,
  updated TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  task_id INTEGER REFERENCES tasks(id), channel TEXT NOT NULL DEFAULT 'local', vault TEXT, handoff_until TEXT, notice TEXT,
  PRIMARY KEY(project_id,site)
);
CREATE TABLE supplier_accounts_new (
 project_id INTEGER NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
 site TEXT NOT NULL CHECK(site IN ('ec21','exporthub','suppliergo','tradewheel')),
 revision TEXT NOT NULL UNIQUE, box TEXT NOT NULL,
 status TEXT NOT NULL DEFAULT 'prepared' CHECK(status IN ('prepared','verified','conflict')),
 created TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 PRIMARY KEY(project_id,site)
);
INSERT INTO supplier_runs_new SELECT * FROM supplier_runs;
INSERT INTO supplier_accounts_new SELECT * FROM supplier_accounts;
DROP TRIGGER supplier_pause;
DROP TABLE supplier_runs;
DROP TABLE supplier_accounts;
ALTER TABLE supplier_runs_new RENAME TO supplier_runs;
ALTER TABLE supplier_accounts_new RENAME TO supplier_accounts;
CREATE TRIGGER supplier_pause AFTER UPDATE OF enabled ON factory_watch
WHEN NEW.enabled=0 BEGIN
  UPDATE supplier_runs SET phase='stopped',expires=CURRENT_TIMESTAMP WHERE project_id=NEW.project_id AND task_id IS NULL;
END;
CREATE TRIGGER wipe_stopped_cloud AFTER UPDATE OF phase ON supplier_runs
WHEN NEW.channel='cloud' AND NEW.phase='stopped' BEGIN
 UPDATE supplier_runs SET vault=NULL,handoff_until=NULL WHERE revision=NEW.revision;
END;
