# Linkwork archive collection

Goal: millions of raw observations, not millions of falsely certified backlinks.
Source: https://commoncrawl.org/url-index (archive URL index, not live availability).
Archive terms: https://commoncrawl.org/terms-of-use ; underlying pages may have separate terms.

## Run locally / on an authorized private processing machine
```sh
python -m pip install 'pyarrow>=17,<24'
python collector/collect.py --self-test
python collector/collect.py --crawl CC-MAIN-2026-47 --offset 113 --shards 2 --max-rows 4000000 --max-mb 650 --out private-data
```
The SQLite file is retained across invocations; exact URL dedup and completed shard checkpoints.
For further shards use distinct offsets; a partially processed shard is deliberately not marked completed.
The pilot workflow is bounded and manually triggerable. It has no recurring schedule.
Its 3-day Actions artifact is attached to a **public repository**; it contains only filtered public archive URLs and archive evidence, never private project records or credentials. Do not use public artifacts for long-term proprietary asset storage.

## Data stages
- archive observations: URL, host, archive timestamp, language metadata, provenance.
- archive candidates: path phrase indicates submission/listing/membership/editorial/resource page; not an eligibility finding.
- reviewed opportunity: current official entrance, topical fit, country/language, qualification, fee, publication permissions, verification timestamp.
- verified actual backlink: live source URL, destination URL, actual rel/anchor, verified timestamp.
No bulk promotion to approved resources, no auto-submission, no CAPTCHA bypass. Do not collect login or query-token URLs.
Language hint is based on matching phrase, not a verified page language or a country determination. Chinese scripts are currently combined under zh.
Archive HTML or URL availability is historical, not proof of current acceptance. Directory listing pages are candidates, not necessarily submission forms.

## Scale design
Keep raw archive partitions and compressed Parquet in private object storage (or local durable disk). Do not use Git history or D1 for raw millions of rows. Use DuckDB/SQLite for batch inspection, later a dedicated search/index engine for large interactive collections. D1 stores vetted opportunities and per-project workflow. Separate the production project from heavy ingestion; promote only reviewed rows in bounded batches.
Use a real job manifest, per-shard checksums and checkpoints, language/industry sampling, and count exact unique URLs separately from captures and unique domains. Enforce measured storage and compute budgets before scaling. No paid cloud services are enabled by this pilot.
