-- Safe teammate lookup: any logged-in user can find id+name by exact email (no phone/role exposure).
create or replace function public.find_user_by_email(p_email text)
returns table(id uuid, email text, full_name text)
language plpgsql security definer set search_path=public as $$
begin
  if auth.uid() is null then raise exception 'Login required'; end if;
  return query select p.id, p.email, p.full_name from public.profiles p where lower(p.email) = lower(trim(p_email));
end; $$;
grant execute on function public.find_user_by_email(text) to authenticated;
