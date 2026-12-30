# Reportes

**Para qué sirve:** ver cómo anduvo cada local y cada técnico en las fechas que elijas, y bajarlo a Excel o PDF.
**Quién la ve:** permiso `reportes.ver` (Exportar a Excel pide además `reportes.exportar`) · **Cómo se llega:**
menú › Reportes (`/admin/reportes`)

## Qué hay en la pantalla
| Elemento (texto exacto) | Tipo | Qué hace | Cuándo no aparece |
|---|---|---|---|
| Reportes | Título | — | — |
| Ayuda: "OT y tickets creados en las fechas elegidas. Respuesta: de creada a empezada. Solución: de creada a terminada." | Texto | — | — |
| Exportar a Excel | Botón | Baja un Excel con dos hojas: Por local y Por técnico | Sin permiso `reportes.exportar` |
| Imprimir | Botón | Abre la impresión; elegí "Guardar como PDF" para tener el PDF | — |
| Desde / Hasta | Fechas | Período del reporte (por defecto, últimos 30 días) | — |
| Ver reporte | Botón | Recalcula con las fechas elegidas | — |
| Este mes / Mes pasado / Últimos 30 días | Botones redondeados (Períodos rápidos) | Ponen las fechas y muestran el reporte de una vez. Los tres se ven iguales; el que está en uso queda pintado del color de la marca (ADR 183) | — |
| OT creadas, Terminadas, Fuera de plazo, Respuesta (horas), Preventivas al día (%), Tickets | Números | Totales del período. En el celular van de a dos por renglón | — |
| "▲ 3 vs. período anterior" / "▼ 2 vs. período anterior" / "Igual que el período anterior" | Texto debajo de cada número | Diferencia con el período anterior del mismo largo (ej.: con los últimos 30 días, los 30 de antes). En verde si mejoró (más terminadas o preventivas al día; menos fuera de plazo o menos horas de respuesta), en rojo si empeoró; OT creadas y Tickets, en gris | Con fechas inválidas |
| OT por local | Gráfico de barras (ADR 187) | Una barra por local (los 12 con más OT): la barra entera son las OT creadas y la parte oscura las que están para validar o validadas; al lado, "2 / 5". Referencias arriba (Para validar o validadas / El resto de las creadas). Con más locales: "Y n locales más: están en la tabla de abajo." Los lectores de pantalla leen "Palermo Soho: 5 creadas, 2 para validar o validadas" | Sin datos en el período |
| Por local | Tabla | Una fila por local: OT creadas, para validar o validadas, siguen abiertas, fuera de plazo y respuesta. **Ver más columnas** suma correctivas, preventivas, solución, preventivas al día (%) y tickets (así entra a lo ancho de la pantalla) | Sin datos |
| Por técnico | Tabla | Una fila por técnico: OT asignadas, terminadas, siguen abiertas, fuera de plazo y horas de trabajo. **Ver más columnas** suma locales atendidos | Sin datos |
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
| No hay OT ni tickets creados en esas fechas. | El período está vacío | Elegí otras fechas |
| La fecha Desde tiene que ser antes que Hasta. | Pusiste las fechas al revés | Corregilas |
| Una fecha no se entendió. Mostramos los últimos 30 días. | Una fecha quedó mal escrita (por ejemplo, desde un enlace armado a mano) | Elegila de nuevo en el calendario |

## Reglas
- Trabajo (horas): solo el tiempo en curso; las pausas no cuentan.
- Cuentan las OT y tickets **creados** en el período; las OT canceladas no cuentan.
- Fuera de plazo: OT con fecha límite vencida sin terminar, o terminada después de la fecha límite.
- Cada uno ve solo lo que puede ver: el encargado, sus locales.
