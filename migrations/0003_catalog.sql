CREATE TABLE IF NOT EXISTS catalog (
 url TEXT PRIMARY KEY, name TEXT NOT NULL, category TEXT NOT NULL,
 region TEXT NOT NULL DEFAULT 'global', lang TEXT NOT NULL DEFAULT 'en',
 fee TEXT NOT NULL DEFAULT 'unknown', attr TEXT NOT NULL DEFAULT 'unknown',
 reason TEXT NOT NULL DEFAULT '', notes TEXT NOT NULL DEFAULT '',
 source_url TEXT NOT NULL, checked TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS catalog_tags (
 tag TEXT NOT NULL, url TEXT NOT NULL REFERENCES catalog(url),
 PRIMARY KEY(tag,url)
) WITHOUT ROWID;
CREATE INDEX IF NOT EXISTS catalog_tags_url ON catalog_tags(url);
CREATE INDEX IF NOT EXISTS catalog_category ON catalog(category,url);
