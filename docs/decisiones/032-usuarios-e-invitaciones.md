# ADR 032 – Usuarios e invitaciones por mail desde el panel

**Fecha:** 2026-12-05 · **Estado:** aceptada

## Contexto
Hasta ahora las personas se creaban a mano en Supabase. Hace falta invitarlas desde el panel, con su rol y sus
locales, sin que la clave de servicio de Supabase salga de Supabase (CLAUDE.md, regla 3).

## Decisión
1. Pantalla **Configuración → Usuarios** (`usuarios.ver`): lista con email, rol, locales a cargo, estado
   (activo, "todavía no entró", inactivo) y último ingreso. Datos con `public.usuarios_empresa`.
2. **Invitar** (`usuarios.invitar`): email, nombre, rol y locales. Solo se ofrecen los roles que quien invita
   puede dar (`public.roles_asignables`): nadie da más permisos que los propios.
3. El mail lo manda la **Edge Function `invitar`** (`supabase/functions/invitar`). Con la sesión de quien invita
   llama a `public.invitar_usuario` (ahí se controlan permisos); si la persona no tiene cuenta, usa la clave de
   servicio que Supabase pone en el entorno de la función para `auth.admin.inviteUserByEmail`. El panel nunca ve esa clave.
4. Si la persona ya tiene cuenta (de otra empresa), se suma directo. Si no, queda una fila en `invitaciones` y,
   al crearse la cuenta, el trigger `privado.aplicar_invitaciones` le da la membresía y los locales.
5. El mail lleva a **/bienvenida**, donde la persona elige su contraseña (con botón para verla) y entra.
   "Reenviar mail" (si todavía no entró) manda el mail para elegir contraseña.
6. **Editar** (`usuarios.editar` / `usuarios.desactivar`): rol, locales y "Puede entrar", con
   `public.guardar_membresia` y control de versión. Nadie se cambia su propio rol ni se desactiva.
7. Demo: invitar crea a la persona al instante (contraseña `demo1234`).

## Consecuencias
- En Supabase (Authentication → URL Configuration) tiene que estar permitida `https://mantenimiento-gior.vercel.app/**`.
- El correo incluido en Supabase manda 2 mails por hora y en inglés (el plan gratis no deja cambiar el texto):
  para uso real, configurar SMTP propio (ej. Resend) y los textos en español.
- La función se publica con la API de gestión de Supabase (ver BITACORA §7).
