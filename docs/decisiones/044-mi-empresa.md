# ADR 044 – "Mi empresa": el administrador cambia el logo de su empresa

**Fecha:** 2026-12-06 · **Estado:** aceptada

## Contexto
Desde el ADR 040 cada empresa tiene logo, pero solo se cargaba desde la ficha de la empresa (superadministrador).
La base ya dejaba cambiarlo a quien tiene `configuracion.administrar` en esa empresa.

## Decisión
- Pantalla **Configuración › Mi empresa** (`/admin/mi-empresa`) para la empresa elegida, con permiso
  `configuracion.administrar` (rol Administrador) o superadministrador.
- Muestra el logo actual y deja subir otro o quitarlo (PNG, JPG o WEBP hasta 1 MB, como el ADR 040).
- El nombre y el CUIT siguen a cargo de Gior (ficha de la empresa): la pantalla lo avisa.

## Consecuencias
- Sin cambios en la base.
- Pendiente para más adelante: que la base impida a un administrador de empresa desactivar su propia empresa con
  un update directo (hoy la política `empresas_editar` lo permite; el panel no ofrece ese botón).
