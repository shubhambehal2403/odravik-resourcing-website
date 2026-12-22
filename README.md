# Odravik Resourcing website (static Cloudflare Pages package)

## Files
- `index.html` — home
- `about.html` — about Odravik
- `recruitment.html` — recruitment service details
- `market-research.html` — secondary research services
- `network.html` — independent recruiter/researcher network registration
- `careers.html` — internal Odravik career page
- `contact.html` — business contact form
- `styles.css`, `script.js`, `odravik-logo.webp` — styling, client behavior, brand logo

## Current form behavior
Contact and partner-network forms prepare an email in the visitor's mail application to `shubham.behal@odravikresourcing.com`; the visitor must review and send it. This is a simple no-cost front-end behavior, not a database-backed form, secure CV upload, admin dashboard, or automated acknowledgement. Careers applications currently direct applicants to `careers@odravikresourcing.com` to send their CV by email.

## Deploy
Upload these website files to the connected GitHub repository root. Cloudflare Pages/Workers deployment should rebuild from the linked repository. Check the deployment configuration uses the correct build output directory (root for this plain HTML package).

## Next backend step
For genuine form submissions, protected CV storage, admin access, and automated acknowledgements, configure Cloudflare Pages Functions with D1/R2 and authentication (or another supported form backend). Do not claim these features are live until configured and tested.
