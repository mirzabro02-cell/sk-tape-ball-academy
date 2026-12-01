# SK Tape Ball Academy

React, TypeScript, Vite, Express, and Supabase application.

## Run locally on Windows

1. Install Node.js LTS if it is not already installed.
2. In this folder, run `npm install`.
3. In PowerShell, copy `.env.example` to `.env.local`:

   ```powershell
   Copy-Item .env.example .env.local
   ```

4. Open `.env.local`, then add the Supabase Project URL and public anon/publishable key:

   ```env
   VITE_SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
   VITE_SUPABASE_ANON_KEY=YOUR_PUBLIC_ANON_OR_PUBLISHABLE_KEY
   ```

5. Start the app with `npm run dev` and open `http://localhost:3000`.
6. The admin sign-in page is `http://localhost:3000/sk-portal/login`.

The server explicitly reads `.env.local` and `.env`. Keep `.env.local` private; it is ignored by Git. Only use the public anon/publishable key. Never put a Supabase `service_role` or secret key in this project.

## Other commands

- `npm run build` creates the production build in `dist/`.
- `npm start` serves the production build. Run `npm run build` first.
- `npm run preview` starts Vite's static preview server.
- `npm run clean` removes generated build output on Windows, macOS, or Linux.
- `npm run lint` runs the TypeScript check.

## One-time admin email update script

Use `scripts/update-admin-email.ts` to update an existing Supabase Auth admin account's login email in place (keeping the same user ID without modifying `public.profiles`, its admin role, database policies, or any other data).

1. In Supabase Dashboard, open **Authentication → Users** and copy the existing admin user's **User UID**.
2. In Supabase Dashboard, open **Project Settings → API** and copy your **Project URL** and **service_role** (or secret) key.
3. Add these server-only variables (with **no `VITE_` prefix**) to `.env.local` temporarily, or set them only in your local terminal session:

   ```env
   SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
   SUPABASE_SERVICE_ROLE_KEY=YOUR_SERVICE_ROLE_KEY
   SUPABASE_ADMIN_USER_ID=EXISTING_ADMIN_USER_UUID
   NEW_ADMIN_EMAIL=new-admin@example.com
   ```

   > `.env.local` (and all `.env*` files except `.env.example`) are excluded by `.gitignore` so they are never pushed to GitHub. Never prefix `SUPABASE_SERVICE_ROLE_KEY` with `VITE_` and never commit it anywhere.

4. Run the script **once** locally:

   ```bash
   npx tsx scripts/update-admin-email.ts
   ```

5. Immediately remove `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_ADMIN_USER_ID`, and `NEW_ADMIN_EMAIL` from `.env.local` after the update succeeds.

## Configuration notes

- The academy's official website domain is not configured in this source package. Canonical URL and sitemap entries should be added only after the official domain is confirmed.
- Public contact-form delivery is not connected to an email or enquiry backend. The form reports this clearly and does not claim that a message was sent or saved.
- Database schema and RLS SQL files are review materials only. This project does not automatically execute them; use only the migrations already reviewed and applied to the intended Supabase project.
