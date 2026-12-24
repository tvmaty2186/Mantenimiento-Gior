# Reportes

**Para qué sirve:** ver cómo anduvo cada local y cada técnico en las fechas que elijas, y bajarlo a Excel o PDF.
**Quién la ve:** permiso `reportes.ver` (Exportar a Excel pide además `reportes.exportar`) · **Cómo se llega:**
menú › Reportes (`/admin/reportes`)

## Qué hay en la pantalla
| Elemento (texto exacto) | Tipo | Qué hace | Cuándo no aparece |
|---|---|---|---|
| Reportes | Título | — | — |
| Ayuda: "OTs y tickets creados en las fechas elegidas. Respuesta: de creada a empezada. Solución: de creada a terminada." | Texto | — | — |
| Exportar a Excel | Botón | Baja un Excel con dos hojas: Por local y Por técnico | Sin permiso `reportes.exportar` |
| Imprimir | Botón | Abre la impresión; elegí "Guardar como PDF" para tener el PDF | — |
| Desde / Hasta | Fechas | Período del reporte (por defecto, últimos 30 días) | — |
| Ver reporte | Botón | Recalcula con las fechas elegidas | — |
| Este mes / Mes pasado / Últimos 30 días | Botones (Períodos rápidos) | Ponen las fechas y muestran el reporte de una vez; el que está en uso se ve resaltado | — |
| OTs creadas, Terminadas, Fuera de plazo, Respuesta (horas), Solución (horas), Tickets | Números | Totales del período | — |
| Por local | Tabla | Una fila por local: OTs creadas, correctivas, preventivas, terminadas, siguen abiertas, fuera de plazo, respuesta, solución, preventivas al día (%) y tickets | Sin datos |
| Por técnico | Tabla | Una fila por técnico: OTs asignadas, terminadas, siguen abiertas, fuera de plazo, horas de trabajo y locales atendidos | Sin datos |
| Repuestos usados por local | Tabla | Por local y artículo: cantidad egresada para OT del período y en cuántas OT. Si no hay: "No hubo repuestos cargados a OT en el período." | Sin permiso `stock.ver` |
| Restablecer vista | Botón de cada tabla | Vuelve las columnas y el orden como venían | — |

## Acciones
### Ver el reporte de un período
1. Andá a **Reportes**.
2. Elegí **Desde** y **Hasta**.
3. Tocá **Ver reporte**.
**Resultado:** se actualizan los números y las dos tablas.
**Captura:** `gestion/reportes/periodo`

### Ver el mes en curso o el anterior
1. Tocá **Este mes** (del 1 a hoy) o **Mes pasado**.
**Resultado:** el reporte se actualiza y el botón tocado queda resaltado.
**Captura:** `gestion/reportes/este-mes`

### Bajarlo a Excel
1. Con el período elegido, tocá **Exportar a Excel**.
**Resultado:** se baja `reporte-(desde)-a-(hasta).xlsx` con las hojas Por local y Por técnico.

### Guardarlo en PDF
1. Tocá **Imprimir**.
2. En la impresora elegí **Guardar como PDF**.
**Resultado:** un PDF con los números y las tablas (sin el menú).

## Mensajes posibles
| Mensaje (texto exacto) | Cuándo aparece | Qué hacer |
|---|---|---|
| No hay OTs ni tickets creados en esas fechas. | El período está vacío | Elegí otras fechas |
| La fecha Desde tiene que ser antes que Hasta. | Pusiste las fechas al revés | Corregilas |
| Una fecha no se entendió. Mostramos los últimos 30 días. | Una fecha quedó mal escrita (por ejemplo, desde un enlace armado a mano) | Elegila de nuevo en el calendario |

## Reglas
- Trabajo (horas): solo el tiempo en curso; las pausas no cuentan.
- Cuentan las OTs y tickets **creados** en el período; las OTs canceladas no cuentan.
- Fuera de plazo: OT con fecha límite vencida sin terminar, o terminada después de la fecha límite.
- Cada uno ve solo lo que puede ver: el encargado, sus locales.
