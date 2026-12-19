-- Project-specific public pages and manual outreach. No credentials, grants or scheduled actions.
CREATE TABLE IF NOT EXISTS outreach_pages (
 project_id INTEGER NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
 url TEXT NOT NULL,
 title TEXT NOT NULL,
 checked TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 PRIMARY KEY (project_id,url)
);
CREATE TABLE IF NOT EXISTS outreach_work (
 project_id INTEGER NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
 host TEXT NOT NULL,
 entry TEXT NOT NULL,
 name TEXT NOT NULL,
 landing TEXT NOT NULL,
 account TEXT NOT NULL CHECK(account IN ('unknown','none','register','verify','ready','expired','blocked')),
 method TEXT NOT NULL CHECK(method IN ('unknown','email','google','company','other')),
 stage TEXT NOT NULL CHECK(stage IN ('review','prepare','sent','listed','revise','skip')),
 idea TEXT NOT NULL DEFAULT '',
 revision INTEGER NOT NULL DEFAULT 1,
 updated TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 PRIMARY KEY (project_id,host)
);
