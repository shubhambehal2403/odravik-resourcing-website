# Odravik Resourcing website

Static multi-page website for Odravik Resourcing. The website files are deployed from the repository root to the Cloudflare Worker site.

## Pages

- `index.html` — homepage
- `about.html` — company information
- `recruitment.html` — specialist and additional-industry recruitment
- `market-research.html` — market research services
- `job-seekers.html` — published Zoho Creator Job Seeker Registration form
- `network.html` — Researcher / Recruiter Network information and direct Zoho registration link
- `careers.html` — internal Odravik vacancies and applications
- `contact.html` — business enquiry form
- `admin.html` — protected Supabase-based Careers admin dashboard

## Form destinations

| Website page | Form / service | Submission destination |
|---|---|---|
| Job Seekers | Zoho Creator: Job Seeker Registration | Zoho Creator records, CV upload and configured email workflows |
| Researcher Network | Zoho Creator: Researcher Applications | Zoho Creator records and the original Researcher Network workflows |
| Contact | Business enquiry form | Google Apps Script web-app endpoint |
| Careers | Internal vacancy application | Supabase `applications` table and private `candidate-cvs` Storage bucket |

The Job Seeker and Researcher Network forms are separate Zoho Creator components. Keep their reports private; publish only the forms or direct form links intended for public use.

## Careers application dependencies

The Careers page uses the Supabase project configured in `careers.html`. It expects:

- A `jobs` table with published vacancies.
- An `applications` table accepting applications.
- A private Storage bucket named `candidate-cvs`.
- The Supabase Edge Function `send-application-email`.
- RLS policies that permit public job reads and candidate submissions, while restricting application records and CV downloads to the authorised Careers administrator.

The Supabase publishable key is intended for browser use. Database and Storage security must be enforced with RLS policies and a private bucket; do not place a Supabase secret/service-role key in website code.

## Contact enquiry dependency

The Contact form posts to the Google Apps Script Web App URL configured in `script.js`. The deployment must remain accessible to public website visitors and be authorised to perform its intended email or storage actions.

## Deployment

The current site is a static HTML/CSS/JavaScript package. Keep the repository root as the static asset/build output directory in the connected Cloudflare deployment. If Cloudflare Workers Git integration is connected, pushes to the configured branch should trigger deployments; verify the latest commit in the Cloudflare Deployments/Builds screen before treating changes as live.

## Launch checks

Before announcing the site:

1. Submit one test Job Seeker profile and verify the candidate record, CV attachment to Odravik, and acknowledgement to the candidate.
2. Submit one test Researcher Network registration and verify the original researcher workflow and notification.
3. Submit one Contact enquiry and confirm that it reaches Odravik's business inbox.
4. Publish a test Careers vacancy, submit a test application, verify the application record, verify the CV remains private, test administrator download, and confirm the email function works.
5. Verify the Cloudflare deployment is successful and that the production hostname/custom domain points to this Worker.
