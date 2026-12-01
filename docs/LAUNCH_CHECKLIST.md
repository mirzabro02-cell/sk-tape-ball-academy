# Website launch checklist

This checklist separates features already prepared in the project from tasks that need the academy's real domain, legal text, or third-party account IDs. No live database or hosting settings were changed.

## Prepared in the project

- [x] `robots.txt` disallows portal, registration, account, and status routes from crawlers.
- [x] Express serves `/sitemap.xml` from the approved public route list and adds its URL to `/robots.txt` when a valid public origin is configured.
- [x] Privacy Policy and Terms pages exist as Admin-editable CMS documents. They remain unpublished and marked `To be confirmed` until the academy supplies and approves the actual wording.
- [x] Cookie banner offers Accept and Reject choices. Optional Google Analytics loads only after acceptance and only when an Analytics measurement ID is configured. Cookie Settings is available from the public footer.
- [x] Browser configuration contains only the Supabase project URL and public anon/publishable key. No service-role or secret key is included in the client configuration or `.env.example`.
- [x] Open Graph and Twitter metadata use the optimized `/social-preview.jpg` image.
- [x] Production Express configuration redirects HTTP to the configured HTTPS public origin and adds HSTS on secure responses.
- [x] Existing desktop, tablet, and mobile layouts remain responsive; form controls and menus retain mobile layouts.
- [x] Route titles and descriptions are synchronized; admin, account, registration, status, maintenance-preview, and unpublished legal pages are marked noindex.
- [x] A custom 404 route is configured.
- [x] Image components provide alt text; decorative images use empty alt text. Active JPGs and the logo have optimized derivatives.
- [x] Visible low-contrast gold icons on light cards were changed to a darker gold while preserving the bright gold treatment on dark surfaces.
- [x] Registration and contact forms include existing field validation, a hidden honeypot, and a minimum-submit-time check.
- [x] The official academy crest remains unchanged; the website uses an optimized derivative for browser delivery.

## Required before public launch

1. Add the real HTTPS site origin to `VITE_PUBLIC_SITE_URL` (origin only, for example `https://academy.example`). This enables the canonical origin, absolute social image URL, sitemap URLs, HTTP redirect, and HSTS behavior in production.
2. Configure valid TLS/HTTPS at the actual hosting provider. The app redirect depends on production requests reaching Express with the correct forwarded-protocol header.
3. Supply and approve the Privacy Policy and Terms wording, then publish them through the Admin Panel. Keep them unpublished until the wording is approved.
4. Create a Google Analytics property, add its `G-...` measurement ID to `VITE_GA_MEASUREMENT_ID`, and verify the consent flow before collecting analytics.
5. Verify the domain in Google Search Console, then add the issued verification token to `VITE_GOOGLE_SITE_VERIFICATION` or use DNS verification at the domain provider. Submit `https://<real-domain>/sitemap.xml` after deployment.
6. For stronger bot protection, configure a server-verified CAPTCHA or equivalent rate-limited endpoint. The current honeypot and submit-time checks are a basic deterrent and are not server-side verification.
7. Connect Contact form delivery to an academy-approved inbox or backend endpoint. The page currently states that messages are not sent or saved until this is configured.
8. Run a real deployed speed and device audit after the domain is live. The optimized image bytes and production build are checked locally, but Core Web Vitals depend on hosting, network, and the final image/content set.
9. Add `/privacy-policy` and `/terms` to the sitemap route list after their confirmed text is published; drafts are intentionally excluded.

## Configuration safety

- `.env.example` is a blank template and may be committed.
- Keep `.env.local` private and excluded from ZIPs and version control.
- `VITE_SUPABASE_ANON_KEY` is a public client key; Supabase RLS remains the access boundary. Never put a service-role or `sb_secret_...` key in a `VITE_` variable.
- Analytics IDs and Google verification tokens are identifiers, not credentials that grant database access.
