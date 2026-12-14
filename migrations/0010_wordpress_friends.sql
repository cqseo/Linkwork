-- A feed can read only explicitly approved public links from its own project.
CREATE TABLE IF NOT EXISTS exchange_feeds (
  project_id INTEGER PRIMARY KEY REFERENCES projects(id) ON DELETE CASCADE,
  token TEXT NOT NULL UNIQUE
);
CREATE TABLE IF NOT EXISTS exchange_publications (
  exchange_id INTEGER PRIMARY KEY REFERENCES exchanges(id) ON DELETE CASCADE,
  project_id INTEGER NOT NULL REFERENCES exchange_feeds(project_id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS idx_exchange_publications_project ON exchange_publications(project_id);
-- Changing a displayed link or ending the arrangement requires a new opt-in.
CREATE TRIGGER IF NOT EXISTS revoke_changed_exchange
AFTER UPDATE OF name, partner_target, own_page, own_target, phase ON exchanges
WHEN NEW.name<>OLD.name OR NEW.partner_target<>OLD.partner_target OR
     NEW.own_page<>OLD.own_page OR NEW.own_target<>OLD.own_target OR
     NEW.phase IN ('paused','declined')
BEGIN
  DELETE FROM exchange_publications WHERE exchange_id=NEW.id AND project_id=NEW.project_id;
END;
