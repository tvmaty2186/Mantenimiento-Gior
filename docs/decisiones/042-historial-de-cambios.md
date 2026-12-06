# ADR 042 – Historial de cambios en el panel

**Fecha:** 2026-12-06 · **Estado:** aceptada

## Contexto
Desde la Fase 0 la base guarda cada alta, cambio y baja en `public.auditoria` (trigger `privado.auditar()`, inmutable,
con autor y datos de antes y después). El permiso `auditoria.ver` existía, pero no había pantalla para verlo.

## Decisión
- Pantalla **Configuración › Historial** (`/admin/historial`), solo lectura, con permiso `auditoria.ver`
  (o superadministrador). La política `auditoria_ver` de la base ya limita a la empresa.
- Filtros: desde y hasta (por defecto los últimos 7 días, hora de Argentina), tipo de registro y persona.
  Se ven los 500 cambios más nuevos del filtro.
- Cada fila: fecha, quién (o "Sistema" si lo hizo una tarea automática; "Asistente IA" para el futuro agente),
  acción (Creado, Cambiado, Borrado), qué (nombre de la tabla para la gente), registro y qué datos cambiaron.
  El detalle muestra cada dato con su valor de antes y de después.
- No se muestran los datos que cambian solos en cada guardado (versión, fechas de actualización) ni las tablas que
  se registran muy seguido: posiciones GPS, avisos y preferencias.
- La forma de mostrar (nombres de tablas y campos, título del registro, campos cambiados) está en
  `apps/web/src/lib/historial.ts`, igual para Supabase y demo.

## Consecuencias
- Sin cambios en la base: se usa lo que ya existía.
- Los nombres de campos poco comunes se muestran como en la base (con espacios en lugar de guiones bajos).
