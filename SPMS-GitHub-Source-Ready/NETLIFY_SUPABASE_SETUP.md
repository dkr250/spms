# SPMS Supabase connection setup

## Netlify environment variables

Set these under **Netlify → Site configuration → Environment variables**:

- `VITE_SUPABASE_URL` = Supabase Project URL
- `VITE_SUPABASE_ANON_KEY` = Supabase anon/public or publishable key
- `SUPABASE_URL` = the same Supabase Project URL
- `SUPABASE_ANON_KEY` = the same anon/public or publishable key
- `SUPABASE_SERVICE_ROLE_KEY` = Supabase service-role secret (server-side only)

**Security:** `SUPABASE_SERVICE_ROLE_KEY` is used only by the Netlify Function in `netlify/functions/create-staff-user.ts`. Never rename it to a `VITE_` variable, put it in frontend code, or commit a real key into this project.

After setting the variables, redeploy the site so the new build and function receive them.

## What this integration stage connects

- Supabase email/password authentication and session restoration.
- Active staff profile verification against `public.app_users` using `auth_user_id`.
- Loading live staff profiles, construction sites and site assignments after sign-in; seeded demo records are cleared from the active in-browser state.
- Admin site creation in `public.construction_sites`.
- Admin site/personnel assignment changes in `public.site_assignments`.
- Admin staff creation through a server-side Netlify Function. The function verifies the caller's Supabase session and Admin profile, creates the Auth user, inserts the linked `app_users` row, and rolls back the Auth user if profile insertion fails.

## Not yet connected in this stage

Daily reports, report attachments, photos/storage metadata, weekly tasks/snapshots, engineer instructions, notifications, audit activity, site drawing uploads, and edits/deactivation/password resets for existing staff still need their database workflows connected and tested. Do not treat this ZIP as the completed full SPMS-Supabase integration.
