create table if not exists public.essalud_waiting_list (
  id uuid primary key default gen_random_uuid(),
  dni text not null unique check (dni ~ '^[0-9]{8}$'),
  first_name text not null,
  last_name text not null,
  status text not null default 'waiting',
  created_at timestamptz not null default now(),
  attended_at timestamptz
);

alter table public.essalud_waiting_list
  drop constraint if exists essalud_waiting_list_status_check;
alter table public.essalud_waiting_list
  add constraint essalud_waiting_list_status_check
  check (status in ('waiting', 'attended', 'completed', 'observed'));

create table if not exists public.essalud_waiting_list_admins (
  user_id uuid primary key references auth.users(id) on delete cascade
);

alter table public.essalud_waiting_list enable row level security;
alter table public.essalud_waiting_list_admins enable row level security;

create or replace function public.is_essalud_waiting_list_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.essalud_waiting_list_admins
    where user_id = (select auth.uid())
  );
$$;

revoke all on public.essalud_waiting_list from anon, authenticated;
revoke all on public.essalud_waiting_list_admins from anon, authenticated;
revoke all on function public.is_essalud_waiting_list_admin() from public, anon, authenticated;

grant usage on schema public to anon, authenticated;
grant select (first_name, last_name, created_at, status)
  on public.essalud_waiting_list to anon;
grant insert (dni, first_name, last_name)
  on public.essalud_waiting_list to anon;
grant insert on public.essalud_waiting_list to authenticated;
grant select, delete on public.essalud_waiting_list to authenticated;
grant update (status, attended_at)
  on public.essalud_waiting_list to authenticated;
grant execute on function public.is_essalud_waiting_list_admin() to authenticated;

drop policy if exists "Public can view waiting names" on public.essalud_waiting_list;
drop policy if exists "Public can view registered statuses" on public.essalud_waiting_list;
drop policy if exists "Public can add waiting entries" on public.essalud_waiting_list;
drop policy if exists "Authorized admins can add waiting entries" on public.essalud_waiting_list;
drop policy if exists "Authorized admins can view all entries" on public.essalud_waiting_list;
drop policy if exists "Authorized admins can update entries" on public.essalud_waiting_list;
drop policy if exists "Authorized admins can delete entries" on public.essalud_waiting_list;

create policy "Public can view registered statuses"
on public.essalud_waiting_list
for select to anon
using (true);

create policy "Public can add waiting entries"
on public.essalud_waiting_list
for insert to anon
with check (status = 'waiting');

create policy "Authorized admins can add waiting entries"
on public.essalud_waiting_list
for insert to authenticated
with check (
  (select public.is_essalud_waiting_list_admin())
  and status = 'waiting'
);

create policy "Authorized admins can view all entries"
on public.essalud_waiting_list
for select to authenticated
using ((select public.is_essalud_waiting_list_admin()));

create policy "Authorized admins can update entries"
on public.essalud_waiting_list
for update to authenticated
using ((select public.is_essalud_waiting_list_admin()))
with check ((select public.is_essalud_waiting_list_admin()));

create policy "Authorized admins can delete entries"
on public.essalud_waiting_list
for delete to authenticated
using ((select public.is_essalud_waiting_list_admin()));

do $$
begin
  if not exists (
    select 1
    from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'essalud_waiting_list'
  ) then
    alter publication supabase_realtime
      add table public.essalud_waiting_list;
  end if;
end
$$;

notify pgrst, 'reload schema';
