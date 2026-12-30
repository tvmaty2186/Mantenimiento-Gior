# Calendario preventivo

**Para qué sirve:** ver qué preventivos tocan cada mes del año, para repartir la carga y armar el presupuesto.
**Quién la ve:** permiso `planes.ver` o `planes.administrar` · **Cómo se llega:** Planes › **Calendario del año**
(`/admin/planes/calendario`)

## Qué hay en la pantalla
| Elemento (texto exacto) | Tipo | Qué hace | Cuándo no aparece |
|---|---|---|---|
| Calendario preventivo | Título | — | — |
| Ayuda: "Qué preventivos tocan cada mes del año. El número es el día; si hay muchos, cuántos son." | Texto | — | — |
| El año (por ejemplo 2027) | Subtítulo | — | — |
| Año anterior / Año siguiente | Botones | Cambian de año | — |
| Tabla: Local, Planes preventivos, ene … dic | Tabla | Una fila por plan activo; el mes actual va resaltado | Si no hay planes con fechas en ese año |
| Nombre del plan | Enlace | Abre el plan | — |
| Total del mes | Fila | Cuántas OT preventivas tocan ese mes | — |

## Acciones
### Ver el año que viene
1. Andá a **Planes** y tocá **Calendario del año**.
2. Tocá **Año siguiente**.
**Resultado:** ves las fechas de cada plan en el año que viene.
**Captura:** `gestion/calendario-preventivo/anio`

## Mensajes posibles
| Mensaje (texto exacto) | Cuándo aparece | Qué hacer |
|---|---|---|
| No hay planes activos con fechas en este año. | No hay planes, están pausados o empiezan después | Creá o activá un plan |

## Reglas
- Solo cuentan los planes activos.
- "4×" quiere decir 4 veces en ese mes (planes diarios o semanales).
- Las fechas son las mismas con las que se crean las OT. En los planes que cuentan desde que se hizo, las
  fechas son una estimación desde la próxima: se mueven cuando se termina cada OT.

## Año sin preventivos (ADR 183)
Si el año que mirás no tiene fechas pero el siguiente sí (por ejemplo, a fin de año), en lugar de "No hay planes activos con
fechas en este año." dice **"Los próximos preventivos son en 2027."** con el enlace **Ver 2027**.
