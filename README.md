# Odravik Resourcing — static website

Responsive multi-page static site designed with navy blue and champagne-gold styling.

## Pages
- `index.html` — homepage
- `about.html` — company overview
- `recruitment.html` — recruitment services
- `market-research.html` — six secondary research services and deliverables
- `careers.html` — Careers information (email application CTA)
- `contact.html` — enquiry form prepares a mailto email (not an auto-send form)

## Deploy free with Cloudflare Pages
1. Create a GitHub repository and upload these files to its root.
2. In Cloudflare, open Workers & Pages → Create → Pages → Connect to Git.
3. Select the repository.
4. Framework preset: None. Build command: leave blank. Build output directory: `/` (or root directory as accepted by UI).
5. Deploy.
6. In Pages project → Custom domains, add `odravikresourcing.com` and `www.odravikresourcing.com` and follow DNS instructions.

## Notes before launch
- This is a front-end static website. Contact form launches the visitor's email client. It does not store submissions or send emails by itself.
- Careers page links to careers@odravikresourcing.com. It currently does not include job management or resume upload.
- Existing Zoho researcher registration can be linked/embedded once the published form embed URL is confirmed.
- Replace text monogram with official logo asset when provided.
- Verify domain DNS, SSL, contact emails, and links before publishing.
