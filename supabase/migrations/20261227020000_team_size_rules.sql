-- Per-event max team size (min is a UI/status rule; max is enforced for every insert).
-- pitchgenix 1-4, technokraft 2-4, corporate-devs 2-4, data-binge 1-3
create or replace function public.enforce_team_size()
returns trigger language plpgsql as $$
declare
  v_max int;
  v_slug text;
begin
  select event_slug into v_slug from public.teams where id = NEW.team_id;
  v_max := case v_slug when 'data-binge' then 3 else 4 end;
  if (select count(*) from public.team_members where team_id = NEW.team_id) >= v_max then
    raise exception 'Team is full (maximum % members for this event)', v_max using errcode = 'check_violation';
  end if;
  return NEW;
end;
$$;
-- also tighten join_team_by_code to respect per-event max
create or replace function public.join_team_by_code(code text)
returns public.teams language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  v_team public.teams;
  v_max int;
begin
  if v_uid is null then raise exception 'Login required'; end if;
  select * into v_team from public.teams where join_code = upper(trim(code));
  if v_team.id is null then raise exception 'No team found with that code'; end if;
  if exists (select 1 from public.teams t where t.event_slug = v_team.event_slug and t.leader_id = v_uid) then
    raise exception 'You already lead a team in this event';
  end if;
  if exists (select 1 from public.team_members tm join public.teams t on t.id = tm.team_id
             where tm.user_id = v_uid and t.event_slug = v_team.event_slug) then
    raise exception 'You are already in a team for this event';
  end if;
  v_max := case v_team.event_slug when 'data-binge' then 3 else 4 end;
  if (select count(*) from public.team_members where team_id = v_team.id) >= v_max then
    raise exception 'This team is full (maximum % members)', v_max;
  end if;
  insert into public.team_members(team_id, user_id, role) values (v_team.id, v_uid, 'member')
  on conflict do nothing;
  return v_team;
end;
$$;
grant execute on function public.join_team_by_code(text) to authenticated;