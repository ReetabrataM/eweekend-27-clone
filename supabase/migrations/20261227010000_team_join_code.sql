-- Teams: unique join code + 4-member cap (leader + 3)
alter table public.teams add column if not exists join_code text;

-- backfill existing teams
update public.teams set join_code = upper(substr(replace(gen_random_uuid()::text,'-',''),1,8))
where join_code is null;

create unique index if not exists idx_teams_join_code on public.teams(join_code);
alter table public.teams alter column join_code set not null;
alter table public.teams alter column join_code set default upper(substr(replace(gen_random_uuid()::text,'-',''),1,8));

-- enforce max 4 members per team
create or replace function public.enforce_team_size()
returns trigger language plpgsql as $$
begin
  if (select count(*) from public.team_members where team_id = NEW.team_id) >= 4 then
    raise exception 'Team is full (maximum 4 members)' using errcode = 'check_violation';
  end if;
  return NEW;
end;
$$;
drop trigger if exists trg_team_size on public.team_members;
create trigger trg_team_size before insert on public.team_members
  for each row execute function public.enforce_team_size();

-- join an existing team by its unique code. Returns the team row.
create or replace function public.join_team_by_code(code text)
returns public.teams language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  v_team public.teams;
  v_normalized text := upper(trim(code));
begin
  if v_uid is null then raise exception 'Login required'; end if;
  select * into v_team from public.teams where join_code = v_normalized;
  if v_team.id is null then raise exception 'No team found with that code'; end if;
  if exists (select 1 from public.teams t where t.event_slug = v_team.event_slug and t.leader_id = v_uid) then
    raise exception 'You already lead a team in this event';
  end if;
  if exists (select 1 from public.team_members tm join public.teams t on t.id = tm.team_id
             where tm.user_id = v_uid and t.event_slug = v_team.event_slug) then
    raise exception 'You are already in a team for this event';
  end if;
  if (select count(*) from public.team_members where team_id = v_team.id) >= 4 then
    raise exception 'This team is full (maximum 4 members)';
  end if;
  insert into public.team_members(team_id, user_id, role) values (v_team.id, v_uid, 'member')
  on conflict do nothing;
  return v_team;
end;
$$;
grant execute on function public.join_team_by_code(text) to authenticated;