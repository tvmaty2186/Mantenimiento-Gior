# ADR 034 – Alta de empresas desde el panel

**Fecha:** 2026-12-05 · **Estado:** aceptada

## Contexto
Cada cliente (cadena gastronómica) es una empresa aislada por `empresa_id` y RLS. Hasta ahora se creaban con SQL
(`public.crear_empresa`), que pedía el id de un usuario que ya existiera.

## Decisión
- Pantalla **Configuración › Empresas** (`/admin/empresas`), solo para el superadministrador de Gior
  (`usuarios.es_superadmin`). No es un permiso de rol: ningún rol de empresa puede crear empresas.
- `public.alta_empresa(nombre, cuit)` crea la empresa con los roles copiados de las plantillas y **sin miembros**.
  El primer administrador se invita después con `public.invitar_usuario` (la Edge Function `invitar`, ADR 032):
  si ya tiene cuenta queda sumado; si no, le llega el mail. Así hay un único camino para sumar personas.
- `public.empresas_gior()` lista todas las empresas (activas o no) con personas, administradores e invitados.
- Nombre, CUIT y "activa" se cambian con un update común (política `empresas_editar`). Desactivar no borra datos:
  nadie puede entrar a trabajar en ella.
- El nombre no se repite (sin distinguir mayúsculas). El CUIT es opcional (11 números, con o sin guiones).
- **Trabajar en esta**: el superadministrador puede pasar a cualquier empresa activa (ya podía por RLS).

## Consecuencias
- Si el mail del administrador falla, la empresa queda creada y la ficha avisa "Esta empresa no tiene administrador".
- `public.crear_empresa` sigue existiendo (pruebas y SQL), sin cambios.
- Demo: `admin@demo.gior` es superadministrador; hay una empresa inactiva de ejemplo ("Bodegón Cerrado S.R.L.").
