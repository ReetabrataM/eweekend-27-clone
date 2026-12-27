# Supabase setup (direct / hosted project — no Docker)

Project: bhodagadha@gmail.com's Project (`xvezsclcgujsdhufqncb`)
URL: https://xvezsclcgujsdhufqncb.supabase.co

## One-time steps you do yourself
1. In your terminal: `npx supabase login`  (opens browser sign-in)
2. `npx supabase link --project-ref xvezsclcgujsdhufqncb`
3. Add your secret key to `.env.local` yourself (never paste it in chat):
   https://supabase.com/dashboard/project/xvezsclcgujsdhufqncb/settings/api-keys
4. In Supabase Dashboard → Authentication → URL Configuration, add redirect:
   `http://localhost:3000/auth/confirm` (and your production URL later)

## Create the test table
After login+link, either run the migration in `supabase/migrations/`, or paste
that SQL into Dashboard → SQL Editor → Run. Then tell me whether to keep or drop `todos`:
- Keep: we will build features on it.
- Drop: run `drop table public.todos;` in SQL Editor.

## Run the app
`npm run dev` then open http://localhost:3000 — try /register, /login, /dashboard.
Note: the first Supabase plugin/MCP call opens a Supabase sign-in in your browser.
If the plugin needs a restart to load, restart Freecode, then say "continue with Supabase".
## E-Weekend flows (added)
- Student: /register -> /login -> /dashboard (name/email, per-event registered?, team, leader?, prelim status)
- Public event pages: /events and /events/<slug> (pitchgenix, technokraft, corporate-devs, data-binge).
  Home carousel "Open event page" / "View event & register" goes to the event page.
  Not logged in: event page shows Register/Login. Logged in: team-name form (you are leader) + teammate emails.
- Prelim: /quiz/<slug> — MCQ, 30 questions target, individual attempt, server-timed autosave and submission.
  Questions are fetched server-side after eligibility verification; correct answers never reach the browser.
- Admin (RBAC): /admin — Overview | Users | Questions | Registrations | Exams | Proctoring.
  Roles in public.profiles.role: student / admin / super_admin. Enforced by Postgres RLS + app layout check.
  Promote yourself: run once in SQL Editor:
    update public.profiles set role='super_admin' where email='YOUR@EMAIL';
  Then Admin -> Users can change roles + edit name/college/phone. Questions: add/edit/delete or bulk-import
  (format shown on the Questions page). Overview shows live question count per event (target 30).

## Database (already pushed to hosted project)
Latest migrations: `20261227090000_secure_individual_exams.sql` followed by `20261227130000_webcam_proctoring_events.sql`.
Tables: profiles, teams, team_members, questions, quiz_attempts, exam_configs, proctor_events. The legacy student_questions view is removed by the secure-exams migration; quiz_attempt_questions stores private per-attempt question snapshots.

---

Short version. The full step-by-step auth guide is in README.md (Environment variables, Database setup, Auth setup in the Supabase Dashboard, Troubleshooting auth). Read that first if login/register/admin breaks.

Project: bhodagadha@gmail.com's Project (xvezsclcgujsdhufqncb)
URL: https://xvezsclcgujsdhufqncb.supabase.co

## Auth checklist (the parts people miss)

1. .env.local has NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, SUPABASE_SECRET_KEY. Secret key is server-only, never in chat or git.
2. Migrations applied: npx supabase db push --yes --remote (11 files in supabase/migrations/).
3. Dashboard -> Authentication -> URL Configuration: Site URL http://localhost:3000, Redirect URLs include /auth/confirm, /auth/reset, /auth/reset-form, /dashboard, /login (plus production equivalents).
4. Email provider enabled. Confirm-email ON or OFF both work if redirect URLs are allow-listed.
5. Promote admin: update public.profiles set role='super_admin' where email='YOUR@EMAIL'; then re-login.
6. If behaviour looks stale, kill extra Next dev servers, start one fresh npm run dev, hard-refresh (Ctrl+Shift+R).

Hosted project only. No Docker, no storage, no edge functions needed for auth.


## Google sign-in setup
1. In Google Cloud Console, create an OAuth 2.0 Client ID (Web application).
2. Add the Supabase Auth callback URL shown in Supabase Dashboard → Authentication → Providers → Google. It will be `https://<project-ref>.supabase.co/auth/v1/callback` for this hosted project.
3. Enable Google under Supabase Dashboard → Authentication → Providers → Google and enter the Google Client ID and Client Secret there. Do not put the Google Client Secret in the Next.js client environment.
4. In Supabase Dashboard → Authentication → URL Configuration, allow-list `http://localhost:3000/auth/confirm` and the production `/auth/confirm` URL.
5. The app uses Google OAuth through Supabase Auth and returns to `/dashboard` (or the safe internal `next` destination).

## Individual examinations and browser proctoring
Apply the new migration `20261227090000_secure_individual_exams.sql` after the existing migrations. It creates per-competition exam settings (30-minute default, published), adds server-controlled deadlines and violation counts to individual quiz attempts, and creates `proctor_events` for browser activity audit logs and private `quiz_attempt_questions` snapshots.

Set `SUPABASE_SECRET_KEY` in `.env.local` to a server-only Supabase secret key (or legacy service-role key). Do not prefix it with `NEXT_PUBLIC_` and never commit it. Quiz start/save/submit and proctor-event writes now require this key; the server client deliberately fails closed if it is absent.

The browser proctoring layer records tab visibility changes, window blur, fullscreen exits, blocked clipboard/context-menu actions, selected blocked shortcuts and network connectivity changes. It does not use webcam, microphone or biometric data. Browser events are signals for administrator review, not proof of misconduct. Students have individual attempts; team registration only determines eligibility.


## Webcam proctoring migration

After applying the individual-exam migration, apply `20261227130000_webcam_proctoring_events.sql` to allow metadata-only webcam event types. Webcam frames are processed in the student's browser with MediaPipe Face Detector. The application does not upload or store webcam video, images, or audio. Camera permission is required before starting an exam; use HTTPS in production (localhost is permitted for development). Students who cannot use a webcam need an organiser-approved alternative/accommodation.

### Visible mobile-phone proctoring

The quiz webcam flow also loads MediaPipe EfficientDet-Lite0 in the student's browser to look for the COCO `cell phone` object class. It requires repeated detections for 3.5 seconds before logging `webcam_phone_detected`, with a 60-second per-browser cooldown. Frames are processed locally and are not uploaded or recorded. Apply migration `20261227150000_phone_detection_event.sql` after the existing webcam migration. This is a best-effort visual signal only: false positives and missed phones are possible, and devices outside the camera view cannot be detected.
