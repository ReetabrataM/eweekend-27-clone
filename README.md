# E-Weekend '27

Website for JU Entrepreneurship Weekend. Next.js 16, Supabase (hosted, no Docker), GSAP ScrollTrigger, Lenis and three.js.

Students register and log in, create or join a team per competition, accept teammate invites, and take a preliminary MCQ quiz. Admins manage users, questions and registrations at /admin.

## Requirements

- Node.js 20.9 or newer
- A Supabase project (hosted). No local Docker, no storage buckets, no edge functions needed.
- Supabase CLI (already a dev dependency: npx supabase ...)

## Quick start

    npm install
    cp .env.example .env.local   # then fill in the values below
    npm run dev

Then open http://localhost:3000.

## Environment variables (.env.local)

Create .env.local in the project root. It is gitignored. Never commit it, never paste secrets in chat.

    NEXT_PUBLIC_SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_...
    SUPABASE_SECRET_KEY=sb_secret_...

Where to get them: Supabase Dashboard -> your project -> Settings -> API Keys (https://supabase.com/dashboard/project/YOUR_PROJECT_REF/settings/api-keys).

- NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY are safe in the browser. They are used by the browser client, the server client, and the session proxy.
- SUPABASE_SECRET_KEY is server-only. It is required for secure quiz start/save/submit, scoring and proctor-event writes. The server fails closed if it is missing; it never falls back to the publishable key. Do not expose it to the client.

.env.example contains the same three names as a template.

## Database setup (one time)

Login and link the CLI in a terminal:

    npx supabase login
    npx supabase link --project-ref YOUR_PROJECT_REF
    npx supabase db push --yes --remote

That applies every file in supabase/migrations/ in order:

1. 20261226000000_create_todos.sql - early test table (dropped later, harmless)
2. 20261227000000_eweekend_core.sql - profiles, teams, team_members, questions, quiz_attempts, RLS, legacy student_questions view, auto-profile trigger (view removed by the secure-exams migration)
3. 20261227010000_team_join_code.sql - team join_code + join_team_by_code()
4. 20261227020000_team_size_rules.sql - per-event max team size
5. 20261227030000_team_invites.sql - teammate invites (status pending/accepted), respond_to_invite()
6. 20261227040000_team_delete_switch.sql - delete_my_team(), leave_team()
7. 20261227050000_fix_delete_team.sql - delete is safe on an already-deleted team
8. 20261227060000_find_user_by_email.sql - find_user_by_email() for adding teammates
9. 20261227070000_team_roster.sql - get_team_roster() names-only team view
10. 20261227080000_join_block_existing_team.sql - join/accept blocked if already in a team for that event
11. 20261227090000_secure_individual_exams.sql - individual exam configuration, server-controlled deadlines, browser proctor event log and hardened profile/attempt RLS
12. 20261227130000_webcam_proctoring_events.sql - allowlisted metadata-only webcam event types

If db push fails, paste the migration SQL into Dashboard -> SQL Editor and run it in the same order.

Check what applied:

    npx supabase migration list --remote

## Auth setup in the Supabase Dashboard (required - do not skip)

Auth will fail silently or confusingly if these steps are missed. Do them once per project.

### 1. Email provider

Dashboard -> Authentication -> Providers -> Email: enabled. (Email + password is the only sign-in method this app uses.)

### 2. Confirm email

The app supports both modes:

- Confirm email ON (recommended): after Register, Supabase emails a confirmation link. The link must land on /auth/confirm. The user clicks it, the session starts, and they go to /dashboard.
- Confirm email OFF: Register creates the session immediately and the app goes straight to /dashboard.

Either way, the redirect URLs in step 3 must be set, or confirmation/reset links will go to the wrong place and login will look broken.

### 3. Redirect URLs (Site URL + allow list)

Dashboard -> Authentication -> URL Configuration:

- Site URL: http://localhost:3000 for local dev (your production URL later).
- Redirect URLs (add all of these):
  - http://localhost:3000/auth/confirm
  - http://localhost:3000/auth/reset
  - http://localhost:3000/auth/reset-form
  - http://localhost:3000/dashboard
  - http://localhost:3000/login
  - your production equivalents, e.g. https://your-domain/auth/confirm and https://your-domain/auth/reset

Why: RegisterForm signs up with emailRedirectTo = <origin>/auth/confirm. LoginForm Forgot password uses redirectTo = <origin>/auth/reset. If a URL is not allow-listed, Supabase falls back to the Site URL and the code/token never reaches the app.

### 4. Profile auto-creation

No manual step. A database trigger (handle_new_user in the core migration) creates a public.profiles row for every new auth user from their email and signup metadata. If profiles are missing for existing users, run the backfill in the core migration again (it uses on conflict do nothing).

## How auth flows work in this app

Files to read if login breaks:

- lib/supabase/client.ts - browser client (publishable key)
- lib/supabase/server.ts - server client (cookies via next/headers)
- lib/supabase/proxy.ts + proxy.ts - Next.js 16 proxy (not middleware): refreshes the session on every request, protects /dashboard, /admin, /quiz/*, and redirects signed-in users away from /login and /register
- lib/supabase/admin.ts - server-only client using SUPABASE_SECRET_KEY (quiz scoring)
- components/auth/RegisterForm.tsx - supabase.auth.signUp(...) with emailRedirectTo=/auth/confirm, stores full name + college in user metadata
- components/auth/LoginForm.tsx - signInWithPassword(...) (email is trimmed and lowercased first), Show/Hide password, Forgot password via resetPasswordForEmail(..., redirectTo=/auth/reset)
- app/auth/confirm/route.ts - handles ?code= and ?token_hash=&type= links, then redirects to /dashboard
- app/auth/reset/route.ts + app/auth/reset-form/page.tsx + components/auth/ResetPasswordForm.tsx - password reset landing page, then auth.updateUser({ password })
- lib/auth.ts - getProfile() and isAdminRole() helpers

Route protection summary:

- Logged out -> /dashboard, /admin, /quiz/* redirect to /login?next=<original path>.
- Logged in -> /login and /register redirect to /dashboard.
- /admin additionally requires profiles.role of admin or super_admin (checked in app/admin/layout.tsx and enforced by Postgres RLS).

## Making an admin (RBAC)

Roles live in public.profiles.role: student, admin, super_admin. New users are student by default.

Promote yourself once in Dashboard -> SQL Editor:

    update public.profiles set role = 'super_admin' where email = 'YOUR@EMAIL lowercased';

Then log out and back in, and open /admin (or Admin -> Users to change roles and edit name/college/phone). RLS policies in the migrations enforce the same checks in Postgres.

## Teams, invites and the quiz (auth-related behaviour)

- One team per user per competition. The creator is the leader.
- Adding a teammate by email creates a pending invite. They join (and count toward team size) only after accepting on their dashboard. Declining removes the invite.
- Joining with a team code is instant, but blocked if you already have a team in that competition. Delete your team (leader) or leave it (member) first.
- Team sizes: PitchGenix 1-4, Technokraft 2-4, Corporate Devs 2-4, Data Binge 1-3. Below the minimum the dashboard and event page show Registration incomplete and the prelim stays locked.
- Prelim questions are fetched server-side only after team eligibility is verified; the old API-readable student_questions view is removed. Correct answers never reach the browser. Scoring and attempt writes run through server actions with the server-only secret key.
- Each eligible student has one individual attempt per competition, independent of their teammates. Attempts have a server-controlled deadline, autosaved answers and automatic submission at expiry. The question set and answer key are snapshotted per attempt in a private table so later admin edits cannot change an active attempt's score.
- Browser proctoring records tab visibility, window focus, fullscreen exits, blocked clipboard/context-menu actions, selected shortcuts and connectivity changes. Webcam proctoring requests camera permission before an exam, runs MediaPipe face detection locally in the browser, and logs only timestamps/event types for sustained face absence, multiple visible faces, camera interruption and camera start. No video, image, audio or webcam frame is recorded, uploaded or stored. Webcam events are imperfect review signals, not proof of cheating; provide an accommodation path for students who cannot use a camera.
- Admin -> Exams configures duration, opening/closing times and publication. Admin -> Proctoring reviews browser and webcam event logs. Webcam face detection loads the MediaPipe Tasks Vision package and its model from public CDNs on first use; the model runs in-browser on the CPU.
- Target: 30 live questions per event. Add them in Admin -> Questions (single add or bulk import; format is shown on that page).

## Troubleshooting auth

**Incorrect email or password on login**

- Most common cause: wrong password, caps-lock, or extra spaces. Passwords are case-sensitive. Emails are lowercased by the login form, but the password is used exactly as typed.
- Check in Dashboard -> Authentication -> Users that the user exists and is confirmed.
- Reset it: on the login page use Forgot password, or an admin can reset via the Auth API. There is no way to view a password (it is hashed).

**Register says success but no confirmation email**

- Check Dashboard -> Authentication -> URL Configuration (step 3 above) and the spam folder.
- If Confirm email is ON, the user cannot log in until they click the emailed link. The link goes to /auth/confirm.

**Confirmation/reset link lands on the home page**

- The redirect URL is not allow-listed. Add <origin>/auth/confirm and <origin>/auth/reset exactly (including http vs https and port).

**Logged in but /admin says admins only**

- Your profiles.role is still student. Run the promote SQL above, then log out and back in.

**Teammate email lookup says no account**

- Teammates must register first with that exact email. The lookup (find_user_by_email) is case-insensitive and trims spaces, but the account must exist.

**Weird redirects or old login page after code changes**

- Kill leftover dev servers and start one fresh: stop all node processes running Next, then npm run dev. Hard-refresh the browser (Ctrl+Shift+R). Multiple stale servers on port 3000 cause exactly these symptoms.

**Could not reach the login server**

- NEXT_PUBLIC_SUPABASE_URL / publishable key missing or wrong in .env.local. Restart the dev server after editing env vars (Next.js reads them at startup).

## Run / build / check

    npm run dev        # http://localhost:3000
    npm run build
    npx tsc --noEmit

## Where things are

- lib/events.ts - event names, descriptions, team-size rules and registration status helpers
- lib/gallery.ts - gallery photos; add new ones here
- components/ - one file per home page section, plus auth/team/quiz components
- app/ - routes: / home, /events, /events/[slug], /gallery, /login, /register, /dashboard, /quiz/[slug], /admin
- public/art/ - artwork converted to WebP
- supabase/migrations/ - database migrations in apply order (see above)
- SUPABASE_SETUP.md - short setup notes (this README is the full version)

## To confirm before launch

Contacts, exact schedule/venue, and the freshers only note come from last year's brochure. Add the 30 prelim questions per event, remove or change any test/demo accounts, and set production redirect URLs.

