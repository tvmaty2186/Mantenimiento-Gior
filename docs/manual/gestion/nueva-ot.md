# Nueva orden de trabajo (OT)

**Para qué sirve:** cargar un trabajo a hacer en un local, con sus equipos y formularios.
**Quién la ve:** permiso `ordenes.crear` · **Cómo se llega:** Operación › Órdenes de trabajo › **Nueva OT**
(`/admin/ordenes/nueva`), o **Nueva OT** desde la ficha de un equipo (viene con el local y el equipo elegidos).

## Qué hay en la pantalla
| Elemento (texto exacto) | Tipo | Qué hace | Cuándo no aparece / está deshabilitado |
|---|---|---|---|
| Técnicos | Lista desplegable (varias), **primera de arriba** | Quién va. Si la elegís **antes que el local**, en Local ves solo los locales de esos técnicos (ayuda: "Si lo elegís antes que el local, en Local ves solo los suyos."). Con el local ya elegido: grupos **Sugeridos** (los asignados a ese local) y **Otros** (el resto, con el motivo en gris). Ayuda con local: "El primero que elijas queda como principal. Podés cambiarlo después en la OT." **Opcional** (ADR 165): "Podés dejarlo vacío: la asigna el coordinador regional del local, o vos después, a un técnico o a un proveedor." | Sin permiso `ordenes.asignar`. Con despacho **Automático** dice "Técnicos (opcional)" y "Despacho automático: si no elegís, lo asigna el sistema al crearla." |
| "… hoy está en cuadrilla con …" y **Sumar a la OT** | Aviso y botón, debajo de Técnicos | Si el técnico elegido hoy anda en cuadrilla, suma al compañero de un toque (ADR 154) | Sin `cuadrillas.gestionar`, si la OT es para otro día o si ya están todos |
| Local | Lista desplegable (una opción) con Buscar, al lado de Técnicos | Elige el local. Si elegiste primero el técnico: solo sus locales (ayuda "Solo los locales de los técnicos elegidos."); si el técnico no tiene locales asignados, se ven todos ("El técnico no tiene locales asignados: se ven todos."). **Obligatorio** | — |
| + Nuevo local | Última opción de la lista Local | Abre "Nuevo local"; al tocar **Guardar y volver** regresa con lo cargado y el local nuevo elegido | Sin permiso `locales.crear` |
| Formularios a completar | Lista desplegable (varias), justo abajo de Técnicos | Grupos **Sugeridos** (los del tipo de equipo elegido, o del local si no hay equipos) y **Otros**. **Obligatorio** (al menos uno) | Deshabilitada si no hay formularios publicados y no podés crearlos |
| Equipos | Lista desplegable (varias), al lado de Formularios | **Solo los equipos del local elegido**; lo elegido queda como etiquetas con ✕ | Deshabilitada hasta elegir el local (ayuda: "Elegí el local para ver sus equipos.") |
| + Nuevo equipo | Última opción de Equipos | Abre "Nuevo equipo" con el local de la OT; **Guardar y volver** regresa con todo y el equipo elegido | Sin permiso `equipos.crear` o sin local |
| Título | Campo | Qué hay que hacer | — |
| Descripción (opcional) | Texto largo | Detalle | — |
| Prioridad · Mandar a la guardia | Listas | Prioridad: qué tan grave es. Mandar a la guardia: **No** (queda para su fecha) o **Sí, ahora** (va hoy a quien está de turno o de guardia; con otra fecha dice "Si va a la guardia ahora, la fecha tiene que ser la de hoy.") | — |
| Especialidad (opcional) | Lista desplegable (una opción) | Especialidad de la OT; la ✕ al lado del campo (o tocarla otra vez) la quita | — |
| + Nueva especialidad | Última opción de Área | Ventana para crearla; queda elegida | Sin permiso `configuracion.administrar` |
| Fecha | Fecha (dd/mm/aaaa, con calendario) | Día de la OT. **Obligatorio** | — |
| Hora (opcional) | Lista desplegable con Buscar, cada 15 minutos (00:15 a 23:45) | Hora de la OT. Ayuda: "Dejala vacía si no tiene hora: queda para ese día, sin hora." Escribí "14" para ver de 14:00 a 14:45 | — |
| Vence (opcional) | Fecha y hora | Hasta cuándo hay tiempo | — |
| Crear OT | Botón principal | Crea la OT | — |

## Acciones
### Crear una OT con un equipo que todavía no está cargado
1. Elegí el **Local** y completá **Título**, **Prioridad** y lo que haga falta.
2. Tocá **Equipos** y, abajo de todo, **+ Nuevo equipo**.
3. Se abre "Nuevo equipo" con el local ya puesto. Completá el **Nombre** y los datos del equipo.
4. Tocá **Guardar y volver**.
**Resultado:** volvés a "Nueva OT" con todo lo que habías cargado, el equipo nuevo ya elegido y el aviso "Guardaste el equipo y ya quedó elegido."
5. Tocá **Crear OT**.
**Captura:** `gestion/ordenes/nueva-con-equipo-nuevo`

### Crear la OT empezando por el técnico
1. Tocá **Técnicos** y elegí quién va (ejemplo: `Tamara Técnica`).
2. Tocá **Local**: ves solo los locales de Tamara (Belgrano, Caballito y Recoleta). Elegí uno.
3. Elegí el **Formulario a completar**, completá **Título** y **Fecha** (la **Hora** es opcional).
4. Tocá **Crear OT**.
**Resultado:** "La OT se creó." con la técnica ya asignada.
**Captura:** `gestion/ordenes/nueva-tecnico-primero`

### Crear la OT empezando por el local
1. Elegí el **Local** (ejemplo: `Palermo Soho`).
2. Tocá **Técnicos**: arriba, en **Sugeridos**, los asignados a ese local (ejemplo: `Tomás Técnico`); abajo, en **Otros**, el resto con el motivo en gris.
3. Elegí el técnico, el **Formulario a completar**, el **Título** y la **Fecha**. Tocá **Crear OT**.
**Resultado:** "La OT se creó." y el técnico ya asignado. Si no se pudo asignar: "La OT se creó, pero no se pudo asignar. Elegí los técnicos abajo."
**Captura:** `gestion/ordenes/nueva-con-tecnico`

### Dejar que la asigne el coordinador regional
1. Completá todo menos **Técnicos** y tocá **Crear OT**.
**Resultado:** "La OT se creó. Asignala abajo o dejala para el coordinador regional." A él le llega el aviso en el momento.
**Captura:** `gestion/ordenes/nueva-sin-tecnico`

### Crear la OT correctiva desde las fallas de un formulario
1. Abrí la OT donde se completó el formulario y tocá **Ver respuestas**.
2. Si dice **Con fallas**, tocá **Crear OT correctiva**.
3. Revisá el título, la descripción (ya trae cada falla) y el técnico. Tocá **Crear OT**.
**Resultado:** una OT nueva en el mismo local, con prioridad Alta, que nombra la OT de origen en la descripción.

### Cambiar de local o de técnico
Si cambiás el **Local**, se sacan los equipos elegidos (son del local anterior) y se eligen de nuevo.
Si empezaste por el técnico y lo cambiás por otro que no atiende el local elegido, el local se vacía para elegirlo de nuevo.
Si sacás el técnico y el local, la pantalla vuelve a empezar (cualquiera de los dos puede ir primero).

### Una OT sin hora
Dejá **Hora (opcional)** vacía. La OT queda para ese día: en la Agenda va primera del día y dice **Sin hora**; en las listas, el portal y la app del técnico se ve solo la fecha.

## Mensajes posibles
| Mensaje | Cuándo |
|---|---|
| Elegí el local. | Al crear sin local |
| La OT se creó. Asignala abajo o dejala para el coordinador regional. | Se creó sin técnico |
| Elegí al menos un formulario. | Al crear sin formulario |
| Elegí la fecha. | Al crear sin fecha |
| Para poner hora, elegí también la fecha. | Hora elegida sin fecha |
| Contá en pocas palabras qué hay que hacer. | Sin título |
| No hay opciones con ese nombre. | Lo buscado no está en la lista |

## Datos demo
`admin@demo.gior`: Tomás Técnico atiende Palermo Soho y Belgrano; Tamara Técnica, Belgrano, Caballito y Recoleta. Belgrano tiene "Cámara de congelados"; Palermo Soho tiene "Horno convector" y "Freidora doble".

## + Nuevo … en las listas

En "Técnicos", al final de la lista está **+ Nuevo …** para crear lo que falta sin salir: ver [Inicio › Crear lo que falta desde una lista](inicio.md#crear-lo-que-falta-desde-una-lista-nuevo-). Lo nuevo queda elegido.
