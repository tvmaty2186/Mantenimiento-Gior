# ADR 102 – Ingreso con nombre de usuario sin mostrar el mail

**Fecha:** 2026-12-15 · **Estado:** aceptada (revisión como admin; reemplaza la parte de ingreso del ADR 093).

## Contexto
El ADR 093 permitió entrar con el nombre de usuario. Para eso, `public.email_para_ingresar(usuario)` devolvía el mail
de la persona a cualquiera, sin sesión. Adivinando un usuario (son predecibles: inicial y apellido) se conocía su mail.

## Decisión
- Nueva función `public.ingresar_con_usuario(usuario, contraseña)`: devuelve el mail **solo si la contraseña es
  correcta** (se compara con la que guarda Supabase Auth, con `pgcrypto`). Si no, devuelve nada, igual que para un
  usuario que no existe.
- Límite de intentos fallidos (tabla `privado.intentos_ingreso`, que nadie puede leer):
  5 por nombre de usuario y 30 por IP en 15 minutos. Pasado el límite responde
  "Demasiados intentos. Esperá 15 minutos y probá de nuevo." (código 53400). Entrar bien borra las fallas de ese usuario.
  Los registros de más de un día se borran solos.
- Se borra `public.email_para_ingresar`.
- El panel (`apps/web/src/lib/datos/supabase.ts`) y la app (`apps/mobile/src/app/ingresar.tsx`) usan la función nueva;
  después entran como siempre con `signInWithPassword`. Entrar con el mail no cambia.

## Consecuencias
- Una app instalada vieja que no recibió la actualización no puede entrar con el usuario (sí con el mail) hasta
  actualizarse (EAS Update al canal preview).
- En el panel la IP que ve la base es la de Vercel, así que el límite por IP cuenta junto a todos los que entran desde
  el panel; el límite por usuario es el que protege a cada persona.
- Migración `20261215000700_ingreso_con_usuario.sql`; prueba `supabase/tests/database/056_ingreso_con_usuario.sql`.
