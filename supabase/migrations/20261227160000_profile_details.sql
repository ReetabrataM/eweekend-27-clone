-- Student profile details used by profile completion and team-member lookup.
alter table public.profiles
  add column if not exists department text,
  add column if not exists year text;

create or replace function public.find_users_by_name(p_name text)
returns table(id uuid, email text, full_name text, phone text, department text, year text)
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'Login required'; end if;
  return query
    select p.id, p.email, p.full_name, p.phone, p.department, p.year
    from public.profiles p
    where coalesce(nullif(trim(p.full_name), ''), '') ilike '%' || trim(p_name) || '%'
    order by p.full_name asc
    limit 8;
end; $$;
grant execute on function public.find_users_by_name(text) to authenticated;
