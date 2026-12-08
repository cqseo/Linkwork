# Linkwork v0.2 — Cloudflare 自用版

Cloudflare Workers + D1，独立实现，沿用 v0.1 的网站项目、资源、任务及核验资产结构。此仓库为公开仓库，不提交密钥、账号、外链记录及浏览器凭证。

## Deploy
Worker entry: worker.js; upload index.html as a text module. D1 binding: DB. Apply schema.sql to the database. Set ADMIN_TOKEN as a Worker secret; optional BRAVE_SEARCH_API_KEY for candidate discovery. Never commit secret values. Set a noindex private deployment. Deployment is currently via Cloudflare API, not Git-connected CI.

## Scope
- URL-first website metadata extraction (not full AI industry classification).
- Grouped opportunity management, fee and link-attribute filters, optional Brave search, manual rule approval, tasks, live HTML verification, CSV.
- Search candidates are not verified publication opportunities. No automated third-party submission in this cloud version yet. Browser Run integration, durable queue, session handling, explicit approval and proof collection are next-stage features. No CAPTCHA bypass, unsolicited bulk posting, automatic purchase or fake content.
- Owner-only bearer access; use a strong randomly generated secret. Rotate before broader use. Public shell contains no user data. No public signup or subscription.
- For public multi-user SaaS, perform full security review and add tenant isolation, access controls, network egress controls, rate limits and billing before launch.

No copied proprietary resource database. No guaranteed ranking or indexing outcomes.
