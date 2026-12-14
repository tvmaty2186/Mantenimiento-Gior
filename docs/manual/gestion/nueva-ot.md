# Nueva orden de trabajo (OT)

**Para qué sirve:** cargar un trabajo a hacer en un local, con sus equipos y formularios.
**Quién la ve:** permiso `ordenes.crear` · **Cómo se llega:** Operación › Órdenes de trabajo › **Nueva OT**
(`/admin/ordenes/nueva`), o **Nueva OT** desde la ficha de un equipo (viene con el local y el equipo elegidos).

## Qué hay en la pantalla
| Elemento (texto exacto) | Tipo | Qué hace | Cuándo no aparece / está deshabilitado |
|---|---|---|---|
| Local | Lista desplegable (una opción) con Buscar | Elige el local | — |
| + Nuevo local | Última opción de la lista Local | Abre "Nuevo local"; al tocar **Guardar y volver** regresa con lo cargado y el local nuevo elegido | Sin permiso `locales.crear` |
| Equipos | Lista desplegable (varias), al lado de Local | **Solo los equipos del local elegido**; lo elegido queda como etiquetas con ✕ | Deshabilitada hasta elegir el local (ayuda: "Elegí el local para ver sus equipos.") |
| + Nuevo equipo | Última opción de Equipos | Abre "Nuevo equipo" con el local de la OT; **Guardar y volver** regresa con todo y el equipo elegido | Sin permiso `equipos.crear` o sin local |
| Título | Campo | Qué hay que hacer | — |
| Descripción (opcional) | Texto largo | Detalle | — |
| Prioridad · Cuándo se atiende | Listas | Prioridad: qué tan grave es. Cuándo se atiende: Programada (cuando se agende) o Inmediata (va a quien está de turno o de guardia) | — |
| Especialidad (opcional) | Lista desplegable (una opción) | Especialidad de la OT; la ✕ al lado del campo (o tocarla otra vez) la quita | — |
| + Nueva especialidad | Última opción de Área | Ventana para crearla; queda elegida | Sin permiso `configuracion.administrar` |
| Programada para · Vence | Fecha y hora | — | — |
| Técnicos (opcional) | Lista desplegable (varias) | Igual que en la ficha de la OT: grupos **Sugeridos** y **Otros** con el motivo en gris. Ayuda: "El primero que elijas queda como principal. Podés cambiarlo después en la OT." | Sin permiso `ordenes.asignar`; deshabilitada hasta elegir el local ("Elegí el local para ver quién lo atiende.") |
| Formularios a completar | Lista desplegable (varias) | Grupos **Sugeridos** (los del tipo de equipo elegido, o del local si no hay equipos) y **Otros** | Sin formularios publicados |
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

### Crear la OT y mandar a un técnico de una vez
1. Elegí el **Local** y la **Especialidad** (ejemplo: `Palermo Soho`, `Refrigeración`).
2. Tocá **Técnicos** y elegí de **Sugeridos** (ejemplo: `Tamara Técnica`). Si hace falta, elegí de **Otros** mirando el motivo.
3. Tocá **Crear OT**.
**Resultado:** "La OT se creó." y el técnico ya asignado. Si no se pudo asignar: "La OT se creó, pero no se pudo asignar. Elegí los técnicos abajo."
**Captura:** `gestion/ordenes/nueva-con-tecnico`

### Crear la OT correctiva desde las fallas de un formulario
1. Abrí la OT donde se completó el formulario y tocá **Ver respuestas**.
2. Si dice **Con fallas**, tocá **Crear OT correctiva**.
3. Revisá el título, la descripción (ya trae cada falla) y el técnico. Tocá **Crear OT**.
**Resultado:** una OT nueva en el mismo local, con prioridad Alta, que nombra la OT de origen en la descripción.

### Cambiar de local
Si cambiás el **Local**, se sacan los equipos elegidos (son del local anterior) y se eligen de nuevo.

## Mensajes posibles
| Mensaje | Cuándo |
|---|---|
| Elegí el local. | Al crear sin local |
| Contá en pocas palabras qué hay que hacer. | Sin título |
| No hay opciones con ese nombre. | Lo buscado no está en la lista |

## Datos demo
`admin@demo.gior`: Belgrano tiene "Cámara de congelados"; Palermo Soho tiene "Horno convector" y "Freidora doble".

## + Nuevo … en las listas

En "Técnicos", al final de la lista está **+ Nuevo …** para crear lo que falta sin salir: ver [Inicio › Crear lo que falta desde una lista](inicio.md#crear-lo-que-falta-desde-una-lista-nuevo-). Lo nuevo queda elegido.
