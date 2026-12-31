# Ficha de la OT – Historial

**Para qué sirve:** ver cada cambio de estado de la OT, quién lo hizo, cuándo y, si lo hizo el técnico desde la app,
dónde estaba.
**Quién la ve:** permiso `ordenes.ver` · **Cómo se llega:** Operación › Órdenes de trabajo › tocá el número de la OT
(`/admin/ordenes/(id)`), sección **Historial** (al final).
Las otras partes de la ficha tienen su propia ficha: técnicos (`asignar-tecnicos.md`), fotos y archivos
(`fotos-y-archivos.md`), informe (`informe-de-trabajo.md`) y **Tickets de esta OT** (`tickets-en-una-ot.md`).
Los datos de la OT (arriba) usan los mismos campos que `nueva-ot.md`: **Fecha (opcional)** y **Hora (opcional)** van
separadas (ADR 133); sin hora, la OT queda para ese día, sin hora. La **Hora** se escribe (hh:mm) o se elige con los atajos
**09:00**, **14:00** y **18:00** (grupo "Horas comunes").

## Lista de órdenes de trabajo (ADR 183)
La lista abre en **Pendientes** (todo menos validadas y canceladas). Arriba, pestañas con el número de cada una:
**Pendientes**, **Sin asignar**, **De hoy**, **Vencidas**, **Para validar**, **Cerradas** y **Todas**. Las tarjetas de
Inicio y del Tablero abren la pestaña que corresponde. En **Pendientes**, si hay OT sin técnico, el aviso amarillo
suma **Cómo se asignan**, que abre Despacho (si podés configurarlo).

En **Cerradas** y **Todas** aparecen **Desde** y **Hasta** ("Las cerradas se ven por la fecha en que se crearon."): de
entrada, los últimos 90 días. Para ver otras, cambiá las fechas y tocá **Ver esas fechas**, o usá **Este mes**, **Mes pasado** o
**Últimos 30 días**. Si no queda nada por hacer: "No hay órdenes de trabajo pendientes.".

### En el celular (ADR 187)
- No se muestra la descripción de la pantalla; arriba queda **Nueva OT** y, al lado, **Más** con **Nueva recorrida** y
  **Exportar a Excel**. Escape o tocar afuera cierran el menú.
- Las pestañas van en un solo renglón: deslizalo de costado para ver **Cerradas** y **Todas**.
- Abajo del buscador, "Mostrando N de N" y **Filtrar y ordenar**. Abre una hoja desde abajo con:
  **Ordenar por** (lista con buscador; "Como viene" = sin orden) y **A → Z / menor a mayor** o **Z → A / mayor a menor**;
  **Filtrar por** (una lista con buscador por cada dato: Prioridad, Estado, Técnicos…; "Todos" = sin filtrar);
  **Qué se ve en cada tarjeta** › **Ver todos los datos** (y **Ver también lo inactivo (n)** donde hay inactivos).
  Abajo, **Borrar filtros**, **Restablecer vista** y **Ver N resultados** (cierra la hoja). Cada cambio se aplica al momento.
  Con filtros u orden, el botón dice cuántos: "Filtrar y ordenar (2)". Tocar afuera o Escape también la cierran.
- Lo mismo vale para todas las listas del panel en el celular (Tickets, Equipos, Planes, Stock…). En Equipos y Planes,
  lo que no es el botón principal también va en **Más**.

## Orden de la ficha (ADR 183)
Siempre en el mismo orden, sea cual sea el estado:
1. **← Órdenes de trabajo**, el título y **OT en PDF** (arriba a la derecha).
2. La barra de pasos (Nueva → Asignada → En curso → Para validar → Validada) y los botones de lo que sigue (por ejemplo
   **Validar** o **Devolver**). La insignia de estado solo aparece aparte si la OT está pausada, devuelta o cancelada.
3. **Técnicos asignados** y **Proveedor** a la izquierda; **Datos de la OT** a la derecha (en pantallas grandes).
4. Lo que contó el local, equipos, formularios, materiales pedidos, repuestos, cierre, conformidad, fotos y archivos e historial. La OT no tiene comentarios: todo lo que haya que decir va en la **Descripción** (ADR 191).
5. Al pie, separado y en rojo discreto: **Cancelar OT**. Al tocarlo se abre el motivo y la confirmación; **Cancelar** lo cierra sin hacer nada.

**Un solo modo de guardar:** los técnicos se guardan solos al elegirlos y los **Datos de la OT** también: al cambiar un
campo, debajo dice "Guardando…" y después "Guardado". Ya no hay botón **Guardar OT**. Mientras no cambiaste nada dice
"Los cambios se guardan solos."

### Cambiar la hora de una OT
1. Abrí la OT.
2. En **Datos de la OT**, tocá **14:00** (o escribí la hora en **Hora (opcional)**).
3. Esperá a que diga **Guardado**.
**Resultado:** la OT queda programada a esa hora; se ve en la Agenda y en la app del técnico.
**Captura:** `gestion/ordenes/guardado-solo`

## Qué hay en la pantalla
| Elemento (texto exacto) | Tipo | Qué hace | Cuándo aparece |
|---|---|---|---|
| Lo que contó el local | Sección | Lo que contó el local al reportar (ADR 138): cartel rojo **Peligro:**, **Qué pasa**, **¿Funciona?**, **¿Afecta la venta?**, **¿Desde cuándo?**, **Horario para ir** y **Contacto** (el teléfono llama). Es lo mismo que ve el técnico en la app | OT que salió de un pedido del portal (con permiso para ver tickets) |
| Historial | Sección que se abre | Un renglón por cambio de estado, del más nuevo al más viejo. Está cerrado: tocá el título para abrirlo; el número dice cuántos renglones tiene. Cerrado, muestra el motivo si la OT está pausada, devuelta o cancelada (ADR 162) | Siempre |
| Estado anterior → Estado nuevo | Insignias | El cambio | Siempre |
| Fecha · persona | Texto | Cuándo y quién | Siempre |
| Motivo | Texto | Por qué se pausó, devolvió o canceló | Si se escribió |
| Ubicación: a 15 m del local | Texto | Dónde estaba el técnico al iniciar, pausar o finalizar desde la app | Si el paso se hizo desde la app |
| Lejos del local (640 m) | Insignia (amarilla) | El técnico estaba a más de 200 m del local | Si estaba lejos |
| Sin señal · hecho en el celular el (fecha y hora) | Insignia y texto | El técnico lo hizo sin señal: la hora del renglón es cuando llegó y esta es cuando lo hizo | Si se hizo sin señal |
| Ver en el mapa | Enlace | Abre la posición en OpenStreetMap, en otra pestaña | Si el paso tiene ubicación |

| Materiales pedidos | Sección | Lo que se pidió para la OT, un renglón por material: cantidad, nombre, aclaración, estado del pedido, **Urgente** y el número, que abre el pedido (ADR 199). Datos demo: OT-1, con lo de SOL-000008 | No se pidió nada, o sin permiso para ver esos pedidos |
| Repuestos usados | Sección | Los egresos de stock cargados a la OT: artículo, cantidad, depósito y fecha. Si no hay: "Todavía no se cargó ningún repuesto a esta OT." | Sin permiso `stock.ver` |
| Cierre del técnico | Sección | Lo que el técnico mandó al finalizar desde la app (ADR 149): quién y cuándo, **Comentarios del trabajo** (solo en OT cerradas antes del 31/12/2026: la app ya no los pide, ADR 193), **Materiales usados** (cantidad, unidad y nombre; los que salieron de lo entregado llevan la insignia **Entregado**, los demás los escribió a mano), **Sin firma del local** con el motivo si no firmó nadie (si firmó, la firma está en **Conformidad**) y **Firma del técnico** | OT que no se finalizó desde la app nueva |
| Registrar repuesto | Botón | Abre **Registrar movimiento** con la OT ya elegida (ver la ficha de Stock) | Sin `stock.mover` o con la OT validada o cancelada |

## Acciones
### Ver dónde estaba el técnico al trabajar la OT
1. Abrí la OT, bajá hasta **Historial** y tocalo para abrirlo.
2. En los pasos **En curso**, **Pausada** y **Para validar** mirá **Ubicación**.
3. Si querés verlo en un mapa, tocá **Ver en el mapa**.
**Resultado:** ves a qué distancia del local estaba en cada paso.
**Captura:** `gestion/ordenes/historial-ubicacion`

## Reglas
- Desde la app, iniciar, pausar, seguir y finalizar **piden la ubicación**: sin GPS no se puede (ADR 060).
- Los cambios hechos desde el panel no llevan ubicación.
- La distancia se calcula contra la ubicación del local; si el local no tiene ubicación, se muestran las coordenadas.

## Datos demo
- **OT-000006** (Cambiar térmica del tablero): tiene un **Cierre del técnico** de Tamara Técnica sin firma del local
  ("El local estaba cerrado…") y dos materiales usados.
OT-000001 "Freidora no calienta" salió del pedido TK-000006: muestra **Lo que contó el local** con el peligro "Chispas o humo".
OT-000003 "Cámara con temperatura alta": todos los pasos de Tomás tienen ubicación y la pausa está "Lejos del local (640 m)". La finalización se hizo sin señal (media hora antes de llegar).
