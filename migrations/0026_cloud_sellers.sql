-- Only explicitly authorized jobs can enter the cloud queue.
ALTER TABLE supplier_runs ADD COLUMN channel TEXT NOT NULL DEFAULT 'local';
ALTER TABLE supplier_runs ADD COLUMN vault TEXT;
ALTER TABLE supplier_runs ADD COLUMN handoff_until TEXT;
ALTER TABLE supplier_runs ADD COLUMN notice TEXT;
CREATE TRIGGER IF NOT EXISTS wipe_stopped_cloud AFTER UPDATE OF phase ON supplier_runs
WHEN NEW.channel='cloud' AND NEW.phase='stopped' BEGIN
 UPDATE supplier_runs SET vault=NULL,handoff_until=NULL WHERE revision=NEW.revision;
END;
CREATE TABLE IF NOT EXISTS supplier_push (
 project_id INTEGER PRIMARY KEY REFERENCES projects(id) ON DELETE CASCADE,
 public_key TEXT NOT NULL,
 private_box TEXT NOT NULL,
 endpoint_box TEXT
);
