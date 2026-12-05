# ADR 040 – Logo de cada empresa e imagen de cada local

**Fecha:** 2026-12-05 · **Estado:** aceptada (completa el ADR 039)

## Contexto
El dueño pidió que, además de la marca del sistema, cada empresa y cada local tengan nombre e imagen propios.
El nombre ya existía en las dos tablas y se edita como siempre; faltaba la imagen.

## Decisión
- `empresas.logo_ruta` y `locales.imagen_ruta`, en el bucket público `marca` (PNG, JPG o WEBP, hasta 1 MB, sin SVG).
  Rutas `empresa/{empresa_id}/{uuid}.{ext}` y `local/{local_id}/{uuid}.{ext}`: un `check` exige que la ruta sea de esa
  misma empresa o local, y un trigger que el archivo ya esté subido.
- Quién la cambia: lo mismo que edita la fila (políticas existentes). Empresa: superadministrador o
  `configuracion.administrar`. Local: `locales.editar` en ese local. Subir al bucket: `privado.puede_subir_marca`.
- Dónde se ve: el logo de la empresa en la barra de arriba (al lado del nombre o del selector); la imagen del local
  en su ficha (ayuda a reconocerlo). En el panel, el logo se carga en la ficha de la empresa (superadministrador).
- Público a propósito: son logos y fotos de frentes; nada privado. Lo privado va en el bucket `archivos` (ADR 038).

## Consecuencias
- Un administrador de empresa (sin ser superadministrador) ya puede cambiar el logo por la base; falta una pantalla
  "Mi empresa" para hacerlo desde el panel.
- La app de técnicos (Expo) va a mostrar la imagen del local en la tarea.
