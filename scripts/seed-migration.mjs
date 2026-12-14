// Freeze the inputs for migration 0008. New catalog batches get a separate migration.
import { readFileSync, writeFileSync } from 'node:fs';
import assert from 'node:assert/strict';
const batches = ['', '-002', '-003', '-004'];
const rows = batches.flatMap(id => JSON.parse(readFileSync('data/catalog-seed'+id+'.json','utf8')));
const quote = value => "'" + value.replaceAll("'", "''") + "'";
const fields = ['url','name','category','region','lang','fee','attr','reason','notes','source_url','checked'];
assert.equal(new Set(rows.map(x=>x.url)).size, rows.length);
const values = rows.map(row => {
  assert.equal(new URL(row.url).href, row.url);
  return '('+fields.map(k=>quote(row[k])).join(',')+')';
});
const sql = [
  '-- Generated with node scripts/seed-migration.mjs. Existing catalog edits and tags win.',
  'CREATE TABLE IF NOT EXISTS project_signals (',
  '  project_id INTEGER PRIMARY KEY REFERENCES projects(id) ON DELETE CASCADE,',
  '  has_schema INTEGER NOT NULL DEFAULT 0',
  ');',
  'CREATE TABLE IF NOT EXISTS recommendation_reports (',
  '  project_id INTEGER PRIMARY KEY REFERENCES projects(id) ON DELETE CASCADE,',
  '  report_json TEXT NOT NULL, updated TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP',
  ');',
  'INSERT OR IGNORE INTO catalog('+fields.join(',')+') VALUES',
  values.join(',\n')+';',
  ...rows.map(row => {
    const tags = [...new Set(row.tags.map(t=>t.trim().normalize('NFKC').toLowerCase()))];
    const u = quote(row.url);
    return 'INSERT OR IGNORE INTO catalog_tags(tag,url) SELECT value,'+u+
      ' FROM json_each('+quote(JSON.stringify(tags))+') WHERE NOT EXISTS '+
      '(SELECT 1 FROM catalog_tags WHERE url='+u+');';
  }),
  ''
].join('\n');
const output='migrations/0008_recommendations.sql';
if(process.argv.includes('--check')) assert.equal(readFileSync(output,'utf8'),sql);
else writeFileSync(output,sql);
