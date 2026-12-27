-- Connection test table (step 8). Safe to drop after testing:
-- drop table if exists public.todos;
create table if not exists public.todos (
  id bigint generated always as identity primary key,
  title text not null,
  created_at timestamptz not null default now()
);
alter table public.todos enable row level security;
grant select on public.todos to anon;
grant select, insert, update, delete on public.todos to authenticated;
drop policy if exists "Anyone can read todos" on public.todos;
create policy "Anyone can read todos" on public.todos for select to anon, authenticated using (true);
insert into public.todos (title) select 'Test todo from E-Weekend app' where not exists (select 1 from public.todos);