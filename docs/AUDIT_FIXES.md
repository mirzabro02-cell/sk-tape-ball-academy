# ZIP audit fixes

This file summarizes changes made to the isolated source copy after reviewing the uploaded ZIP. The uploaded ZIP itself, GitHub repository, and live Supabase project were left unchanged.

## Fixed

- Unified coach cards on the Home preview and Coaches directory. Coach photos now use a compact landscape 16:9 frame instead of tall portrait/4:3 blocks; long names, roles, experience and bios are bounded so card text stays readable. Directory cards retain their specialties, and missing photos show the same neutral placeholder used on Home.

- The local Express server now reads `.env.local` as well as `.env`. This addresses the case where browser configuration was present in `.env.local` but the server API still reported missing Supabase credentials.
- Admission review statuses now match the confirmed live database constraint: `pending`, `approved`, and `rejected`. The UI no longer sends `under_review`, `accepted`, or `waitlisted` values that violate that constraint.
- Local-preview registration submissions are clearly labeled as browser-only and not sent to the academy. Synthetic local reference codes are not presented as real application references.
- Removed an unsupported 5–65 registration age restriction. The page still requires a valid past date of birth and retains the guardian consent behavior required by the current admissions policy.
- Removed trial-booking and trial-fee copy from the public admissions and fees pages, and removed unused unconfirmed admissions, fee, schedule, and FAQ copy from the old static content file.
- Removed hard-coded placeholder-domain canonical and Open Graph URLs. The public sitemap with the placeholder domain and unapproved routes is now archived outside `public/`.
- Added a domain-configured sitemap and robots route, canonical and social metadata, an analytics opt-in banner, and production HTTPS redirect/HSTS behavior. Unknown production paths now return HTTP 404 as well as rendering the custom not-found screen.
- Added a social preview image and optimized public logo derivative; the untouched original academy crest is retained under `docs/source-materials/original-assets/` and is not shipped as a public asset.
- Reduced active JPG payloads by about 82% and moved light-surface gold icons to a darker shade that meets 4.5:1 contrast on white and the standard pale card surface.
- Added a launch checklist describing the domain, approved legal copy, Analytics/Search Console IDs, provider-verified spam protection, and Contact delivery still needed from the academy.
- Moved PDFs, project notes, and design screenshots out of `public/assets/aistudio/`. Only the crest and active About hero image remain there, so reference documents are not copied into the deployed website.
- Replaced the outdated package instructions, fixed the production start command and Windows-compatible clean command, removed unused `@google/genai`, and added a lockfile.
- Marked prior audit/package notes as historical because they described a different project snapshot.

## File and data classification

- **A — Required:** application source, the current Supabase client/service, Express server, current package manifest and lockfile, `.env.example`, current schema-review SQL, active branding assets, and the completed academy information PDF.
- **B — Useful:** design references and source forms are retained under `docs/` for future reference, outside the public deployment folder.
- **C — Duplicate or redundant:** unused AI Studio SDK dependency and unused static admissions/fees/schedule/FAQ content were removed. Historical setup/audit notes are no longer in the project root.
- **D — Unused, safe to keep out of deployment:** the placeholder sitemap, raw design board, screenshots, unused generated images, and source/reference PDFs were moved out of `public/`; they are preserved in the project archive.
- **E — Unapproved claims corrected:** the arbitrary age range, unconfirmed admission-review steps, trial booking/fee copy, and fake local-preview success wording were removed or marked as unconfirmed. Admission status values were aligned with the live database rule.
- **F — Needs owner confirmation:** registration field requirements and legal consent wording; the production domain; and how Contact page enquiries should be delivered. The current contact form does not send or save messages.

## Academy information mapping

The completed PDF is the content source. The current website keeps the founder and launch details, operating area, four listed training areas, the PDF's fitness/batting descriptions, and stated academy match activities. Exact street/ground address, contact channels, fees, timetables, coaches, facilities, eligibility rules, legal policy text, and specific awards remain `To be confirmed` or hidden until supplied. The older unconfirmed admissions, fee, and FAQ copy was unused by the pages and has been removed from the source content module.

## Items still needing academy confirmation

- The registration form collects several fields beyond basic contact details (experience, preferred time window, guardian/consent details). Some are required by the current application flow or database policy; the academy should confirm these field requirements before public launch.
- Contact form messages are not connected to a delivery endpoint or inbox. The page truthfully reports that a message was not sent or saved.
- The production domain is still not provided. The Express sitemap and robots routes are prepared but cannot emit canonical public URLs until `VITE_PUBLIC_SITE_URL` is set.

## Database safety

No SQL was run. No database rows, columns, grants, or policies were changed. The existing local migration files remain review-only.
