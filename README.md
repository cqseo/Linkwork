# Linkwork v0.9 — 自用外链工作台

Cloudflare Workers + D1 + Workers AI + Browser Run. URL-first projects, categorized opportunities, shared topic-indexed catalog, explicit approvals, execution records, link verification and opt-in monitoring. Single owner only.

## Deployment
Upload worker.js as the main module and index.html as a text module. Bind DB, AI and BROWSER. Set ADMIN_TOKEN securely in Cloudflare; never commit credentials. Optional search configuration is explicit opt-in (may cost money). Apply schema.sql and numbered migrations in order to a new database; production migrations must be verified before use. The public shell contains no private records and is noindex. GitHub Actions runs mocked API checks; production deployment is via Cloudflare API.

## Tested platform
Not Human Search: official homepage form, URL only. Check existing listing first; preview, explicit consent, domain-level durable attempt lock, one submit, then independently verify the direct homepage link. Pending or uncertain results must not be resubmitted. Public listing existence is not evidence of Google indexing or ranking. First pilot independently verified in Cloudflare Browser Run; platform adapter integration is separately tested.

Generic directory execution only supports explicitly permitted, confirmed free HTTPS forms and bounded fields; no CAPTCHA bypass, automatic signup, payment or spam. Never store credentials in shared catalog. Do not copy proprietary databases.

## Limitations
Live end-to-end testing is incomplete. D1 daily quota is shared across the Cloudflare account. Optional evidence/usage tables may be missing until migration 0006 succeeds. Before public commercialization add tenant isolation, network egress controls, request limits, secret management, security review and billing.
