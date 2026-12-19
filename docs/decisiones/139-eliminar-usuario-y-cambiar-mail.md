# ADR 139 – Eliminar a una persona para siempre y cambiarle el mail

**Fecha:** 2026-12-19 · **Estado:** aceptada · **Completa:** ADR 112 (alta con contraseña), ADR 116 (jerarquía de roles).

El dueño pidió (19/12) que el administrador o el coordinador puedan gestionar del todo a las personas de un rol menor:
"eliminar, cambiar contraseña, cargar o editar el perfil completo". Contraseña, legajo, rol y locales ya existían
(ADR 093, 112 y 116). Faltaban **eliminar** y **cambiar el mail**.

## Decisión
- **Eliminar para siempre** (ficha de la persona, botón rojo con confirmación). La cuenta **no se borra**: OT, firmas,
  movimientos y auditoría la nombran y son evidencia inmutable (regla 4). En cambio:
  - `public.eliminar_usuario(empresa, usuario)` la saca de la empresa: borra la membresía (con sus locales y técnicos
    a cargo), sus locales y especialidades de técnico, áreas de solicitudes y preferencias de avisos; apaga sus
    celulares y avisos web y la quita de los planes de mantenimiento. No deja si tiene **OT abiertas** o
    **herramientas a cargo**, ni con el último administrador (lo cuida el disparador de siempre).
  - Si no queda en ninguna otra empresa, se **cierra la cuenta**: la base le cambia el nombre de usuario por
    `eliminado-…` y la Edge Function `invitar` (acción `eliminar`) la bloquea y le pone un mail interno
    `eliminado-<id>@sin-mail.invalid`. Así el mail y el usuario quedan libres para dar de alta a otra persona o a la
    misma con una cuenta nueva.
- **Cambiar mail** (ficha, **Cambiar mail**): `public.mail_para_cambiar` valida (permiso `usuarios.editar`, jerarquía,
  formato, que no lo use otra cuenta; vacío = `<usuario>@sin-mail.invalid`) y la Edge Function (acción `mail`) lo
  cambia con la clave de servicio, confirmado (sin mail de verificación: lo carga quien gestiona).
- Mismos límites para las dos: nunca uno mismo, solo roles menores (ADR 116), y si la persona está en otra empresa,
  el mail lo cambia un superadministrador (eliminar solo la saca de esta empresa).
- La **baja** de siempre (Puede entrar / tacho de la tabla) sigue igual: reversible y visible en **Bajas**. El botón
  nuevo se llama **Eliminar para siempre** para que no se confundan.

## Consecuencias
- Migración `20261219001900_eliminar_usuario_y_cambiar_mail.sql` (`privado.validar_gestion_cuenta`,
  `public.mail_para_cambiar`, `public.eliminar_usuario`); prueba pgTAP 081.
- Edge Function `invitar` versión 4 (acciones `mail` y `eliminar`).
- Panel: `CambiarMail.tsx`, `EliminarUsuario.tsx`; `Repositorio.cambiarMail` y `Repositorio.eliminarUsuario` (demo y
  Supabase). En modo demo, Personal muestra el apellido como en producción.
- Sin cambios en la app de técnicos: quien queda eliminado no puede renovar la sesión y, sin membresía, no ve datos.
