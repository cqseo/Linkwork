-- One-time cap for an existing grant. No change to its sealed base limit or recipients.
CREATE TABLE IF NOT EXISTS promotion_day_limits (
  revision TEXT NOT NULL REFERENCES promotion_plans(revision) ON DELETE CASCADE,
  day TEXT NOT NULL,
  daily INTEGER NOT NULL CHECK(daily BETWEEN 6 AND 8),
  PRIMARY KEY(revision, day)
);
