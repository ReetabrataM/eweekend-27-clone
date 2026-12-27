-- Individual competition exams, browser-proctoring audit events, and hardened RLS.
-- Apply after the existing E-Weekend migrations.

create table if not exists public.exam_configs (
  id uuid primary key default gen_random_uuid(),
  event_slug text not null unique check (event_slug in ('pitchgenix','technokraft','corporate-devs','data-binge')),
  duration_seconds integer not null default 1800 check (duration_seconds between 60 and 14400),
  opens_at timestamptz,
  closes_at timestamptz,
  is_published boolean not null default true,
  updated_at timestamptz not null default now()
);

insert into public.exam_configs (event_slug)
values ('pitchgenix'), ('technokraft'), ('corporate-devs'), ('data-binge')
on conflict (event_slug) do nothing;

alter table public.quiz_attempts
  add column if not exists deadline_at timestamptz,
  add column if not exists last_activity_at timestamptz,
  add column if not exists violation_count integer not null default 0 check (violation_count >= 0);

create table if not exists public.proctor_events (
  id uuid primary key default gen_random_uuid(),
  attempt_id uuid not null references public.quiz_attempts(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  event_type text not null check (event_type in (
    'tab_hidden','window_blur','fullscreen_exit','copy_blocked','paste_blocked',
    'cut_blocked','context_menu_blocked','shortcut_blocked','network_offline','network_online'
  )),
  severity text not null default 'warning' check (severity in ('info','warning','serious')),
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists idx_exam_configs_event on public.exam_configs(event_slug);
create index if not exists idx_attempts_deadline on public.quiz_attempts(deadline_at) where status = 'in_progress';
create index if not exists idx_proctor_events_attempt on public.proctor_events(attempt_id, created_at desc);
create index if not exists idx_proctor_events_user on public.proctor_events(user_id, created_at desc);

alter table public.exam_configs enable row level security;
alter table public.proctor_events enable row level security;

-- Published exam configuration is readable by authenticated students; admins manage it.
drop policy if exists "published exam config read" on public.exam_configs;
drop policy if exists "admins manage exam config" on public.exam_configs;
create policy "published exam config read" on public.exam_configs
  for select to authenticated using (is_published or public.is_admin(auth.uid()));
create policy "admins manage exam config" on public.exam_configs
  for all to authenticated using (public.is_admin(auth.uid())) with check (public.is_admin(auth.uid()));
grant select on public.exam_configs to authenticated;
grant insert, update, delete on public.exam_configs to authenticated;

-- Proctoring events are server-written using the service key and admin-readable only.
drop policy if exists "admins read proctor events" on public.proctor_events;
create policy "admins read proctor events" on public.proctor_events
  for select to authenticated using (public.is_admin(auth.uid()));
grant select on public.proctor_events to authenticated;
revoke insert, update, delete on public.proctor_events from anon, authenticated;

-- A student can read only their own attempt. All writes and scoring go through
-- authenticated server actions using the server-only Supabase secret key.
drop policy if exists "own attempts" on public.quiz_attempts;
drop policy if exists "admin attempts" on public.quiz_attempts;
create policy "students read own attempts" on public.quiz_attempts
  for select to authenticated using (user_id = auth.uid());
create policy "admins read attempts" on public.quiz_attempts
  for select to authenticated using (public.is_admin(auth.uid()));
revoke insert, update, delete on public.quiz_attempts from anon, authenticated;
grant select on public.quiz_attempts to authenticated;

-- Prevent users from inserting or changing their own role through the profile table.
drop policy if exists "own profile" on public.profiles;
drop policy if exists "admin all profiles" on public.profiles;
create policy "students read own profile" on public.profiles
  for select to authenticated using (id = auth.uid());
create policy "admins manage profiles" on public.profiles
  for all to authenticated using (public.is_admin(auth.uid())) with check (public.is_admin(auth.uid()));
revoke insert, update, delete on public.profiles from anon, authenticated;
grant select on public.profiles to authenticated;

-- Keep Google OAuth profile creation compatible with Google's standard metadata keys.
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, email, full_name)
  values (
    new.id,
    coalesce(new.email, ''),
    coalesce(new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'name', new.raw_user_meta_data->>'preferred_username', '')
  )
  on conflict (id) do update set
    email = excluded.email,
    full_name = case
      when coalesce(public.profiles.full_name, '') = '' then excluded.full_name
      else public.profiles.full_name
    end;
  return new;
end;
$$;


-- Do not leave the legacy student view as an API-readable question bank.
-- Questions are now fetched on the server only after the student is eligible.
revoke all on public.student_questions from anon, authenticated;
drop view if exists public.student_questions;

-- Freeze the question set and answer key at attempt start. These rows are never
-- readable through the student API; server actions use the service-only client.
create table if not exists public.quiz_attempt_questions (
  id uuid primary key default gen_random_uuid(),
  attempt_id uuid not null references public.quiz_attempts(id) on delete cascade,
  question_id uuid not null,
  prompt text not null,
  options jsonb not null check (jsonb_typeof(options) = 'array' and jsonb_array_length(options) = 4),
  correct_index integer not null check (correct_index between 0 and 3),
  marks integer not null default 1,
  sort_order integer not null default 0,
  unique (attempt_id, question_id)
);
create index if not exists idx_attempt_questions_order on public.quiz_attempt_questions(attempt_id, sort_order);
alter table public.quiz_attempt_questions enable row level security;
revoke all on public.quiz_attempt_questions from anon, authenticated;

grant all on public.exam_configs, public.proctor_events, public.quiz_attempt_questions, public.quiz_attempts to service_role;
grant select on public.questions, public.teams, public.team_members, public.profiles to service_role;
