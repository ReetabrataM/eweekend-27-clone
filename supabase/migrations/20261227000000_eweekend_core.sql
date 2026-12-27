-- E-Weekend '26: profiles (RBAC), teams, registrations, MCQ prelims
-- Events: pitchgenix, technokraft, corporate-devs, data-binge

create extension if not exists pgcrypto;

-- profiles: one row per auth user. role: 'student' | 'admin' | 'super_admin'
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  full_name text,
  college text,
  phone text,
  role text not null default 'student' check (role in ('student','admin','super_admin')),
  created_at timestamptz not null default now()
);

-- teams: one team per event registration. leader is the creator.
create table if not exists public.teams (
  id uuid primary key default gen_random_uuid(),
  event_slug text not null check (event_slug in ('pitchgenix','technokraft','corporate-devs','data-binge')),
  name text not null,
  leader_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (event_slug, leader_id)
);

create table if not exists public.team_members (
  team_id uuid not null references public.teams(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  role text not null default 'member' check (role in ('leader','member')),
  joined_at timestamptz not null default now(),
  primary key (team_id, user_id)
);

-- questions (admin-managed). correct_index is NEVER exposed to students via views/policies below.
create table if not exists public.questions (
  id uuid primary key default gen_random_uuid(),
  event_slug text not null check (event_slug in ('pitchgenix','technokraft','corporate-devs','data-binge')),
  prompt text not null,
  options jsonb not null check (jsonb_typeof(options) = 'array' and jsonb_array_length(options) = 4),
  correct_index int not null check (correct_index between 0 and 3),
  marks int not null default 1,
  sort_order int not null default 0,
  is_active boolean not null default true,
  created_by uuid references public.profiles(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- quiz attempts: one per user per event (prelim). answers stored, score computed server-side.
create table if not exists public.quiz_attempts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  event_slug text not null,
  team_id uuid references public.teams(id) on delete set null,
  answers jsonb not null default '{}'::jsonb,
  score int,
  total int,
  status text not null default 'in_progress' check (status in ('in_progress','submitted')),
  started_at timestamptz not null default now(),
  submitted_at timestamptz,
  unique (user_id, event_slug)
);

create index if not exists idx_teams_event on public.teams(event_slug, leader_id);
create index if not exists idx_members_user on public.team_members(user_id);
create index if not exists idx_questions_event on public.questions(event_slug, sort_order);
create index if not exists idx_attempts_user on public.quiz_attempts(user_id);

-- helpers for RLS (security definer avoids recursion)
create or replace function public.is_admin(uid uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles p where p.id = uid and p.role in ('admin','super_admin'));
$$;
create or replace function public.my_role(uid uuid)
returns text language sql stable security definer set search_path = public as $$
  select role from public.profiles where id = uid;
$$;
create or replace function public.is_team_member(uid uuid, tid uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.team_members tm where tm.team_id = tid and tm.user_id = uid);
$$;

alter table public.profiles enable row level security;
alter table public.teams enable row level security;
alter table public.team_members enable row level security;
alter table public.questions enable row level security;
alter table public.quiz_attempts enable row level security;

-- profiles policies
drop policy if exists "own profile" on public.profiles;
drop policy if exists "admin all profiles" on public.profiles;
create policy "own profile" on public.profiles for all to authenticated
  using (id = auth.uid()) with check (id = auth.uid());
create policy "admin all profiles" on public.profiles for all to authenticated
  using (public.is_admin(auth.uid())) with check (public.is_admin(auth.uid()));

-- teams: leader creates; members + admins read; leader updates/deletes own team
drop policy if exists "read teams" on public.teams;
drop policy if exists "create team" on public.teams;
drop policy if exists "leader updates team" on public.teams;
drop policy if exists "leader deletes team" on public.teams;
create policy "read teams" on public.teams for select to authenticated
  using (leader_id = auth.uid() or public.is_team_member(auth.uid(), id) or public.is_admin(auth.uid()));
create policy "create team" on public.teams for insert to authenticated
  with check (leader_id = auth.uid());
create policy "leader updates team" on public.teams for update to authenticated
  using (leader_id = auth.uid() or public.is_admin(auth.uid())) with check (leader_id = auth.uid() or public.is_admin(auth.uid()));
create policy "leader deletes team" on public.teams for delete to authenticated
  using (leader_id = auth.uid() or public.is_admin(auth.uid()));

-- team_members
drop policy if exists "read members" on public.team_members;
drop policy if exists "leader manages members" on public.team_members;
create policy "read members" on public.team_members for select to authenticated
  using (public.is_team_member(auth.uid(), team_id) or exists (select 1 from public.teams t where t.id = team_id and t.leader_id = auth.uid()) or public.is_admin(auth.uid()));
create policy "leader manages members" on public.team_members for all to authenticated
  using (exists (select 1 from public.teams t where t.id = team_id and t.leader_id = auth.uid()) or public.is_admin(auth.uid()))
  with check (exists (select 1 from public.teams t where t.id = team_id and t.leader_id = auth.uid()) or public.is_admin(auth.uid()));

-- questions: admins full CRUD. Students do NOT read this table directly (see student_questions view).
drop policy if exists "admin questions" on public.questions;
create policy "admin questions" on public.questions for all to authenticated
  using (public.is_admin(auth.uid())) with check (public.is_admin(auth.uid()));

-- quiz_attempts: own rows; admins all. Scoring done via server action with service role OR admin client — students can insert own in_progress row.
drop policy if exists "own attempts" on public.quiz_attempts;
drop policy if exists "admin attempts" on public.quiz_attempts;
create policy "own attempts" on public.quiz_attempts for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "admin attempts" on public.quiz_attempts for select to authenticated
  using (public.is_admin(auth.uid()));

-- student-safe view of questions (no correct_index)
create or replace view public.student_questions with (security_invoker = false) as
  select id, event_slug, prompt, options, marks, sort_order
  from public.questions where is_active = true;
grant select on public.student_questions to authenticated;

-- grants (RLS still applies)
grant select, insert, update, delete on public.profiles, public.teams, public.team_members, public.questions, public.quiz_attempts to authenticated;
grant select on public.teams, public.team_members to anon;

-- auto-create profile on signup
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, email, full_name)
  values (new.id, new.email, coalesce(new.raw_user_meta_data->>'full_name',''))
  on conflict (id) do nothing;
  return new;
end;
$$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- backfill profiles for existing users
insert into public.profiles (id, email, full_name)
select id, email, coalesce(raw_user_meta_data->>'full_name','') from auth.users
on conflict (id) do nothing;

-- remove old todos test table if present
drop table if exists public.todos;
