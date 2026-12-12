# Lista de espera

Aplicación web sencilla para registrar personas en una cola de espera por orden de llegada. Cada registro requiere un DNI español válido, nombre y todos los apellidos; no se permiten DNI duplicados.

## Uso

Abre `index.html` en un navegador moderno para añadirte y consultar la cola compartida. El administrador gestiona los registros desde `admin.html`.

La cola pública muestra nombres y posiciones; el DNI queda reservado al panel de administración. Define un plazo para borrar los datos personales cuando ya no sean necesarios.

## Configuración de Supabase

Ejecuta esta migración en el SQL Editor. La cola pública solo podrá insertar registros y leer nombres/posiciones; solo usuarios incluidos en `waiting_list_admins` podrán consultar DNI y borrar registros.

```sql
create table if not exists public.waiting_list (
  id uuid primary key default gen_random_uuid(),
  dni text unique not null,
  first_name text not null,
  last_name text not null,
  created_at timestamptz not null default now()
);

alter table public.waiting_list
  add column if not exists dni text,
  add column if not exists first_name text,
  add column if not exists last_name text,
  add column if not exists created_at timestamptz not null default now();

create unique index if not exists waiting_list_dni_unique
  on public.waiting_list (dni);

create table if not exists public.waiting_list_admins (
  user_id uuid primary key references auth.users(id) on delete cascade
);

alter table public.waiting_list_admins enable row level security;
revoke all on public.waiting_list_admins from anon, authenticated;

create or replace function public.is_waiting_list_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.waiting_list_admins
    where user_id = (select auth.uid())
  );
$$;

revoke all on function public.is_waiting_list_admin() from public, anon, authenticated;
grant execute on function public.is_waiting_list_admin() to authenticated;

alter table public.waiting_list enable row level security;

drop policy if exists "Public read waiting list" on public.waiting_list;
drop policy if exists "Public insert waiting list" on public.waiting_list;
drop policy if exists "Public delete waiting list" on public.waiting_list;
drop policy if exists "Public queue view" on public.waiting_list;
drop policy if exists "Public queue insert" on public.waiting_list;
drop policy if exists "Authorized admins read queue" on public.waiting_list;
drop policy if exists "Authorized admins delete queue" on public.waiting_list;

revoke all on public.waiting_list from anon, authenticated;
grant usage on schema public to anon, authenticated;
grant select (id, first_name, last_name, created_at) on public.waiting_list to anon;
grant insert (dni, first_name, last_name) on public.waiting_list to anon;
grant select, delete on public.waiting_list to authenticated;

create policy "Public queue view"
on public.waiting_list for select to anon using (true);

create policy "Public queue insert"
on public.waiting_list for insert to anon with check (true);

create policy "Authorized admins read queue"
on public.waiting_list for select to authenticated
using ((select public.is_waiting_list_admin()));

create policy "Authorized admins delete queue"
on public.waiting_list for delete to authenticated
using ((select public.is_waiting_list_admin()));

do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'waiting_list'
  ) then
    alter publication supabase_realtime add table public.waiting_list;
  end if;
end
$$;

notify pgrst, 'reload schema';
```

### Crear el acceso de administrador

1. En Supabase, abre **Authentication → Users** y crea el usuario administrador con su correo y contraseña. Confirma su correo si Supabase lo solicita y no compartas esa contraseña.
2. Sustituye `CORREO_ADMIN` en esta consulta por ese correo y ejecútala en SQL Editor:

   ```sql
   insert into public.waiting_list_admins (user_id)
   select id from auth.users where email = 'CORREO_ADMIN'
   on conflict do nothing;
   ```
3. Inicia sesión en `admin.html`. La página pública es `index.html`.

La cola pública muestra nombres y posiciones sin el DNI; cualquier persona que tenga el enlace puede ver esos nombres y registrar una entrada. El panel de administración y el DNI están protegidos por autenticación y políticas de base de datos.
