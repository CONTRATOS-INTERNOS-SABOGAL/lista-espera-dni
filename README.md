# Cola de atención EsSalud

Aplicación con una página pública para registrar personas y consultar la cola compartida entre dispositivos, más un panel de administración protegido. Esta versión usa tablas nuevas: `essalud_waiting_list` y `essalud_waiting_list_admins`. Las tablas anteriores permanecen intactas.

## 1. Crear las tablas y políticas nuevas

En Supabase abre **SQL Editor → New query**. Copia y ejecuta el contenido completo del archivo [`supabase-setup.sql`](supabase-setup.sql).

La página pública guarda los registros en esta tabla nueva y consulta solo nombres y apellidos de quienes siguen esperando. El DNI solo se puede leer con una sesión autenticada que también esté autorizada como administrador. La cola pública se actualiza cada 15 segundos para no transmitir el DNI en eventos de tiempo real.

En el panel de administración se puede cambiar cada registro entre **En espera**, **Atendido**, **Completado** y **Observado**, y filtrar la lista por cualquiera de esos estados. Si la tabla ya existía, vuelve a ejecutar el archivo SQL completo para actualizar la restricción de estados.

## 2. Crear y autorizar la cuenta administradora

1. En Supabase abre **Authentication → Users** y crea una cuenta con correo y contraseña. No compartas la contraseña.
2. Autoriza ese usuario ejecutando esta consulta en **SQL Editor**. Cambia `TU_CORREO` por el correo exacto de la cuenta:

   ```sql
   insert into public.essalud_waiting_list_admins (user_id)
   select id
   from auth.users
   where email = 'TU_CORREO'
   on conflict do nothing
   returning user_id;
   ```

3. Inicia sesión en la [página de administración](https://antonioduenasvalcarcel98-lab.github.io/lista-espera-dni/admin.html).

La cola pública muestra nombres y apellidos a los visitantes. Asegúrate de contar con autorización para publicar esos datos. La aplicación usa una clave publicable con RLS; nunca pongas una clave `service_role` en el navegador.

El cliente Supabase incluido localmente se distribuye bajo licencia MIT; consulta [`SUPABASE-LICENSE.txt`](SUPABASE-LICENSE.txt).
