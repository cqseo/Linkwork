-- Existing watches keep their original daily allowance until explicitly changed.
ALTER TABLE factory_watch ADD COLUMN daily_override INTEGER
  CHECK(daily_override IS NULL OR (typeof(daily_override)='integer' AND daily_override BETWEEN 1 AND 8));
