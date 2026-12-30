# Inicio

**Para qué sirve:** es la primera pantalla del panel. Arriba dice **qué hay que hacer hoy**; abajo, un botón por cada aplicación que podés usar.
**Quién la ve:** todos los usuarios del panel · **Cómo se llega:** al ingresar, o tocando **Inicio** en la barra de arriba (`/admin`)

## Qué hay en la pantalla
| Elemento (texto exacto) | Tipo | Qué hace | Cuándo no aparece |
|---|---|---|---|
| Inicio | Título | — | — |
| "Hola, (tu nombre). Estás trabajando en (empresa)." | Texto | Muestra con qué empresa estás trabajando | — |
| Para hacer hoy | Título + tarjetas | Cuánto hay pendiente de cada cosa. Cada tarjeta abre la lista ya filtrada (ver abajo). Arriba dice "Tocá una tarjeta para ver la lista." o, si no hay nada pendiente, "Estás al día. No hay nada pendiente para hoy." | Si no tenés permiso para ninguna de las tarjetas |
| Todas las pantallas | Título + botones (ícono + nombre) | Abren cada aplicación | Cada uno aparece solo si tenés el permiso de esa aplicación |

## Para hacer hoy (ADR 183)
Cada tarjeta tiene un círculo con ícono, el número y qué es. En **0** el círculo queda gris con un tilde. **OT vencidas**,
si hay, se pinta en rojo. Solo ves las tarjetas de lo que podés hacer.

| Tarjeta (texto exacto) | Qué cuenta | Al tocarla abre |
|---|---|---|
| OT vencidas | OT abiertas que pasaron su fecha límite | Órdenes de trabajo, pestaña **Vencidas** |
| Tickets sin OT | Tickets abiertos o en revisión, que todavía no tienen OT | Tickets, pestaña **Pendientes** |
| OT sin asignar | OT nuevas, sin técnico (si podés asignar) | Órdenes de trabajo, pestaña **Sin asignar** |
| OT de hoy | OT abiertas programadas para hoy | Órdenes de trabajo, pestaña **De hoy** |
| OT para validar | OT finalizadas que esperan tu validación (si podés validar) | Órdenes de trabajo, pestaña **Para validar** |
| Pedidos por resolver | Pedidos de materiales que todavía no se entregaron ni pasaron a compras | Pedidos y entregas, **Por resolver** |
| Informes de ayer sin revisar | Técnicos que trabajaron ayer y cuyo informe diario nadie marcó como revisado | Informes diarios del día de ayer |
| De guardia ahora | Quién está de guardia en este momento (nombres abajo) o "Nadie" | Turnos y guardias, la semana |

### Ver lo que hay que hacer hoy
1. Entrá a **Inicio**.
2. Mirá las tarjetas de **Para hacer hoy**: las que tienen número de color tienen algo pendiente.
3. Tocá una tarjeta.
**Resultado:** se abre la lista con solo eso (por ejemplo, las OT vencidas).
**Captura:** `gestion/inicio/para-hacer-hoy`

## Orden de los botones
Inicio muestra **lo que se usa todos los días**. Lo que se arma una vez está en **Configuración**, el último botón
(ADR 059). Si no tenés permiso para alguno, se saltea y el resto mantiene el orden.

| # | Botón | Para qué |
|---|---|---|
| 1 | Tablero | Indicadores del día. Submenú **General** / **Tablero por local** (ver `tablero-por-local.md`) y botón **Reportes** (resumen por local y por técnico) |
| 2 | Tickets | Problemas que reportan los locales |
| 3 | Órdenes de trabajo | Las órdenes de trabajo (OT) |
| 4 | Informes diarios | Todos los técnicos de un día: sus OT, tareas y recorrido; desde cada uno se abre su informe (ver `tecnicos.md`). Ocupa el lugar de **Nueva recorrida**, que sigue en el menú Operación y en Órdenes de trabajo; el coordinador regional (no ve Técnicos) sigue teniendo **Nueva recorrida** en Inicio |
| 5 | Agenda | Calendario de trabajos |
| 6 | Preventivos | Mantenimiento preventivo que se repite |
| 7 | Locales | Los locales que se mantienen |
| 8 | Equipos | Los equipos de cada local |
| 9 | Documentos | Papeles con vencimiento de locales y equipos |
| 10 | Técnicos | Los técnicos. Adentro, los botones **Turnos y guardias** y **Especialidades** |
| 11 | Cuadrillas en vivo | Dónde está cada cuadrilla ahora, para moverlas y elegir vehículo (ver `cuadrillas-en-vivo.md`) |
| 12 | Seguimiento GPS | Dónde están los técnicos |
| 13 | Stock | Repuestos y materiales |
| 14 | Herramientas | Herramientas y préstamos. Adentro, el botón **Auditorías** |
| 15 | Pedidos y entregas | Lo que piden los técnicos y lo que se les entrega |
| 16 | Configuración | Empresa, usuarios, roles, especialidades, sitios, importar, formularios, despacho, historial y errores (ver [Configuración](configuracion.md)) |

El menú de la barra de arriba (Operación, Activos, Personal, Materiales, Configuración) sigue teniendo **todas** las pantallas, en el mismo orden que Inicio. En Configuración, la primera opción, **Ver todo**, abre la pantalla Configuración.

**Según el perfil:** si no podés entrar a la pantalla madre, lo de adentro aparece suelto en Inicio (ej.: el técnico
ve **Turnos y guardias** porque no entra a Técnicos). Si de Configuración podés ver una sola cosa (ej.: Formularios),
aparece directo en Inicio en lugar del botón Configuración.

## Arriba de todas las pantallas
| Elemento (texto exacto) | Tipo | Qué hace | Cuándo no aparece |
|---|---|---|---|
| Barra de arriba | Barra | Un solo renglón: Inicio, menús, el logo de tu empresa, **Ayuda** (el manual, con buscador), campanita de avisos y tu cuenta (círculo con tus iniciales). En el celular el logo y Ayuda no se ven: Ayuda está dentro de tu cuenta | En Ingresar, Bienvenida y la página pública de la credencial |
| Campanita (con un número rojo si hay sin leer) | Botón | Abre **Últimos avisos**: hasta 8 tarjetas chicas (círculo de color con el dibujo del tipo, título en negrita si no lo leíste, dónde/cuándo y hace cuánto). Lo urgente sin leer va en rojo y arriba. Tocar uno lleva a lo que avisa. Al pie: **Ver todos** (abre Avisos) y **Marcar todo leído** (si hay sin leer). Se cierra con Escape o tocando afuera; en el celular ocupa todo el ancho (ADR 183). Sin avisos: "No tenés avisos. Lo que hacés vos no te lo avisamos." | — |
| Tu cuenta (círculo con tus iniciales, y en pantallas grandes tu nombre y la empresa) | Botón | Abre un menú con tu nombre y empresa, **Cambiar de empresa** (si trabajás en más de una), **Mi legajo**, **Mis avisos**, **Ayuda** (solo en el celular) y, al final, **Salir** | — |
| Volver | Botón (flecha a la izquierda) | Vuelve a la pantalla anterior, como la flecha del navegador. Si entraste directo (desde un aviso o un enlace), va a la lista de esa sección (ejemplo: de una OT, a Órdenes de trabajo). En el portal del encargado, a **Mi local** | En Inicio (y en Mi local), en las pantallas que se abren desde el menú de arriba y en las que tienen su propio enlace de vuelta (ver abajo). No sale impreso |
| ← (nombre de la pantalla) | Enlace con flecha | En las fichas que dependen de otra (un ticket, una OT, el informe de un técnico, un turno), vuelve a esa pantalla y dice a cuál: por ejemplo **← Tickets** o **← Tomás Técnico**. Reemplaza a **Volver**: nunca hay dos | — |

En los cuadros de confirmación, el botón que no hace nada ya no dice **Volver**: dice **Cancelar** o **No, dejar como está** (ADR 183).

### Ver los últimos avisos desde cualquier pantalla
1. Tocá la campanita, arriba a la derecha.
2. Tocá el aviso que te interesa (o **Ver todos** para la lista completa).
**Resultado:** se abre lo que avisa (la OT, el pedido, el ticket…) y el aviso queda leído.
**Captura:** `gestion/inicio/campanita`

### Salir del sistema
1. Tocá tu cuenta (el círculo con tus iniciales, arriba a la derecha).
2. Tocá **Salir**, al final del menú.
**Resultado:** se cierra tu sesión y vuelve a Ingresar.
**Captura:** `gestion/inicio/salir`

### Volver a la pantalla anterior
1. Tocá **Volver**, arriba a la izquierda, debajo de la barra.
**Resultado:** se abre la pantalla en la que estabas antes, con los filtros como los dejaste.
**Captura:** `gestion/inicio/volver`

## Al pie de todas las pantallas
| Elemento (texto exacto) | Tipo | Qué hace |
|---|---|---|
| Versión del sistema: (código) | Texto | Qué versión del panel estás usando (ADR 064) |
| Buscar actualizaciones | Botón | Mira si hay una versión nueva. Si no hay, dice "Ya tenés la última versión." |
| "Hay una versión nueva. Se actualiza sola al dejar de usarla." + **Actualizar ahora** | Aviso abajo | Aparece solo cuando se publicó una versión nueva. **Actualizar ahora** recarga la pantalla con la versión nueva; si no lo tocás, se actualiza sola cuando cambiás de pestaña |
| "No se guardó: hay una versión nueva. Copiá lo escrito y actualizá." | Aviso en el formulario | Se publicó una versión justo mientras cargabas. Lo escrito sigue en la pantalla: copialo, tocá **Actualizar ahora** y volvé a cargarlo | Casi nunca: lo normal es que se guarde igual |
| "Hay una versión nueva. Actualizá y volvé a hacerlo." + **Actualizar ahora** | Pantalla | Lo mismo, cuando no era un formulario | Casi nunca |

El panel busca actualizaciones solo cada 5 minutos y al volver a la pestaña.

## Crear lo que falta desde una lista (+ Nuevo …)

En las listas desplegables de cosas que se pueden crear, al final aparece **+ Nuevo …** (solo si tenés permiso):

| Lista | Botón | Qué pide la ventana |
|---|---|---|
| Depósito ("Dónde se guarda", "Sale del depósito", "Destino") | **Nuevo depósito** | Nombre y Tipo |
| Artículo | **Nuevo artículo** | Código, Nombre, Categoría y Unidad |
| Local | **Nuevo local** | Nombre, Marca (opcional) y Dirección (opcional) |
| Especialidad o Área | **Nueva especialidad** | Nombre |
| Rol | **Nuevo rol** | Nombre y Descripción (opcional) |
| Técnico o persona | **Invitar a una persona** | Email, Nombre (opcional) y Rol |

Pasos:
1. Abrí la lista y escribí lo que buscás. Si no está, tocá **+ Nuevo …** (lo escrito pasa al nombre).
2. Completá la ventana y tocá **Crear** (o **Invitar**). **Cancelar** cierra sin crear.
3. Lo nuevo queda elegido en la lista y lo que ya habías cargado sigue ahí.

Al invitar a una persona se ve "Le mandamos la invitación. Va a aparecer en la lista cuando entre."

## Editar desde una lista (lápiz) y eliminar desde la tabla

En las listas desplegables (depósitos, artículos, locales, especialidades y personas), cada opción tiene a la
derecha un **lápiz** (Editar), si tenés permiso. En la lista ya no hay tacho: eliminar se hace desde la tabla o la
ficha, para no borrar algo sin querer.

| Elemento (texto exacto) | Tipo | Qué hace |
|---|---|---|
| ✏ (al pasar el mouse: "Editar (nombre)") | Ícono en la opción | Abre la ventana **Editar (nombre)** |
| Nombre | Campo (ventana Editar) | Nombre nuevo. Las personas no lo tienen: su nombre lo cambia cada uno en su perfil |
| Guardar | Botón | Guarda el nombre nuevo; la lista lo muestra al toque |
| Abrir la ficha | Botón | Abre la ficha completa en otra pestaña, para cambiar el resto sin perder lo que estás cargando |
| Cancelar | Botón | Cierra sin cambiar nada |

Con el teclado: con la opción marcada, **F2** edita.

### Tablas con lápiz y tacho
Las tablas de **Locales**, **Técnicos**, **Herramientas**, **Equipos**, **Stock / Artículos**, **Todo el personal**
y **Empresas** tienen al final la columna **Acciones**: el lápiz ("Editar (nombre)") abre la ficha y el tacho
("Eliminar (nombre)") abre la ventana **Eliminar (nombre)**. Ahí hay que **escribir el nombre** en "Escribí el nombre
para confirmar" para que se habilite **Sí, eliminar**. Lo eliminado queda como **Inactivo** (o **De baja**, en
herramientas) y ya no muestra el tacho. No se puede eliminar tu propio usuario, la empresa en la que estás ni la
única empresa. Una herramienta que tiene un técnico no se puede eliminar: "La tiene un técnico: primero registrá la
devolución."

### Eliminar para siempre lo que nunca se usó
Al pie de la ficha de un **plan**, un **equipo**, un **artículo**, un **documento** o un **formulario en borrador**
está la sección **Eliminar para siempre** ("Se borra para siempre. Solo se puede si nunca se usó.").
1. Tocá **Eliminar**.
2. Tocá **Sí, eliminar** (o **Volver** para dejarlo).
**Resultado:** vuelve a la lista con "Listo. Se eliminó.". Si ya se usó (tiene OT, movimientos, tickets…), aparece
"Ya se usó: no se puede eliminar. Dalo de baja." y no se borra nada. Solo lo ve quien puede editar eso.

### Buscar, inactivos y celular
- Arriba de cada tabla hay un **buscador** ("Buscar en la lista") que filtra mientras escribís.
- Lo inactivo, dado de baja, pausado o "No en uso" queda **oculto** y en gris. El botón **Ver inactivos (n)** lo
  muestra y **Ocultar inactivos** lo vuelve a esconder.
- En el celular, cada fila se ve como una **tarjeta** (nombre arriba, estado a la derecha y el resto debajo).

| Mensaje (texto exacto) | Cuándo aparece | Qué hacer |
|---|---|---|
| No tenés permiso para cambiar esto. | Tu rol no puede editar o eliminar eso | Pedírselo a un gerente |
| Ya no está en la lista: recargá la página. | Otra persona lo eliminó recién | Recargar |
| No podés quitarte a vos. | Intentaste eliminar tu propio usuario | — |
| Es la empresa en la que estás: elegí otra primero. | Intentaste eliminar la empresa activa | Cambiar de empresa arriba |
**Captura:** `gestion/inicio/editar-desde-lista`, `gestion/inicio/eliminar-desde-tabla`

## Acciones
### Buscar actualizaciones
1. Bajá hasta el pie de cualquier pantalla.
2. Tocá **Buscar actualizaciones**.
**Resultado:** "Ya tenés la última versión." o el aviso de versión nueva con **Actualizar ahora**.
**Captura:** `gestion/inicio/actualizaciones`

### Abrir algo que no está en Inicio
1. Tocá **Configuración** (último botón) y después el botón que buscás, o
2. entrá a la pantalla madre: **Reportes** está en Tablero, **Turnos y guardias** en Técnicos, **Auditorías** en Herramientas.
También podés usar el menú de arriba, que tiene todo.

### Abrir una aplicación
1. Tocá **Inicio** en la barra de arriba.
2. Tocá el botón de la aplicación.
**Resultado:** se abre esa pantalla.
**Captura:** `gestion/inicio/grilla`

## Datos demo
Con `admin@demo.gior` (superadministrador) se ven los 15 botones; con `encargado@demo.gior`, 4 o 5 y sin Configuración;
con `coordinador@demo.gior`, solo los que permite su rol, en el mismo orden.
