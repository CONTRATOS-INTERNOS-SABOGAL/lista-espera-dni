# Lista de espera

Aplicación web sencilla para registrar personas en una cola de espera por orden de llegada. Cada registro requiere un DNI español válido, nombre y todos los apellidos; no se permiten DNI duplicados.

## Uso

Abre `index.html` en un navegador moderno. Los registros se guardan en Supabase y se pueden consultar y eliminar desde todos los dispositivos conectados a la aplicación.

La aplicación maneja datos personales: úsala solo en un dispositivo de confianza y borra los registros cuando ya no sean necesarios. Para una cola compartida entre varias personas, hace falta conectarla a un servicio seguro con control de acceso y una política de retención de datos.

## Configuración de Supabase

En el SQL Editor del proyecto, crea las columnas y permisos con:

```sql
alter table "public"."antonioduenasvalcarcel98-lab's Project"
  add column if not exists dni text,
  add column if not exists first_name text,
  add column if not exists last_name text;

alter table "public"."antonioduenasvalcarcel98-lab's Project"
  add constraint unique_waiting_dni unique (dni);

alter table "public"."antonioduenasvalcarcel98-lab's Project" enable row level security;

grant usage on schema public to anon;
grant select, insert, delete on "public"."antonioduenasvalcarcel98-lab's Project" to anon;
alter publication supabase_realtime add table "public"."antonioduenasvalcarcel98-lab's Project";

create policy "Public read waiting list"
on "public"."antonioduenasvalcarcel98-lab's Project"
for select to anon using (true);

create policy "Public insert waiting list"
on "public"."antonioduenasvalcarcel98-lab's Project"
for insert to anon with check (true);

create policy "Public delete waiting list"
on "public"."antonioduenasvalcarcel98-lab's Project"
for delete to anon using (true);
```
