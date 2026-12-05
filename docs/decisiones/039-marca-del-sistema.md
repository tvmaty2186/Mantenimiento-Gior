# ADR 039 – Marca del sistema: nombre y logo editables por el superadministrador

**Fecha:** 2026-12-05 · **Estado:** aceptada

## Contexto
El nombre "Mantenimiento Gior" estaba fijo en el código (pestaña, barra, ingreso y bienvenida). El dueño pidió que
el superadministrador pueda cambiar nombre y logo de todo el sistema, y más adelante cada empresa y cada local.
El link (dominio) no se cambia desde el panel: se configura una vez cuando haya dominio propio.

## Decisión
- `public.config_sistema`: una sola fila (nombre de 2 a 40 caracteres, `logo_ruta`, versión). Solo la cambia el
  superadministrador con `public.guardar_marca` (control de versión; el logo tiene que estar subido).
- Sin sesión (pantalla de ingreso) se lee con `public.marca_sistema()`: el rol anónimo sigue sin acceso a tablas.
- Logo en el bucket **público** `marca` (se ve antes de ingresar): PNG, JPG o WEBP de hasta 1 MB, **sin SVG** (puede
  traer código). Ruta `sistema/{uuid}.{ext}`; lo sube solo el superadministrador y no se reemplaza ni se borra
  (un logo nuevo es un archivo nuevo). El tipo se valida por contenido en el servidor.
- Se usa en: título y ícono de la pestaña, barra de arriba, ingreso y bienvenida. Si no se puede leer, se muestra el
  nombre de fábrica (el ingreso nunca se rompe).
- Pantalla: Configuración › Marca (`/admin/marca`), solo superadministrador.

## Pendiente
- ~~Nombre e imagen por empresa y por local~~: ADR 040.
- Los mails de Supabase Auth usan sus plantillas: se actualizan al configurar el SMTP propio.
