# Odravik Resourcing — Candidate Portal Setup

This repository uses a Cloudflare Worker with Static Assets. The candidate portal backend is implemented in `worker.js`; its browser pages are static assets. The Worker requires two Cloudflare resources and two secrets before candidate submissions and admin sign-in can work.

## 1. Create the D1 database

The D1 database has been created in Cloudflare as `odravik-candidate-db-01`. Its ID is now recorded in `wrangler.jsonc` under the `DB` binding. Create the D1 database in the Cloudflare dashboard before deploying the final Worker configuration:

1. Open **Storage & databases → D1 SQL database**.
2. Select **Create Database**.
3. Name it `odravik-candidate-db-01` and create it.
4. Open the new database's details and copy its **Database ID** and add it to the `database_id` field for the `DB` binding in `wrangler.jsonc`. The current database ID is already added.

Cloudflare requires a `database_id` in the Wrangler D1 binding configuration. The Worker cannot deploy correctly with that field missing. See the [official D1 creation and binding instructions](https://developers.cloudflare.com/d1/get-started/).

After the database ID has been added to the repository and the Worker is deployed, open the database's SQL Console and run the complete SQL in:
`migrations/0001_candidates.sql`

This creates the candidate records table and rate-limit table.

## 2. Create the private R2 bucket

The Wrangler configuration declares an R2 bucket named `odravik-candidate-cvs` with the Worker binding `CANDIDATE_CVS`. Cloudflare's current Wrangler deployment flow can provision the configured bucket when the Worker is deployed.

Check **Storage & databases → R2** after deployment and open the bucket associated with this Worker. Keep the bucket private. Do not enable public access, a public R2.dev URL, or a public custom domain. The Worker streams CV downloads only after an authenticated admin session is verified. If automatic provisioning is not available in the connected build, create the bucket manually and connect it to the Worker using the binding name `CANDIDATE_CVS`.

## 3. Bind both resources to the Worker

The repository's `wrangler.jsonc` already declares both bindings:

| Resource | Binding / variable name | Resource name |
|---|---|---|
| D1 database | `DB` | `odravik-candidate-db-01` |
| R2 bucket | `CANDIDATE_CVS` | `odravik-candidate-cvs` |

After deployment, open **Workers & Pages → odravik-resourcing-website → Bindings** and confirm both bindings exist. If they do not, add them there and redeploy. Cloudflare documents D1 Worker bindings in its [D1 remote development guide](https://developers.cloudflare.com/d1/best-practices/remote-development/).

## 4. Add Worker secrets

In the Worker settings, open **Variables and Secrets** and add these as encrypted **Secrets**, not plain text variables:

- `ADMIN_PASSWORD` — a long, unique admin password.
- `SESSION_SECRET` — a randomly generated secret of at least 32 bytes.

Generate and store both values in a password manager. Do not commit them to GitHub or send them in chat. The admin session is signed with `SESSION_SECRET` and expires after eight hours.

## 5. Deploy the Worker configuration

The repository now includes `wrangler.jsonc`, which configures the Worker entry point, Static Assets, D1 and R2 bindings, and routes `/api/*` and `/admin/*` through Worker code while serving the existing website from Static Assets. Cloudflare's `run_worker_first` option is used so the API and protected admin routes reach the Worker before matching static files.

If Cloudflare is connected to this GitHub repository, confirm its build/deploy settings use the repository root and deploy the Wrangler configuration (for example, `npx wrangler deploy`). Keep the asset directory set to the repository root. If the existing project is configured as a Pages project rather than a Worker, its deployment type must be changed to a Worker that supports Static Assets before these routes can run.

## 6. Test the portal

1. Open `/job-seekers.html`, fill every required field and upload a PDF CV under 5 MB.
2. Submit once and check that the success message appears.
3. Open `/admin-login.html` and sign in with the admin password.
4. Confirm the candidate appears at `/admin/`.
5. Download the CV from the candidate card and confirm it is not available through a public R2 URL.
6. Change the candidate status and test the delete action on a test record.

## Security and data handling

- Candidate submissions accept PDF CVs up to 5 MB. The Worker checks the file extension, declared media type and PDF signature.
- Candidate information is stored in D1; CVs are stored in a private R2 bucket.
- The admin cookie is HttpOnly, Secure and SameSite=Strict. Admin API routes and the admin page require a signed session.
- Submission and login attempts are rate-limited using hashed client IP values; raw IP addresses are not stored in the rate-limit table.
- The admin dashboard supports status updates and deletion of both the candidate record and its CV.
- No candidate details or CVs are publicly listed.
- This implementation does not send confirmation emails or automatically delete old records. Set a retention period and process deletion requests as part of your candidate-data policy.

**The portal is not live until the D1 and R2 bindings and both secrets are configured and the Worker is redeployed.**
