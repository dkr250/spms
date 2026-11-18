# SPMS — GitHub and Netlify setup

This repository contains the existing SPMS application with the current Supabase integration stage. It is not a new app or a redesign.

## Upload to GitHub

1. Create a **private** GitHub repository (recommended name: `silverstar-spms`).
2. Extract this ZIP on your computer.
3. Open the extracted `spms_work` folder and upload its **contents** to the repository root (so `package.json`, `src/`, `public/`, `netlify.toml`, and `netlify/` are at the top level). Do not upload the ZIP as a single file.
4. Do not add any `.env` file or secret key to GitHub. `.env*` files are ignored except `.env.example`.

## Netlify build configuration

The included `netlify.toml` sets the build command to `npm run build`, publishes `dist`, and registers `netlify/functions`. It also sets Node.js 22 and the SPA fallback route.

The existing Netlify environment variables are used:

- `SUPABASE_URL` — used by the server-side function and mapped at build time to the browser's public Supabase URL.
- `SUPABASE_ANON_KEY` — public/anon or publishable key; mapped at build time to the browser bundle.
- `SUPABASE_SERVICE_ROLE_KEY` — server-side only; never included in browser code.

The Vite configuration intentionally maps only the URL and public/anon key into `import.meta.env`. It never maps the service-role key.

## Important scope note

This integration stage covers Supabase login/session handling, active staff profile verification, live staff/site/assignment loading, site creation and assignments, and server-side Admin staff provisioning. Other workflows (daily reports, photos and documents, weekly tasks/snapshots, instructions, notifications, audit activity, and related editing workflows) still require integration and testing.

Do not connect this repository to the production Netlify site or publish a deploy until the build succeeds and the app is tested.
