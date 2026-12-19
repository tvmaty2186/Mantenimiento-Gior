# ADR 139 – Eliminar a una persona para siempre y el mail en el legajo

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
- **El mail es un campo del legajo** (pedido del dueño: "cada usuario puede editar los datos de su legajo; admin o
  coordinador pueden editar o agregar mail en cualquier momento"). Se escribe en Legajo › Contacto y se guarda con
  **Guardar legajo**: en Mi legajo (la persona, en el panel) y en la ficha de otra persona (quien la gestiona).
  `public.mail_para_cambiar` valida: el propio lo cambia cada uno; el de otros, quien tiene `usuarios.editar` o
  `usuarios.invitar`, solo con roles menores y aunque estén dados de baja; formato y que no lo use otra cuenta
  (vacío = `<usuario>@sin-mail.invalid`). La Edge Function (acción `mail`) lo cambia con la clave de servicio,
  confirmado (sin mail de verificación). Primero se cambia el mail y después el resto del legajo: si el mail no se
  puede, no se guarda nada.
- **App de técnicos:** como los técnicos solo entran a la app (ADR 136), Mi credencial suma **Editar mis datos**, que
  abre **Mi legajo** (nombre, apellido, teléfono, email, vehículo, talles y nombre de usuario). Usa `public.legajo`,
  `public.guardar_legajo` y la misma Edge Function. Es JavaScript: va por actualización EAS.
- **Nombre y apellido en todos lados:** las consultas del panel que traían solo `usuarios (nombre)` (mapa de
  Seguimiento, visitas, depósitos, movimientos de stock, planes y conformidades) ahora traen también el apellido.
- Mismos límites para las dos: nunca uno mismo, solo roles menores (ADR 116), y si la persona está en otra empresa,
  el mail lo cambia un superadministrador (eliminar solo la saca de esta empresa).
- La **baja** de siempre (Puede entrar / tacho de la tabla) sigue igual: reversible y visible en **Bajas**. El botón
  nuevo se llama **Eliminar para siempre** para que no se confundan.

## Consecuencias
- Migraciones `20261219001900_eliminar_usuario_y_cambiar_mail.sql` (`privado.validar_gestion_cuenta`,
  `public.mail_para_cambiar`, `public.eliminar_usuario`) y `20261219002000_mail_propio_en_legajo.sql` (el propio mail
  y el permiso de invitar); prueba pgTAP 081.
- Edge Function `invitar` versión 4 (acciones `mail` y `eliminar`).
- Panel: campo Email en `CamposLegajo.tsx` (guardado en `guardarLegajo`), `EliminarUsuario.tsx`; `Repositorio.cambiarMail` y `Repositorio.eliminarUsuario` (demo y
  Supabase). En modo demo, Personal muestra el apellido como en producción.
- App: `src/app/mi-legajo.tsx`, `src/lib/legajo.ts`, `src/utils/legajo.ts` (con prueba). Quien queda eliminado no
  puede renovar la sesión y, sin membresía, no ve datos.
