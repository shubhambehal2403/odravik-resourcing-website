# Odravik Resourcing website

Static website and Cloudflare Worker backend for Odravik Resourcing.

## Main files

- `index.html` — homepage
- `recruitment.html` — recruitment services
- `job-seekers.html` — candidate profile and CV submission
- `admin-login.html` and `admin/index.html` — private candidate management area
- `worker.js` — API routes, session handling, D1 and R2 access
- `wrangler.jsonc` — Cloudflare Worker Static Assets configuration
- `styles.css`, `script.js`, `odravik-logo.webp` — website assets
- `migrations/0001_candidates.sql` — D1 database schema

## Candidate portal

The Job Seekers form posts candidate details and a PDF CV (up to 5 MB) to `/api/candidates`. The Worker stores candidate records in D1 and CV files in the private R2 bucket. The admin area at `/admin/` requires a signed eight-hour session and supports candidate review, status changes, private CV downloads and deletion.

## Required Cloudflare configuration

Create a D1 database and a private R2 bucket, then add these bindings to the Worker:

- D1 binding: `DB`
- R2 binding: `CANDIDATE_CVS`

Add these encrypted Worker secrets:

- `ADMIN_PASSWORD`
- `SESSION_SECRET`

Run `migrations/0001_candidates.sql` in the D1 SQL Console, then redeploy the Worker. The detailed steps and test checklist are in [SETUP-CANDIDATE-PORTAL.md](SETUP-CANDIDATE-PORTAL.md).

Candidate registration will return a configuration error until the bindings are present. Do not tell candidates the portal is accepting CVs until an end-to-end test has passed.
