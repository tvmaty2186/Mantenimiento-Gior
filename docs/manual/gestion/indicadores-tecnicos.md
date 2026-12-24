# Indicadores de técnicos

**Para qué sirve:** ver los números (KPI) de cada técnico: lo que tiene hoy y lo que hizo entre las fechas que elijas.
**Quién la ve:** permisos `reportes.ver` y `tecnicos.ver` (o `tecnicos.administrar`) · **Cómo se llega:** Técnicos ›
submenú **Indicadores de técnicos** (`/admin/tecnicos/indicadores`), menú Personal › **KPI de técnicos**, o desde la
ficha del técnico, botón **Indicadores** (`/admin/tecnicos/<técnico>/indicadores`).

## Submenú de Técnicos
Arriba de Técnicos hay dos pestañas: **Lista** (la lista de siempre) e **Indicadores de técnicos**. Solo aparecen si
podés ver reportes.

## Indicadores de técnicos
| Elemento (texto exacto) | Tipo | Qué hace | Cuándo no aparece |
|---|---|---|---|
| Indicadores de técnicos | Título | — | — |
| Ayuda: "Lo que tiene y terminó cada técnico. Lo del período cuenta las OT creadas entre las dos fechas." | Texto | — | — |
| Desde / Hasta, Ver reporte, Este mes / Mes pasado / Últimos 30 días | Filtro | Período (por defecto, los últimos 30 días) | — |
| Tabla | Tabla | Una fila por técnico | Sin técnicos: el aviso de siempre |

Columnas de **hoy**: Técnico (enlace a sus indicadores), OT abiertas, En curso, Vencidas, Para validar.
Columnas del **período**: OTs asignadas, Para validar o validadas, Terminadas a tiempo (%), Fuera de plazo,
Respuesta (horas), Trabajo (horas), Locales, Última OT terminada ("Nunca" si no terminó ninguna).

De entrada se ven las columnas principales; **Ver más columnas** suma el resto y se recuerda.

## Indicadores de un técnico
| Elemento (texto exacto) | Tipo | Qué hace |
|---|---|---|
| Nombre del técnico | Título | — |
| Ayuda: "Lo que tiene hoy y lo que hizo entre las fechas elegidas." | Texto | — |
| Cómo está ahora | Tarjetas | OT abiertas, En curso, Vencidas, Para validar (abren la lista de OT de ese técnico ya filtrada), Última OT terminada |
| En el período | Fechas + tarjetas | OTs asignadas, Para validar o validadas, Terminadas a tiempo, Fuera de plazo, Respuesta (horas), Trabajo (horas), Correctivas, Preventivas, Locales |
| OT abiertas | Lista | Hasta 20, primero las vencidas, con el local. Vacía: "No hay OT abiertas." |
| Locales donde trabajó | Lista | OTs asignadas y terminadas por local en el período; el nombre abre el tablero del local. Vacía: "No hubo OT en el período." |

## Cómo se calcula
- Período: OT asignadas al técnico y **creadas** entre Desde y Hasta. Las canceladas no cuentan.
- Terminadas a tiempo: de las terminadas que tenían fecha límite, cuántas terminó antes de vencer.
- Respuesta: de creada a empezada. Trabajo: el tiempo en curso; las pausas no cuentan.

## Datos demo
Demo: Tomás Técnico tiene dos OT abiertas (una vencida) en Palermo Soho y Belgrano.
**Captura:** `gestion/indicadores-tecnicos/lista`, `gestion/indicadores-tecnicos/tecnico`
