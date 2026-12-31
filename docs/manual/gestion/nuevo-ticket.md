# Nuevo ticket

**Para qué sirve:** que el local (o la administración) avise de un problema.
**Quién la ve:** permiso `tickets.crear` (encargados de local y gestión) · **Cómo se llega:** Operación › Tickets ›
**Nuevo ticket** (`/admin/tickets/nuevo`), o desde la ficha de un equipo.

## Qué hay en la pantalla
| Elemento (texto exacto) | Tipo | Qué hace | Cuándo no aparece / está deshabilitado |
|---|---|---|---|
| Local | Lista desplegable (una opción) con Buscar | Elige el local (si tenés uno solo, ya viene elegido) | — |
| Equipo (opcional) | Lista desplegable (una opción) | **Solo los equipos del local elegido**; la ✕ al lado del campo (o tocarlo otra vez) lo quita | Deshabilitada hasta elegir el local |
| + Nuevo equipo | Última opción de Equipo | Abre "Nuevo equipo" con el local del ticket; **Guardar y volver** regresa con lo cargado y el equipo elegido | Sin permiso `equipos.crear` (los encargados no lo tienen) |
| Qué pasa · Descripción | Campos | El problema | — |
| Especialidad que necesitás (opcional) | Lista desplegable (una opción) | Qué tipo de técnico hace falta | — |
| + Nueva especialidad | Última opción de la lista | Ventana para crearla; queda elegida | Sin permiso `configuracion.administrar` |
| Mandar a la guardia · Prioridad | Listas | Mandar a la guardia: **No** o **Sí, ahora** (va a quien está de turno o de guardia). Prioridad: qué tan grave es | — |
| Enviar ticket | Botón principal | Envía el ticket | — |

En la ficha del ticket, al clasificarlo, **Especialidad** es la misma lista desplegable.

## Acciones
### Enviar un ticket
1. Revisá el **Local** y, si es de un equipo, tocá **Equipo (opcional)** y elegilo.
2. Completá **Qué pasa** y, si sabés, **Especialidad que necesitás**.
3. Tocá **Enviar ticket**.
**Resultado:** "El ticket se envió."
**Captura:** `gestion/tickets/nuevo`

### Crear la OT desde el ticket
Quién: gestión con permiso `ordenes.crear` (el coordinador regional, en sus locales), con el ticket abierto o en revisión.
1. En la ficha del ticket, en **Gestión del ticket**, tocá **Crear OT**.
2. Se abre un formulario corto, en este orden: **Formularios a completar** (obligatorio; si el ticket es de un equipo, el
   sugerido para ese tipo de equipo ya viene elegido; sin elegir dice "Elegí al menos un formulario."), **Técnicos (opcional)**
   (los sugeridos primero; el primero queda como principal; sin "Seleccionar todos") y **Programada para (opcional)**.
   Técnicos y fecha se pueden dejar vacíos.
3. Tocá **Crear OT** (o **Cancelar** para no crearla).
**Resultado:** se abre la OT con el técnico y la fecha elegidos y "La OT se creó.". Si no se pudo asignar, avisa y lo elegís en la OT.

En el mismo formulario se pueden **sumar otros tickets del local** o mandar el ticket a una OT que ya existe: ver `tickets-en-una-ot.md`.

### Lo que contó el local e Historial del equipo (ADR 131)
Desde el 24/12/2026 (ADR 157) el local escribe el problema y elige la prioridad: en los pedidos nuevos esta sección trae solo
el **Contacto**. Lo que sigue se ve en los pedidos anteriores.
Los pedidos que llegan desde **Mi local** traen, en la ficha del ticket:
- **Lo que contó el local**: arriba en rojo el **Peligro** si marcó alguno (Olor a gas, Chispas o humo, Agua cerca de
  la luz, Alguien se lastimó); **Qué pasa** (los síntomas), **¿Funciona?** (Sí, normal / A medias / No funciona),
  **¿Afecta la venta?** (No / Un poco / Paramos un sector), **¿Desde cuándo?**, **Horario para ir** y **Contacto**
  (tocá el teléfono para llamar). No se edita: es lo que contó el local.
- **Historial del equipo** (si el pedido es de un equipo; está cerrado, tocá el título para abrirlo): los últimos pedidos y OT de ese equipo, con fecha, código,
  título y estado; tocá el código para abrirlo. Sirve para ver si el problema se repite. Si no hay, dice
  "Este equipo no tiene otros tickets ni OT.".

Con eso el pedido ya llega con **especialidad** (del equipo o del tipo que eligió el local), **urgencia** (calculada:
con peligro o un sector parado, Urgente e inmediata) y un título armado ("Heladera exhibidora de postres – No enfría,
Pierde agua"). Para mandar a alguien, tocá **Crear OT**: los técnicos sugeridos son los de esa especialidad y ese local.
Si la urgencia no corresponde, cambiala en el formulario del ticket.
**Captura:** `gestion/tickets/lo-que-conto-el-local`

## Lista de tickets (ADR 183)
La lista abre en **Pendientes**: los tickets abiertos o en revisión, primero los más urgentes y, entre ellos, los más viejos.
Arriba hay pestañas con el número de las que siguen vivas:

| Pestaña (texto exacto) | Qué muestra |
|---|---|
| Pendientes (N) | Abiertos y en revisión: lo que espera una OT o una respuesta |
| Con OT (N) | Los que ya tienen OT |
| Resueltos y cerrados | Los terminados |
| Rechazados y unidos | Los rechazados y los que se unieron a otro |
| Todos | Los que siguen vivos y los creados en las fechas elegidas |

Debajo, **Origen** separa los tickets por quién los encontró (ADR 202):

| Opción (texto exacto) | Qué muestra |
|---|---|
| Todos | Los dos tipos juntos |
| De los locales | Los que mandaron desde el portal o se cargaron en el panel. En la columna **Tipo** dicen **Local** |
| Técnicos | Los que reportó un técnico desde la app o salieron de una recorrida. Dicen **Técnico** |

En las tres últimas pestañas aparecen **Desde** y **Hasta** ("Los que ya terminaron se ven por la fecha en que se crearon."): de
entrada, los últimos 90 días. Cambialas y tocá **Ver esas fechas**, o usá **Este mes**, **Mes pasado** o **Últimos 30 días**.
Sin nada por hacer: "No hay tickets pendientes.".

**Tickets abiertos** del Tablero y **Tickets sin OT** de Inicio abren la pestaña **Pendientes**.

## Ficha del ticket (ADR 183)
Siempre en este orden:
1. **← Tickets**, el título y **Ticket en PDF**.
2. La barra de pasos y, en **Gestión del ticket**, los botones de lo que sigue (**Pasar a revisión**, **Crear OT**, etc.).
3. A la izquierda: **Descripción**, Lo que contó el local, Conformidad, Fotos y archivos, Conversación e Historial del equipo.
4. A la derecha: **Datos del ticket** (local, equipo, estado, quién lo envió). Mientras se puede clasificar, ahí mismo están
   **Prioridad**, **Mandar a la guardia** y **Especialidad** con **Guardar cambios**; el título y la descripción se corrigen en
   **Corregir qué pasa y el detalle** (cerrado de entrada). Debajo, **Técnicos cerca** y la sugerencia de la IA.

### Ticket técnico (ADR 202)
En **Datos del ticket** se suman **¿Qué hace falta?** (Otro técnico, Un proveedor, Un repuesto o Que lo decida el
coordinador), **Lo encontró** (el técnico y cuándo) y, si estaba haciendo una OT, **Lo encontró haciendo la** con el enlace.
Se gestiona igual que cualquier otro: **Crear OT**, responder, unir o rechazar. Al técnico le avisa cada cambio.
Lo cierra el coordinador regional o el jefe de área: al local no se le pide firma ni que lo cierre.
**Captura:** `gestion/tickets/tecnico`

En los cuadros de confirmación (rechazar, unir), el botón que no hace nada dice **No, dejar como está**.

## Datos demo
`encargado@demo.gior` (solo Palermo Soho): el local ya viene elegido; no ve "+ Nuevo equipo".
`supervisor@demo.gior` y `coordinador@demo.gior`: **TK-000012** y **TK-000013** son técnicos.
`coordinador@demo.gior`: **TK-000011** tiene **Lo que contó el local** y el **Historial del equipo** (TK-000002 y TK-000010).

## + Nuevo … en las listas

En "Local", al final de la lista está **+ Nuevo …** para crear lo que falta sin salir: ver [Inicio › Crear lo que falta desde una lista](inicio.md#crear-lo-que-falta-desde-una-lista-nuevo-). Lo nuevo queda elegido.
