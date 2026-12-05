# ADR 021 – Tablero de indicadores calculado al abrir

**Estado:** Aceptada · **Fecha:** 2026-12-05

## Contexto
Fase 7: coordinación necesita ver de un vistazo cómo viene el mantenimiento (qué está abierto, qué venció,
qué falta validar y si las preventivas se hacen a tiempo) sin armar reportes a mano.

## Decisión
- Pantalla `/admin/tablero`, visible con el permiso `reportes.ver` (ya existía en el catálogo).
- **Se calcula al abrir la página** con los mismos métodos del `Repositorio` (`ordenes`, `tickets`): no hay
  tablas nuevas ni vistas materializadas. Como lee con la sesión del usuario, RLS limita los números a lo
  que esa persona puede ver (por ejemplo, un coordinador con alcance de locales ve solo sus locales).
- Indicadores:
  - OT abiertas (nueva, asignada, en curso, pausada, devuelta), OT vencidas (abiertas con vencimiento pasado),
    OT para validar (finalizadas) y tickets abiertos (abierto o en revisión).
  - Cumplimiento preventivo: de las OT preventivas programadas en los últimos 90 días (sin canceladas),
    qué porcentaje está finalizado o validado.
  - OT abiertas por local (barras de un solo color, con el número escrito) y lista de las 20 vencidas más viejas.
- Diseño (doc 11 y guía de gráficos): un número suelto va como número grande, no como gráfico; el medidor
  tiene pista y relleno del mismo color; los estados llevan texto, no solo color.

## Consecuencias
- Con muchas OT (miles por empresa) habrá que pasar el cálculo a una función SQL de conteo o a una vista;
  la pantalla no cambia.
- Pendiente: tiempos de respuesta y resolución, filtros por fecha y local, exportar a Excel/PDF.
