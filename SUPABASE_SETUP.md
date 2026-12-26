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
- Prelim: /quiz/<slug> — MCQ, 30 questions target, auto-saves progress, submits once, score shown to student.
  Questions are served via student_questions view (NO correct answer exposed). Scoring happens in a server action.
- Admin (RBAC): /admin — Overview | Users | Questions | Registrations.
  Roles in public.profiles.role: student / admin / super_admin. Enforced by Postgres RLS + app layout check.
  Promote yourself: run once in SQL Editor:
    update public.profiles set role='super_admin' where email='YOUR@EMAIL';
  Then Admin -> Users can change roles + edit name/college/phone. Questions: add/edit/delete or bulk-import
  (format shown on the Questions page). Overview shows live question count per event (target 30).

## Database (already pushed to hosted project)
Migration: supabase/migrations/20261227000000_eweekend_core.sql
Tables: profiles, teams, team_members, questions, quiz_attempts (+ student_questions view).
