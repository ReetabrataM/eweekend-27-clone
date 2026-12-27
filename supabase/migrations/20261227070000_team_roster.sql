-- Names-only roster for teammates: RPC returning id, name, role, status for accepted+pending members of teams the caller belongs to.
create or replace function public.get_team_roster(tid uuid)
returns table(user_id uuid, full_name text, role text, status text)
language plpgsql security definer set search_path=public as $$
declare v_uid uuid:=auth.uid();
begin
  if v_uid is null then raise exception 'Login required'; end if;
  if not exists(select 1 from public.team_members tm where tm.team_id=tid and tm.user_id=v_uid and tm.status='accepted')
     and not exists(select 1 from public.teams t where t.id=tid and t.leader_id=v_uid) then
    raise exception 'You are not on this team';
  end if;
  return query
    select tm.user_id, coalesce(nullif(p.full_name,''), 'Member'), tm.role, tm.status
    from public.team_members tm join public.profiles p on p.id=tm.user_id
    where tm.team_id=tid and tm.status in ('accepted','pending')
    order by case when tm.role='leader' then 0 else 1 end, tm.joined_at;
end; $$;
grant execute on function public.get_team_roster(uuid) to authenticated;
