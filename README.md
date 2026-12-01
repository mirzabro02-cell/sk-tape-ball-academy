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

## Configuration notes

- The academy's official website domain is not configured in this source package. Canonical URL and sitemap entries should be added only after the official domain is confirmed.
- Public contact-form delivery is not connected to an email or enquiry backend. The form reports this clearly and does not claim that a message was sent or saved.
- Database schema and RLS SQL files are review materials only. This project does not automatically execute them; use only the migrations already reviewed and applied to the intended Supabase project.
