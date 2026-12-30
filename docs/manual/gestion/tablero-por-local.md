# Tablero por local y tablero del local

**Para qué sirve:** ver los números (KPI) de cada local: cómo está hoy y qué pasó entre las fechas que elijas. Desde la
lista se entra al tablero de un local, con lo que tiene pendiente.
**Quién la ve:** permiso `reportes.ver` (el Coordinador regional ve solo sus locales) · **Cómo se llega:** menú ›
Tablero › submenú **Tablero por local** (`/admin/tablero/locales`); el tablero de un local también desde la ficha del
local, botón **Tablero del local** (`/admin/tablero/locales/<local>`).

## Submenú del Tablero
Arriba del Tablero hay dos pestañas: **General** (el Tablero de siempre) y **Tablero por local**. La elegida queda pintada.

## Tablero por local
| Elemento (texto exacto) | Tipo | Qué hace | Cuándo no aparece |
|---|---|---|---|
| Tablero por local | Título | — | — |
| Ayuda: "Los números de cada local: cómo está hoy y lo creado en las fechas elegidas. Tocá un local para ver más." | Texto | — | — |
| Reportes | Botón | Abre Reportes | — |
| Desde / Hasta | Fechas | Período (por defecto, los últimos 30 días) | — |
| Ver reporte | Botón | Recalcula con las fechas elegidas | — |
| Este mes / Mes pasado / Últimos 30 días | Botones | Períodos rápidos | — |
| Tabla | Tabla | Una fila por local (buscar, ordenar, ajustar columnas) | Sin locales: "No hay locales para mostrar." |

Columnas de **hoy**: Local (enlace a su tablero), OT abiertas, Vencidas, Para validar, Tickets abiertos, Equipos
fuera (de servicio), Equipos con falla, Última recorrida ("Nunca" si no tuvo).
Arriba van los locales con problemas (vencidas y equipos fuera de servicio). De entrada se ven las columnas principales;
**Ver más columnas** suma el resto (en el celular, **Filtrar y ordenar** › **Ver todos los datos** – ADR 187).

Columnas del **período** (lo creado entre Desde y Hasta): OT creadas, Para validar o validadas, Fuera de plazo,
Respuesta (horas), Solución (horas), Preventivas al día, Tickets, Recorridas.

## Tablero del local
| Elemento (texto exacto) | Tipo | Qué hace |
|---|---|---|
| Nombre del local | Título | — |
| Ayuda: "Cómo está el local hoy y qué pasó entre las fechas elegidas." | Texto | — |
| Cómo está ahora | Tarjetas | OT abiertas, Vencidas ("Hay vencidas" / "Al día"), Para validar, Tickets abiertos, Equipos fuera de servicio, Equipos con falla, Última recorrida. OT abiertas, Vencidas y Para validar abren la lista de OT de ese local ya filtrada ("Solo: <local> · OT abiertas") |
| En el período | Fechas + tarjetas | Mismo filtro de fechas; OT creadas, Para validar o validadas, Fuera de plazo, Respuesta (horas), Solución (horas), Preventivas al día, Tickets, Recorridas |
| OT abiertas | Lista | Hasta 20, primero las vencidas; cada número abre la OT. Vacía: "No hay OT abiertas." |
| Tickets sin resolver | Lista | Abiertos o en revisión. Vacía: "No hay tickets sin resolver." |
| Equipos parados | Lista | Fuera de servicio o con falla; cada nombre abre el equipo. Vacía: "Todos los equipos andan." |
| Técnicos que trabajaron | Lista | OT asignadas y terminadas de cada uno en el período; el nombre abre sus indicadores (si ves técnicos). Vacía: "No hubo OT en el período." |

## Cómo se calcula
- **Hoy** no depende de las fechas. **Período** cuenta las OT y tickets **creados** entre Desde y Hasta (como Reportes).
- Las OT canceladas no cuentan. Respuesta: de creada a empezada; Solución: de creada a terminada.
- Vencida: abierta y con fecha límite pasada. Última recorrida: la recorrida más nueva del local (terminada o no).

## Datos demo
Demo: Palermo Soho tiene una OT vencida, un equipo con falla y una recorrida; Caballito, una OT vencida.
**Captura:** `gestion/tablero-por-local/lista`, `gestion/tablero-por-local/local`
