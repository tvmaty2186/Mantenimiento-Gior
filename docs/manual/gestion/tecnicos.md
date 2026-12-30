# Técnicos y ficha del técnico

**Para qué sirve:** ver los técnicos y cargar en qué especialidades y en qué locales trabaja cada uno.
**Quién la ve:** permiso `tecnicos.ver` o `tecnicos.administrar` (para cambiar: `tecnicos.administrar`) ·
**Cómo se llega:** Personal › Técnicos (`/admin/tecnicos`) y tocando el nombre (`/admin/tecnicos/<id>`)

## Lista de técnicos
Arriba, el submenú **Lista** / **Cuadrillas** (ver `cuadrillas.md`; con `cuadrillas.gestionar`) / **Indicadores de técnicos** (ver `indicadores-tecnicos.md`; solo con `reportes.ver`). En la ficha del técnico, el botón **Indicadores** abre sus números y **Informe diario** lo que hizo cada día.
| Elemento (texto exacto) | Tipo | Qué hace | Cuándo no aparece |
|---|---|---|---|
| Invitar | Botón (arriba a la derecha) | Abre "Invitar a una persona" (mail, nombre y rol) para dar de alta un técnico o un encargado | Sin permiso `usuarios.invitar` |
| Turnos y guardias | Botón (arriba a la derecha) | Abre Turnos y guardias (ya no está en Inicio, ADR 059) | Sin permiso `turnos.ver` |
| Especialidades | Botón (arriba a la derecha) | Abre la lista de especialidades para crear o editar sin cargar un técnico | Sin permiso `configuracion.administrar` |
| **Armar cuadrilla** | Botón (arriba de la tabla) | Con dos o más técnicos tildados dice "Armar cuadrilla (2)" y la arma directo; si no, abre la ventana para elegir. Ver `cuadrillas.md` | Sin `cuadrillas.gestionar` |
| Casilla al lado del nombre | Casilla | Elige al técnico para armar una cuadrilla | Sin `cuadrillas.gestionar` |
| **Cuadrilla de hoy** | Columna | "Cuadrilla 1 con Tamara Técnica", con el color de la cuadrilla, o "Sin cuadrilla". Se puede ordenar y filtrar | Sin `cuadrillas.gestionar` |
| ⋮ ("Acciones de cuadrilla: …") en la fila (también con clic derecho) | Menú. La ayuda de arriba dice "Con los tres puntos de cada técnico armás, movés o sacás de una cuadrilla." Las filas sin casilla dejan el lugar vacío para que la columna quede alineada (ADR 183) | Solo: **Armar cuadrilla** y **Sumar a**. En una cuadrilla: **Armar otra cuadrilla**, **Mover a** y **Sacar de la cuadrilla** | Sin `cuadrillas.gestionar` |
| Tabla de técnicos | Tabla | Nombre, especialidades, locales y turno de hoy (nombre de la ficha, o "Sin turno"). Solo técnicos: quien administra roles no aparece (tampoco en Asignar, Turnos ni GPS) | — |

## Ficha del técnico › "Cuadrilla de hoy"
Con quién está hoy ("Cuadrilla 1 · Con Tamara Técnica", y **Falta confirmar** si todavía no confirmó) o "Sin cuadrilla". El botón **Ver cuadrillas** abre Cuadrillas. Solo con `cuadrillas.gestionar`.

## Ficha del técnico › "Especialidades y locales"
| Elemento (texto exacto) | Tipo | Qué hace | Cuándo no aparece |
|---|---|---|---|
| Especialidades | Lista desplegable de opción múltiple | Muestra "Tocá para elegir", o "Elegiste N" (los nombres quedan abajo, como etiquetas con ✕). Al tocarla se abre la lista con **Buscar** arriba y una casilla por especialidad | Sin `tecnicos.administrar` (se ve como texto) |
| Etiquetas debajo de la lista (ej.: "Gas ✕") | Etiquetas | Lo elegido; la ✕ ("Quitar Gas") lo saca | Sin nada elegido |
| + Nueva especialidad | Última opción de la lista | Abre la ventana "Nueva especialidad" | Sin permiso `configuracion.administrar` |
| Locales donde trabaja | Lista desplegable de opción múltiple | Igual que Especialidades, con los locales | — |
| Guardar técnico | Botón | Guarda especialidades y locales | — |

## Ficha del técnico › "Seguimiento GPS"
| Elemento (texto exacto) | Tipo | Qué hace | Cuándo no aparece |
|---|---|---|---|
| Cómo se lo sigue | Texto | "Se lo sigue siempre, de día y de noche, mientras el seguimiento de la empresa esté prendido." (con el tilde), "Según sus turnos publicados: en trabajo y guardia activa sí; en franco, vacaciones, licencia o guardia pasiva, no." (tiene turnos) o "No tiene turnos cargados: se lo sigue en el horario de la empresa (Configurar seguimiento)." | — |
| Seguir las 24 horas | Casilla | Con la ayuda "Tildalo para que la app mande su ubicación todo el día, sin importar turnos ni horario." | Sin `configuracion.administrar` se ve gris (no se puede cambiar) |
| Guardar seguimiento | Botón | Guarda el tilde | Sin `configuracion.administrar` |

### Ventana "Nueva especialidad"
| Elemento | Tipo | Qué hace |
|---|---|---|
| Nombre | Campo | Nombre de la especialidad (hasta 60 letras) |
| Color | Campo de color | Color con el que se ve la especialidad |
| Crear | Botón principal | Crea la especialidad, cierra la ventana y la deja elegida en la ficha |
| Cancelar / ✕ ("Cerrar") / tecla Escape | Botones | Cierran la ventana sin crear nada; lo cargado en la ficha queda igual |

## Informes diarios (todos los técnicos)
**Cómo se llega:** Inicio › **Informes diarios** o menú **Operación** › **Informes diarios** (`/admin/informes`) ·
**Quién lo ve:** permiso `informe_diario.ver` · pedido del dueño del 21/12.
Ayuda: "Elegí un día y tocá un técnico para ver su informe: sus OT, sus tareas y su recorrido."

| Elemento (texto exacto) | Tipo | Qué hace | Cuándo no aparece |
|---|---|---|---|
| (Día), por ejemplo "Lunes, 21/12/2026" | Título | El día que se está mirando (hoy al entrar) | Siempre |
| **Día anterior** / **Día siguiente** / **Hoy** | Botones | Cambian de día | **Día siguiente** no aparece en hoy; **Hoy** solo en otro día |
| **Ir a otro día** y **Ver día** | Campo de fecha y botón | Van al día escrito (dd/mm/aaaa) | Siempre |
| Técnico | Columna (enlace) | Nombre; tocarlo abre su informe de ese día | Siempre |
| En cuadrilla con | Columna | Con quiénes estuvo ese día ("—" si trabajó solo; "Sin compañeros" si estaba en una cuadrilla de uno) | Siempre |
| Revisado | Columna | **Revisado** (verde) si alguien ya marcó el informe de ese día como revisado; "—" si no (ADR 183) | Siempre |
| OT del día | Columna | Cuántas OT tuvo ese día y cuántas hechas, por ejemplo "1 (0 hechas)" | Siempre |
| Otras tareas | Columna | Cuántas tareas cargó en la app | Siempre |
| Recorrido | Columna | Los locales del día con la hora de llegada y salida ("Palermo Soho 13:46 a 15:10"; hoy, si sigue: "(sigue ahí)"). Sin nada: "Sin actividad" | Siempre |
| **Ver informe** | Botón | Abre el informe diario del técnico en ese día | Siempre |

Primero van los técnicos con actividad y después los demás, por nombre. En el celular, en lugar de la tabla, una lista
con los mismos datos. Sin técnicos: "No hay técnicos para mostrar.".

## Informe diario del técnico
**Cómo se llega:** **Informes diarios** › el técnico, o ficha del técnico › **Informe diario** (`/admin/tecnicos/<id>/informe`) · **Quién lo ve:** permiso
`informe_diario.ver` (Gerente, Jefe de área, Administrativo y Solo lectura: todos los técnicos; Coordinador
regional: sus técnicos a cargo) · ADR 144.
Ayuda: "Elegí un día: sus OT, las otras tareas que cargó y su recorrido por los locales."

| Elemento (texto exacto) | Tipo | Qué hace | Cuándo no aparece |
|---|---|---|---|
| ← (nombre del técnico) | Enlace | Vuelve a la ficha del técnico | — |
| "Domingo 20/12/2026" | Título | El día que se está viendo (de entrada, hoy) | — |
| ‹ Día anterior · › Día siguiente · Hoy | Botones | Cambian el día | **Día siguiente** y **Hoy** no aparecen si ya es hoy |
| Ir a otro día y **Ver día** | Campo de fecha (dd/mm/aaaa) y botón | Abre ese día | — |
| **Revisión** | Sección | Si ya se revisó: **Revisado** y "Revisado por (persona), (dd/mm/aaaa hh:mm)" con el comentario. Si no: **Comentario** (opcional; ayuda "Dejá constancia de que leíste el informe. Si algo no cierra, contalo en el comentario.") y el botón **Marcar revisado**. En tu propio informe: "Todavía no lo revisó nadie." (ADR 183) | — |
| **Cuadrilla N** | Renglones (arriba) | Con quiénes estuvo y en qué horario: "Con Tamara Técnica, de 09:00 a 13:00" (ADR 154). Si no tuvo compañeros, solo el horario: "De 09:00 a 13:00" (antes decía "Con , desde las…") | Si trabajó solo |
| **OT del día (N)** | Lista | Hora, código (abre la OT), estado, "De un ticket" si vino de un local, título y local. Son las OT del técnico programadas, empezadas o terminadas ese día, o en las que anotó algo | Sin OT: "No hay OT de este día." |
| **Otras tareas (N)** | Tabla | **Hora**, **Lugar** y **Qué hiciste**: lo que el técnico cargó en la app. Si anotó materiales, abajo: "Materiales: 2,5 m Burlete de goma, 8 u Tornillos autoperforantes" (ADR 150). Si pidió algo desde la tarea: "Pedidos: SOL-000009" (el código abre la solicitud, ADR 151). Si la hizo en cuadrilla: "Con Tomás Técnico · Cargada por Tomás Técnico" (ADR 154) | Sin tareas: "No hay tareas cargadas este día." |
| **Recorrido (N)** | Tabla (al final; en celular, lista) | Ayuda "Las llegadas y salidas las marca el sistema solo, con el GPS del celular." Columnas **Local**, **Llegó**, **Se fue** y **Tiempo** ("45 min", "1 h 05 min"). **Se fue** puede decir **Sigue ahí** (verde, hoy, todavía está) o **Sin ubicación desde las hh:mm** (amarillo: el celular dejó de mandar la ubicación). "Antes de las 00:00" si llegó el día anterior (ADR 145) | Sin locales: "No estuvo en ningún local este día." |
| **Materiales usados (N)** | Tabla (debajo de Recorrido; en celular, lista) | Lo que el técnico usó ese día: **Hora**, **Cantidad** ("2,5 m"), **Material** y **Dónde se usó** (el código de la OT, que la abre, o el texto de la tarea, y el local). Sale del cierre de las OT (ADR 149) y de sus tareas (ADR 150) | Sin materiales: "No se anotaron materiales usados este día." |
| **Solicitudes (N)** | Lista (al final) | Lo que pidió el técnico (o se pidió para él) ese día: hora, código (abre la solicitud), estado, **Urgente**, la OT si es de una, qué pidió, **De la tarea:** con el texto de la tarea si la pidió desde una (sale en el día de la tarea, ADR 151) y el motivo | Sin solicitudes: "No hubo solicitudes de materiales este día." |
| **Días con actividad** | Tabla (a la derecha; abajo en celular) | Los últimos 60 días con algo: **Día** (abre ese día), **OT** y **Tareas**. El día abierto va resaltado | Sin actividad: "No hay actividad en estos días." |

Desde el panel no se cargan ni se corrigen tareas: las carga el técnico en la app, el mismo día o el siguiente.

## Acciones
### Marcar revisado el informe diario de un técnico
1. Entrá a **Informes diarios** y tocá el técnico (o desde Inicio, la tarjeta **Informes de ayer sin revisar**).
2. Leé el informe. En **Revisión**, si querés, escribí un **Comentario** (ejemplo: `Todo en orden`).
3. Tocá **Marcar revisado**.
**Resultado:** "El informe quedó revisado." y la sección dice quién y cuándo. No se puede deshacer ni cambiar: queda como constancia.
Nadie puede revisar su propio informe.
**Captura:** `gestion/tecnicos/marcar-revisado`

### Seguir a un técnico las 24 horas
1. Entrá a **Técnicos** y tocá el nombre del técnico.
2. En **Seguimiento GPS**, tildá **Seguir las 24 horas**.
3. Tocá **Guardar seguimiento**.
**Resultado:** el aviso "Listo. Se guardó el seguimiento del técnico." y **Cómo se lo sigue** pasa a "Se lo sigue siempre…".
**Captura:** `gestion/tecnicos/seguir-24-horas`

### Agregar especialidades a un técnico
1. Andá a Personal › **Técnicos** y tocá el nombre.
2. Tocá **Especialidades**. Se abre la lista.
3. Escribí en **Buscar** (si no está y tocás **+ Nueva especialidad**, lo escrito ya viene en Nombre) (no hace falta poner tildes) o tildá directamente las que correspondan. Podés tildar varias.
4. Tocá fuera de la lista (o Escape) para cerrarla. Lo elegido queda abajo como etiquetas.
5. Tocá **Guardar técnico**.
**Resultado:** "Las especialidades y los locales se guardaron."
**Captura:** `gestion/tecnicos/especialidades-lista`

### Crear una especialidad que no está, sin salir de la ficha
1. En la ficha del técnico, tocá **Especialidades**.
2. Abajo de todo tocá **+ Nueva especialidad**.
3. Escribí el **Nombre** (ej.: Plomería) y, si querés, cambiá el **Color**.
4. Tocá **Crear**.
**Resultado:** se cierra la ventana, aparece "Se creó la especialidad y quedó elegida." y la especialidad nueva
queda como etiqueta. Falta tocar **Guardar técnico** para guardarla en el técnico.
**Captura:** `gestion/tecnicos/nueva-especialidad`

### Quitar una especialidad
1. Tocá la **✕** de su etiqueta (o destildala en la lista).
2. Tocá **Guardar técnico**.

## Mensajes posibles
| Mensaje | Cuándo |
|---|---|
| Las especialidades y los locales se guardaron. | Al guardar la ficha |
| Listo. Se guardó el seguimiento del técnico. | Al tocar **Guardar seguimiento** |
| Se creó la especialidad y quedó elegida. | Al crear desde la ventana |
| No hay opciones con ese nombre. | Lo buscado no está en la lista (podés crearlo con "+ Nueva especialidad") |
| Ya existe un área con ese nombre. | En la ventana, si el nombre está repetido |

## Datos demo
Informe diario: Tomás Técnico (`usr-tec`) tiene tareas hoy y ayer ("Taller central") y OT en otros días (ver **Días con actividad**). Hoy: la tarea de la cámara de frío con 2,5 m de Burlete de goma y 8 Tornillos, y la solicitud SOL-000009 (Nueva), unida a esa tarea. Tamara (`usr-tec2`) tiene materiales de la OT-000006 el 02/12/2026.
Seguimiento GPS: Tomás y Tamara tienen turnos ("Según sus turnos publicados…"); tildá **Seguir las 24 horas** en uno para ver el otro texto.
`admin@demo.gior` ve "+ Nueva especialidad"; `coordinador@demo.gior` puede elegir especialidades pero no crearlas.

## + Nuevo … en las listas

En "Locales" del perfil, al final de la lista está **+ Nuevo …** para crear lo que falta sin salir: ver [Inicio › Crear lo que falta desde una lista](inicio.md#crear-lo-que-falta-desde-una-lista-nuevo-). Lo nuevo queda elegido.
