# Lista de espera

Aplicación web sencilla para registrar personas en una cola de espera por orden de llegada. Cada registro requiere un DNI español válido, nombre y todos los apellidos; no se permiten DNI duplicados.

## Uso

Abre `index.html` en un navegador moderno. Los registros se guardan en Supabase y se pueden consultar y eliminar desde todos los dispositivos conectados a la aplicación.

La aplicación maneja datos personales: úsala solo en un dispositivo de confianza y borra los registros cuando ya no sean necesarios. Para una cola compartida entre varias personas, hace falta conectarla a un servicio seguro con control de acceso y una política de retención de datos.

## Configuración de Supabase

En el SQL Editor del proyecto, crea las columnas y permisos con:

```sql
create table if not exists public.waiting_list (
  id uuid primary key default gen_random_uuid(),
  dni text unique not null,
  first_name text not null,
  last_name text not null,
  created_at timestamptz not null default now()
);

alter table public.waiting_list enable row level security;

grant usage on schema public to anon;
grant select, insert, delete on public.waiting_list to anon;

create policy "Public read waiting list"
on public.waiting_list for select to anon using (true);

create policy "Public insert waiting list"
on public.waiting_list for insert to anon with check (true);

create policy "Public delete waiting list"
on public.waiting_list for delete to anon using (true);

alter publication supabase_realtime add table public.waiting_list;
```
