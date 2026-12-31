# App Gior Técnicos (celular)

**Para qué sirve:** ver las OT que tenés asignadas, completar sus formularios (con fotos, firma, GPS y QR) y moverlas (iniciar, pausar, finalizar) desde el celular.
**Quién la ve:** técnicos (permiso `ordenes.ejecutar` para mover las OT) · **Cómo se llega:** abrí la app
"Gior Técnicos" en el celular.

**Solo desde la app** (ADR 136): el técnico no entra al sistema de gestión ni al portal de los locales. Si abre
`mantenimiento-gior.vercel.app` en el navegador, ve **Entrá desde la app** ("{su nombre}, tu trabajo se hace desde la
app de técnicos del celular." y "Ahí tenés tus OT, avisos, pedidos y turnos. Si todavía no la tenés, bajala con este
botón."), con los botones **Bajar la app** (baja la APK, `/app`) y **Salir**.
**Captura:** `tecnicos/solo-app`

## Qué hay en la pantalla
### Ingresar al sistema
| Elemento (texto exacto) | Tipo | Qué hace | Cuándo no aparece / está deshabilitado |
|---|---|---|---|
| Usuario o mail | Campo | Tu nombre de usuario (ej.: `lperez`) o, si preferís, tu mail | – |
| Contraseña | Campo | Tu contraseña | – |
| Mostrar contraseña / Ocultar contraseña | Botón (ojo) | Muestra u oculta lo que escribiste en Contraseña | – |
| Logo y "Gior Técnicos" | Texto | Arriba, el nombre de la app | Siempre |
| Ingresar | Botón grande | Entra a la app. Con un campo vacío dice "Escribí tu usuario y tu contraseña." | Deshabilitado si la app no está configurada |
| "¿No podés entrar? Llamá a coordinación y te ayudan con el usuario." | Ayuda | Qué hacer si no podés entrar | Siempre |

### Elegí la empresa
| Elemento (texto exacto) | Tipo | Qué hace | Cuándo no aparece |
|---|---|---|---|
| Un botón por empresa | Botón | Entra a esa empresa (la app la recuerda) | Si tenés una sola empresa, no aparece la pantalla |
| Probar de nuevo | Botón | Vuelve a cargar las empresas | Solo si hubo un error |
| Salir | Botón | Pregunta "¿Salir de la app?" y cierra la sesión. Va separado abajo para no tocarlo sin querer | – |

Sin señal (ADR 180): la app entra sola con la última empresa y los términos ya aceptados. Si nunca entraste con señal en este celular,
la pantalla se llama **Sin conexión**, explica que hace falta señal la primera vez y tiene **Probar de nuevo**.

### Términos de uso
| Elemento (texto exacto) | Tipo | Qué hace |
|---|---|---|
| Aviso "Para usar la app tenés que leer y aceptar estos términos. Queda registrado con fecha y hora." | Aviso | Explica la pantalla |
| Versión: dd/mm/aaaa | Texto | Fecha de la versión de los términos |
| Para qué es esta app · Ubicación · Fotos, firmas y registros · Tus datos | Secciones | Texto de los términos |
| Acepto | Botón | Registra tu aceptación (fecha y hora del servidor, celular) y entra al **Inicio** |
| Salir | Botón | Cierra la sesión sin aceptar |

### Inicio
Es la primera pantalla después de ingresar (ADR 121). Arriba, el saludo; abajo, un botón grande por cada cosa que
podés hacer. Cada uno ve solo los botones de lo que su rol tiene permitido.

| Elemento (texto exacto) | Tipo | Qué hace | Cuándo aparece |
|---|---|---|---|
| "Hola, (tu nombre)" y abajo la fecha ("Sábado 19/12/2026") | Texto | Saludo y día de hoy | Siempre |
| "Hoy: (turno) · 08:00 a 17:00" | Etiqueta con un punto del color del turno | Tu turno de hoy según la planilla de turnos. Franco o vacaciones van sin horario | Si podés ver tus turnos. Sin turno cargado dice "Hoy no tenés turno cargado" |
| "Estás en (local) desde las (hh:mm)" | Tarjeta verde (solo para leer) | En qué local te detectó el sistema y desde qué hora. Las llegadas y salidas las marca solo, con el GPS (ADR 145): no hay que tocar nada | Mientras estás en un local |
| "Los avisos están apagados: no te vas a enterar cuando te asignen una OT." y **Activar avisos** | Aviso rojo y botón | Los avisos del celular están apagados para Gior Técnicos. El botón muestra el cartel del celular o abre los ajustes (Notificaciones › **Permitir**) | Sin permiso de avisos (ADR 130) |
| "Para que la alarma de OT suene en No molestar, permitilo para Gior Técnicos." y **Sonar en No molestar** | Aviso amarillo y botón | Abre **Acceso a No molestar** del celular: buscá **Gior Técnicos** y activalo. Aparece una sola vez | Android, con los avisos prendidos |
| "Elegí "Permitir todo el tiempo" así tu ubicación se manda con la app cerrada." y **Permitir ubicación** | Aviso amarillo y botón | Falta el permiso de ubicación "Todo el tiempo". El botón muestra los carteles del celular o abre los ajustes (Permisos › Ubicación › **Permitir todo el tiempo**) | La empresa sigue a los técnicos y el permiso no está dado |
| "Gior Técnicos – Compartís tu ubicación en el horario de trabajo." | Aviso fijo del celular | Dice que la app manda tu ubicación aunque esté cerrada | Con el permiso "Todo el tiempo" y la sesión abierta |
| "Hoy trabajás solo" y **Armar cuadrilla** | Una línea con enlace | Abre **Mi cuadrilla**. Si la empresa tiene vehículos, es la tarjeta completa (ver abajo) | Si no estás en una cuadrilla |
| **Lo que sigue** | Tarjeta con borde | La OT que toca ahora (ADR 180): primero la que está en curso, después las vencidas o atrasadas, las urgentes de hoy, las devueltas y el resto. Dice cuándo ("Hoy 13:00"), título, local, la etiqueta roja **Vencida** o **Atrasada 2 h** si corresponde, y **Seguir con la OT** (en curso) o **Ver la OT**. Vencida o atrasada lleva borde rojo | Si tenés alguna OT abierta |
| **También para hoy** | Lista corta | Hasta 3 OT más, en el mismo orden, con su etiqueta roja si están atrasadas. Si hay más, **Ver (n) más en Mis OT** | Si tenés más de una OT para hoy |
| **Mi trabajo** y **Mis cosas** | Títulos | Agrupan los botones: Mis OT, Informe diario, Avisos, Mis pedidos y Pedir materiales; Herramientas y EPP, Auditorías, Mis turnos, Mis locales y Mi credencial | Siempre |
| **Mis OT** | Botón | Abre **Mis OT** con tus OT de cada día (ADR 146). Detalle: "1 atrasada" en rojo (y la burbuja con cuántas) o "4 abiertas" / "Sin OT abiertas" | Con permiso para ver o hacer OT |
| **Informe diario** | Botón | Abre tu **Informe diario** de hoy. Detalle: "OT y tareas del día" | Con permiso para cargar el informe diario (ADR 144) |
| **Avisos** | Botón | Abre **Avisos**. Detalle: "2 sin leer" / "Al día" | Siempre |
| **Herramientas y EPP** | Botón | Abre lo que tenés a cargo. Detalle: "2 para revisar" (entregas por confirmar, devoluciones por firmar, herramientas vencidas y ropa o EPP para reponer) / "Al día" | Con permiso para ver herramientas |
| **Auditorías** | Botón | Abre **Auditorías de herramientas**. Detalle: "1 para responder" (también préstamos por confirmar) / "Nada pendiente" | Con permiso para ver herramientas |
| **Mis pedidos** | Botón | Abre tus pedidos de materiales. Detalle: "1 para retirar" / "Ver cómo van" | Con permiso para ver pedidos |
| **Pedir materiales** | Botón | Abre **Pedir materiales**. Detalle: "Repuestos, EPP y más" | Con permiso para pedir |
| **Mis turnos** | Botón | Abre **Mis turnos**. Detalle: "Hoy: (turno)" / "Ver el mes" | Con permiso para ver turnos |
| **Mis locales** | Botón | Abre **Mis locales**. Detalle: "3 locales" | Si tenés locales a cargo |
| **Mi credencial** | Botón | Abre tu perfil y la credencial con QR. Detalle: "Perfil y QR" | Siempre |
| Burbuja roja con número | Marca en el ícono del botón | Cuántas cosas pendientes hay ahí (99+ si son más). El detalle va en rojo solo si es urgente (OT atrasadas, herramientas vencidas, auditorías, vehículo); si no, en violeta. Sin pendientes no aparece y el detalle va en gris | Cuando hay algo pendiente |
| Tirar hacia abajo | Gesto | Actualiza todo (también las burbujas) | Siempre |
| 🔔 Campanita y ⋮ (arriba a la derecha) | Botones | **Avisos** con su globito y **Más opciones** (ver abajo) | Siempre |

**Captura:** `tecnicos/app/inicio`, `tecnicos/app/inicio-en-local`

#### Tarjeta de cuadrilla (Inicio e Informe diario, ADR 154)
Dice con quién trabajás. Está debajo del turno, y también arriba de todo en **Informe diario** (hoy).

| Elemento (texto exacto) | Tipo | Qué hace | Cuándo aparece |
|---|---|---|---|
| "Hoy trabajás solo" y **Armar cuadrilla** | Tarjeta blanca | Abre **Mi cuadrilla** para elegir con quién estás | Sin cuadrilla hoy |
| "Juan te sumó a su cuadrilla" | Tarjeta amarilla | **Confirmar** (quedan juntos) o **No estamos juntos** | Un compañero te eligió |
| "Hoy estás en cuadrilla con…" · "La armó Carla" | Tarjeta amarilla | Lo mismo. Si es para otro día dice "El 26/12/2026 estás en cuadrilla con…" | La armó el jefe de área |
| "Esperando que confirme Pedro" y **Cancelar pedido** | Tarjeta celeste | Cancela el pedido | Elegiste a alguien y no confirmó todavía |
| "En cuadrilla con Pedro" · "Desde las 09:15" · Cuadrilla N | Tarjeta verde | **Sumar a alguien**, **Cambiar** (elegís a otro) y **Salir** | Están juntos |
| "Luis quiere sumarse a tu cuadrilla" | Recuadro amarillo dentro de la verde | **Confirmar** o **No estamos juntos** | Alguien pidió sumarse |

Debajo, el **vehículo** (ADR 156; solo si la empresa cargó vehículos): "Vas en Kangoo 1" con quién lo tiene y **Ver vehículo**, o "Todavía no dijiste en qué vehículo vas." y **Elegir vehículo**. Los dos abren **Vehículo asignado**.

#### Vehículo asignado
Botón de Inicio con el nombre del que llevás y una burbuja con lo que espera respuesta.

| Elemento (texto exacto) | Qué hace | Cuándo aparece |
|---|---|---|
| "Llegó una multa de Kangoo 1" | Tarjeta roja con el día, el motivo y el importe. **Enterado** o **No era yo** | Te cargaron una multa |
| "Juan Pérez te entrega Kangoo 1" | **Recibir** abre el control; **No lo recibo** se lo devuelve | Te lo están entregando |
| "Luis Mora recibió Kangoo 1" | Cómo lo recibió. **Está bien** o **No fue así** | Otro recibió el que tenías |
| Dibujo, nombre, patente, "lo tenés desde hoy 08:10" y kilómetros | El que llevás | Tenés uno |
| **Cosas pendientes (n)** | Lo que hay que hacerle; **Ya lo hice** lo cierra | Hay algo por hacer |
| **Entregar vehículo** | Elegís a un compañero o **Queda libre** | Tenés uno |
| "Esperando que lo reciba Luis" | **Cancelar la entrega** | Lo entregaste y todavía no lo recibió |
| **Cargar kilómetros** | Los que marca el tablero | Tenés uno |
| **Tomar otro vehículo** | Muestra la lista | Tenés uno |
| "No tenés vehículo" y la lista | Cada uno dice **Libre** o "Lo tiene Luis"; tocalo para tomarlo | No tenés ninguno |

#### Mi cuadrilla (elegir compañeros)
Ayuda: "Tocá a quienes están con vos. Queda armada cuando confirman." Lista de técnicos (si uno ya está en una, "Está en la Cuadrilla 3": ahí pedís sumarte), **Buscar compañero** y el botón **Pedir que confirme**.

### Mis OT
Antes se llamaba Almanaque (ADR 146 y 180): la semana con tus OT de cada día, las que ya hiciste y las que vienen.

| Elemento (texto exacto) | Tipo | Qué hace | Cuándo aparece |
|---|---|---|---|
| Semana (L M M J V S D) con ‹ y › | Días que se tocan y botones **Semana anterior** / **Semana siguiente** | Cada día con OT lleva un número con cuántas tiene: violeta si falta alguna, **verde** si ya están todas hechas. El día elegido lleva borde | Siempre |
| **Ver el mes** / **Ver solo la semana** | Enlace | Abre el calendario del mes ("Diciembre 2026" con **Mes anterior** / **Mes siguiente**). Al tocar un día se vuelve a cerrar | Siempre |
| **OT de hoy (21/12)** / **OT del (día)** | Título y tarjetas | Las OT de ese día, primero lo urgente (en curso, vencidas, atrasadas…), con código, cuándo, título, local, estado y prioridad. Las vencidas o atrasadas van con borde y etiqueta roja (**Vencida**, **Atrasada 2 h**). Al tocar una se abre | Siempre. Sin OT: "Sin OT para este día." |
| **Abiertas sin fecha** | Título y tarjetas | Tus OT abiertas que no tienen día programado | Si hay alguna |
| Tirar hacia abajo | Gesto | Actualiza el mes | Siempre |

Qué día lleva cada OT: el programado; si no tiene, el día en que se terminó. Las canceladas no aparecen.
Sin señal se ve lo último que se cargó de ese mes.
**Captura:** `tecnicos/app/almanaque`, `tecnicos/app/almanaque-dia`

### Mis turnos
| Elemento (texto exacto) | Tipo | Qué hace | Cuándo aparece |
|---|---|---|---|
| "Diciembre 2026" con ‹ y › | Título y botones **Mes anterior** / **Mes siguiente** | Cambian el mes | Siempre |
| Calendario (L M M J V S D) | Tabla | Cada día con la sigla y el color del turno (M = Mañana, N = Noche, F = Franco, V = Vacaciones…). Hoy va resaltado | Siempre |
| Lista de días | Tarjetas | Día ("Hoy 19/12", "Lunes 21/12"), nombre del turno y horario ("08:00 a 17:00" o "Todo el día"). En el mes actual, de hoy en adelante | Con turnos cargados |
| "Sin turnos cargados este mes" | Aviso | — | Mes sin turnos |

Los turnos los carga el jefe de área en la planilla de turnos del panel; en la app solo se miran, y se ven recién
cuando el jefe de área los **publica** (ADR 147). Al publicar, si te cambió algo de hoy en adelante, te llega el aviso
"Ya están tus turnos" o "Cambiaron tus turnos" con los días que cambiaron; después de **Confirmo que lo leí**, el botón
**Mis turnos** abre esta pantalla.
**Captura:** `tecnicos/app/mis-turnos`

### Mis locales
| Elemento (texto exacto) | Tipo | Qué hace | Cuándo aparece |
|---|---|---|---|
| Tarjeta de local | Texto | Nombre, marca, dirección, "Horario de atención: …" y "1 OT tuya abierta" en rojo si tenés OT abiertas ahí | Una por local a cargo (como técnico del local o como personal del local) |
| Cómo llegar | Botón | Abre el mapa del celular con el camino al local | Si el local tiene ubicación o dirección |
| Llamar | Botón | Llama al teléfono del local | Si el local tiene teléfono |
| "No tenés locales a cargo" | Aviso | — | Sin locales |

**Captura:** `tecnicos/app/mis-locales`

### Informe diario
Lo que hiciste en el día (ADR 144). Las OT y el recorrido salen solos; las tareas que no son OT las sumás vos.
Lo ve tu jefe de área o gerente en el panel, en tu ficha de técnico.

| Elemento (texto exacto) | Tipo | Qué hace | Cuándo aparece |
|---|---|---|---|
| ‹ "Hoy · (fecha)" › | Título y botones **Día anterior** / **Día siguiente** | Cambian el día. Ayer dice "Ayer · (fecha)". No pasa de hoy | Siempre (en hoy, › queda gris) |
| "Lo que hiciste hoy: las OT salen solas; sumá las otras tareas con Agregar tarea." | Ayuda | — | Hoy y ayer |
| "Las tareas se cargan y corrigen el mismo día o el siguiente." | Ayuda | Ese día ya no se puede cambiar | Días anteriores a ayer |
| **OT del día** | Sección | Tus OT de ese día: "OT (número) · título", local y "De un ticket" si vino de un local. Al tocar una, se abre | Siempre. Sin OT: "No hay OT de este día." |
| **Otras tareas** | Sección | Hora, dónde y qué hiciste; si anotaste materiales, abajo "Materiales: 2,5 m Burlete de goma, 8 u Tornillos"; si pediste algo desde la tarea, "Pedidos: SOL 9 (5 m Burlete de goma)" (ADR 151). Al tocar una (hoy o ayer) se abre para corregirla o borrarla | Siempre. Sin tareas: "No hay tareas cargadas este día." |
| **Agregar tarea** | Botón grande | Abre **Nueva tarea** en una hoja que sube desde abajo, con **Guardar tarea** y **Cancelar** fijos abajo (ADR 180). Al corregir una tarea, además **Borrar tarea**, que pregunta "¿Borrar la tarea?" antes | Hoy y ayer |
| **Problemas que encontré** | Sección | Lo que reportaste ese día y, en hoy, lo de otros días que sigue sin terminar ("Reportado el 30/12"). Cada uno dice qué pasa, el local y cómo va: **Avisado**, **Lo están viendo**, **Con OT** (con el número), **Resuelto**, **No se hace** (con el motivo) o **Unido a otro**. Sin señal: **Sin enviar** (ADR 202) | Siempre |
| **Reportar un problema** | Botón | Abre el formulario para avisar de algo que no podés resolver | Hoy |
| "Sin señal: no hay datos guardados de este día." y **Probar de nuevo** | Aviso amarillo y botón | Sin señal y sin nada guardado de ese día: no se muestran listas vacías que no son ciertas | Sin señal |
| **Recorrido** | Sección (al final) | Ayuda "Las llegadas y salidas las marca el sistema solo, con el GPS del celular." y, por cada local, "Llegó 10:05 · Se fue 11:20 · 1 h 15 min". Si seguís ahí: "Sigue ahí"; si el celular dejó de mandar la ubicación: "Sin ubicación desde las hh:mm" (ADR 145) | Siempre. Sin locales: "No estuviste en ningún local este día." |
| **Materiales usados** | Sección (debajo de Recorrido) | Todo lo que usaste ese día: "2,5 m · Burlete de goma" y abajo la hora, la OT ("OT 123") o la tarea, y el local. Sale de las OT que finalizaste (ADR 149) y de tus tareas (ADR 150) | Siempre. Sin nada: "No se anotaron materiales usados este día." |
| **Pedidos del día** | Sección (al final) | Lo que pediste ese día: "SOL 9" (y la OT si es de una), "De la tarea: …" si la pediste desde una tarea (sale en el día de la tarea), qué pediste, el motivo, el estado (En preparación, En compras, Para retirar, Entregada, Rechazada, Cancelada), **Urgente** si lo marcaste y la hora | Siempre. Sin pedidos: "No hubo solicitudes de materiales este día." |
| **Nueva tarea** / **Editar tarea** | Formulario | **Dónde la hiciste** (**Buscar local** y, abajo, **Tus locales**: los locales que tenés a cargo, por nombre; si no tenés ninguno, los primeros locales por nombre. Al escribir, **Locales que coinciden** busca en todos los locales. **Otro lugar** para escribirlo; **Cambiar** vuelve a elegir) y **Qué hiciste** (hasta 2000 letras). Después **Materiales usados** (ayuda "Si usaste materiales en esta tarea, anotalos acá."; por material **Descripción**, **Cantidad**, **Unidad** (lista desplegable: al tocarla se abren todas las unidades —Unidad, Par, Caja, Paquete, Kilo, Metro, Litro y más— con **Buscar** arriba; se elige una y se cierra) y **Quitar**; botón **Agregar material**) y **Pedido de materiales** (ayuda "Si te falta algo, pedilo: se guarda la tarea y el pedido queda unido a ella."; botón **Pedir materiales**). Botones **Guardar tarea**, **Borrar tarea** (solo al editar) y **Cancelar** | Al tocar Agregar tarea o una tarea |

**Captura:** `tecnicos/app/informe-diario`, `tecnicos/app/informe-nueva-tarea`

#### Menú ⋮ (Más opciones)
| Elemento (texto exacto) | Qué hace | Cuándo aparece |
|---|---|---|
| Buscar actualizaciones | Busca una versión nueva de la app y la baja (ADR 064) | Siempre |
| Actualizar ahora | Reinicia la app con la versión nueva | Cuando ya bajó una versión nueva (en lugar de Buscar actualizaciones) |
| Cambiar empresa | Vuelve a "Elegí la empresa" | Si tenés más de una empresa |
| Privacidad | Abre en el navegador la política de privacidad: qué datos se guardan, para qué y cómo pedir que se borren (ADR 201) | Siempre |
| Modo sol: prender / Modo sol: apagar | Alto contraste para usar al sol: fondo blanco, letras negras y más grandes, bordes gruesos. La app se reinicia para aplicarlo y lo recuerda (ADR 180) | Siempre |
| Salir | Pregunta "¿Salir de la app?" (lo que no se mandó queda en el celular) y cierra la sesión | Siempre |
| Versión del sistema: (versión) | Qué versión de la app tenés | Siempre, abajo |

### Barra de arriba (todas las pantallas)
| Elemento | Tipo | Qué hace | Cuándo aparece |
|---|---|---|---|
| ← (Volver) | Botón | Vuelve a la pantalla anterior; si la abriste desde un aviso, va al **Inicio** | En todas las pantallas menos el Inicio |
| Campanita (Avisos) | Botón | Abre los avisos, con la cantidad sin leer | En todas las pantallas |
| ⋮ (Más opciones) | Botón | Buscar actualizaciones, Cambiar empresa, Salir | En todas las pantallas |

### Avisos
| Elemento (texto exacto) | Tipo | Qué hace | Cuándo aparece |
|---|---|---|---|
| Para hacer (n) · Para enterarte (n) | Solapas | **Para hacer**: lo que espera algo tuyo. **Para enterarte**: novedades. El número es lo que falta leer o firmar | Siempre |
| Hoy, Ayer, Esta semana, Antes | Títulos | Separan los avisos por día. Lo urgente sin leer va primero; si es de otro día, arriba de todo en **Urgente** | Según los avisos que haya |
| "Sin señal · datos de las hh:mm" | Franja amarilla | Se ven los avisos guardados en el celular. Si no hay ninguno guardado: "Sin señal: no hay datos guardados. Probá de nuevo con señal." | Sin señal (ADR 180) |
| Tarjeta de aviso | Botón | Un círculo de color con un dibujo, qué pasó en letra grande en dos renglones como máximo y con el título acortado ("OT nueva: …", "Préstamo: …", "Devuelta: …"), abajo dónde y cuándo ("Café Belgrano, Cabildo 2100. Mañana a las 09:00"), y al final, chico, hace cuánto llegó y el código. Al tocarla abre el aviso | Una por aviso (los últimos 100 de cada solapa) |
| Colores del círculo | Dibujo | Rojo: urgente o vencido. Azul: trabajo nuevo o mensaje. Verde: listo. Amarillo: espera tu respuesta o tu firma. Gris: novedad | Siempre |
| Tarjeta toda roja | Tarjeta | Una urgencia que todavía no abriste | Urgencias sin leer |
| Punto de color y letra negra | Marca | Falta leerlo, o falta tu firma. Los leídos se ven grises | Sin leer o sin firmar |
| Ver trabajo, Confirmar y firmar, Firmar devolución, Ver pedido, Ver vehículo, Ver auditoría, Ver cuadrilla, Ver lo que tengo | Botón en la tarjeta | Abre directo lo que hay que hacer y deja el aviso como leído (en una OT, frena la alarma) | En **Para hacer**, si hay algo para abrir |
| No hay nada que hacer por ahora. / No hay novedades. | Mensaje | La solapa está vacía | Sin avisos en esa solapa |
| Probar de nuevo | Botón | Vuelve a cargar | Solo si hubo un error |

### Un aviso
| Elemento (texto exacto) | Tipo | Qué hace | Cuándo aparece |
|---|---|---|---|
| Título del aviso | Texto | Qué pasó (por ejemplo "Trabajo nuevo: Cambiar burletes de heladera" o "Urgente: No enfría la cámara") | Siempre |
| Recibido el dd/mm/aaaa hh:mm | Texto | Cuándo llegó el aviso | Siempre |
| Mensaje | Texto | El detalle del aviso. En una OT asignada: local, dirección y cuándo ("Café Belgrano, Cabildo 2100. Mañana a las 09:00"); si la OT es sin hora, solo el día (ADR 133). El código (OT-000128) va al lado de la fecha en que llegó | Si el aviso tiene detalle |
| Confirmo que lo leí | Botón (grande y primero si el aviso no tiene otro botón) | Registra que leíste el aviso, con la fecha y hora del servidor. No se puede deshacer. En una OT asignada, además, frena la alarma: hasta que lo confirmes suena de nuevo cada 2 minutos ("Sin confirmar: …") y a los 5 minutos se avisa a tu jefe de área (ADR 130) | Si todavía no lo confirmaste |
| Listo. Quedó registrado que lo leíste. | Mensaje verde | Se guardó la confirmación | Después de tocar Confirmo que lo leí |
| Leído el dd/mm/aaaa hh:mm | Texto verde | Cuándo confirmaste la lectura | Si ya lo confirmaste |
| Ver trabajo, Confirmar y firmar, Firmar devolución, Ver mis turnos… | Botón | El mismo botón de la tarjeta: abre lo que hay que hacer y deja el aviso como leído | Si el aviso tiene algo para abrir |

### Entregas por confirmar
| Elemento (texto exacto) | Tipo | Qué hace | Cuándo aparece |
|---|---|---|---|
| Confirmá que lo recibiste | Título | — | Si la entrega sigue por confirmar |
| Entregó: (nombre) · dd/mm/aaaa hh:mm | Texto | Quién te lo dio y cuándo | Siempre |
| • 1 par Botines de seguridad | Lista | Qué te dieron | Siempre |
| Ayuda: "Revisá lo que te dieron, firmá y tocá Confirmar y firmar." | Texto | — | — |
| Recuadro de firma | Lienzo | Firmá con el dedo | — |
| Borrar firma | Botón | Limpia el recuadro | Deshabilitado si no firmaste |
| Confirmar y firmar | Botón | Guarda la constancia firmada | — |
| No lo recibí | Botón | Muestra **Qué pasó** y **Avisar que no llegó** | — |
| Qué pasó | Texto | Contá por qué no lo recibiste | Después de No lo recibí |
| Avisar que no llegó | Botón rojo | Cancela la entrega y le avisa al pañol | Después de No lo recibí |
| Volver | Botón | Vuelve a la firma | Después de No lo recibí |
| Herramientas y EPP | Botón | Va a Herramientas y EPP | Después de confirmar o avisar |
| Esta entrega ya no está para confirmar. | Mensaje | Ya la confirmaste o la cancelaron | Si ya está cerrada |

### Mi credencial (perfil)
| Elemento (texto exacto) | Tipo | Qué hace | Cuándo aparece |
|---|---|---|---|
| Credencial digital | Tarjeta | Arriba el nombre de la empresa y "Credencial digital"; en el medio tu foto (o tus iniciales si no hay), tu nombre y apellido y tu rol | Siempre |
| Vigente / Inactivo | Etiqueta verde / roja | Si seguís activo en la empresa | Siempre, en la credencial |
| Código QR y "Escaneá para verificar" | Imagen | Quien lo escanea con la cámara del celular abre la página **Verificación de credencial** | Siempre, en la credencial |
| Sacar foto | Botón | Abre la cámara de adelante para sacarte la foto de la credencial (no se puede elegir de la galería) | Si todavía no tenés foto |
| Cambiar foto | Botón | Igual que Sacar foto; la nueva reemplaza a la anterior en la credencial | Si ya tenés foto |
| Listo. Guardamos tu foto. | Mensaje verde | La foto se guardó | Después de sacar la foto |
| Editar mis datos | Botón | Abre **Mi legajo** para cambiar tus datos (ver "Cambiar mis datos") | Siempre |
| Email, Teléfono, Empresa, Rol, En la empresa desde, Especialidades, Locales | Datos | Tus datos en la empresa (el mail interno de quien entra sin mail no se muestra) | Los que tengan algo cargado |
| Sin señal: ves lo último que bajó (hh:mm). | Mensaje | Sin conexión se ve lo último guardado, también la credencial | Sin señal |

### Verificación de credencial (página web del QR)
| Elemento (texto exacto) | Tipo | Qué hace | Cuándo aparece |
|---|---|---|---|
| Verificación de credencial | Título | Página pública: no hace falta ingresar | Siempre |
| Nombre, Empresa y Rol | Datos | De la persona de la credencial | Si el código existe |
| Vigente / Inactivo y "Credencial vigente: trabaja en la empresa." / "Esta credencial no está vigente." | Etiqueta y mensaje | Si la persona sigue activa en la empresa en este momento | Si el código existe |
| Verificada el dd/mm/aa hh:mm | Texto | Cuándo se consultó (hora de Argentina) | Si el código existe |
| No encontramos esta credencial. | Mensaje rojo, con "Puede estar dada de baja. Pedile a la persona que te muestre la credencial desde su app." | El código no es de ninguna credencial | Si el código no existe |

### Detalle de la OT
Se hace toda en una pantalla larga (ADR 180). Abajo queda fija una barra con el paso que sigue y el resultado de lo último que tocaste.

| Elemento (texto exacto) | Tipo | Qué hace | Cuándo aparece |
|---|---|---|---|
| Tarjeta de arriba | Tarjeta | Lo esencial junto: título, estado, prioridad, **Vencida** o **Atrasada 2 h** en rojo (con borde rojo), **A la guardia** si es para atender ya; el local con su dirección, **Programada para** y **Vence** (en rojo si ya venció); **Cómo llegar** y **Llamar** (al contacto que dejó el local); el último mensaje del local y **Avisale al local** con respuestas de un toque (**Voy para allá**, **Llego en 30 minutos**…) | Siempre (los mensajes, si la OT vino de un pedido) |
| Barra de abajo: **Iniciar** / **Reanudar** / **Pausar** y **Finalizar** | Botones grandes fijos | El paso que sigue según el estado de la OT, siempre a mano | Según el estado |
| Barra de abajo: mensaje | Aviso con ✕ | "Empezaste la OT.", "Sin señal: lo guardamos y se manda solo cuando vuelva.", un error, o "Faltan 3 cosas para finalizar. Mirá la lista." (se actualiza mientras completás; con todo listo dice "Ya está todo: tocá Finalizar.") | Después de tocar algo |
| Descripción · Equipos | Datos | Lo que hay que hacer. **Programada para** muestra fecha y hora, o solo la fecha si la OT es sin hora (ADR 133); en las listas dice "Hoy", "Mañana" o "Mar 22/12" sin hora | Si la OT los tiene |
| Lo que contó el local | Sección | Lo que contó el local al reportar (ADR 137). Mismo título y datos que en el panel (ADR 138). Solo con conexión | OT que nació de un pedido del portal |
| Peligro: (por ejemplo "Agua cerca de la luz") | Cartel rojo | Avisa que hay un peligro: tomá precauciones antes de tocar nada | Si el local marcó un peligro |
| Resumen ("Cámara de frío · No enfría · Frena la venta"), Lo que escribió · Horario para ir · Contacto | Datos | Una línea con el equipo, los síntomas, si anda y si frena la venta; después lo que escribió el local, a qué hora conviene ir y con quién hablar | Si el local los cargó |
| Fotos (miniaturas) | Imágenes | Al tocar una se abre grande | Si el local mandó fotos |
| Ver video N | Botón | Abre el video en el reproductor del celular | Uno por cada video del local |
| "Leé todo lo que hay que hacer. Para completar, tocá Iniciar." · Iniciar | Ayuda y botón | Toma tu ubicación y pasa la OT a En curso. Antes de iniciar los formularios se ven en gris, para leer | OT Asignada |
| "Para seguir completando, tocá Seguir con la OT." · Seguir con la OT | Ayuda y botón | La OT pausada vuelve a En curso y podés seguir completando donde la dejaste | OT Pausada |
| Reanudar | Botón (en la barra de abajo) | Vuelve a En curso | OT Pausada o Devuelta |
| Un formulario por tarjeta: nombre y estado (Sin empezar; A medias, si falta algo obligatorio; Completo, si ya no falta nada; Enviado) | Tarjetas | Cada formulario de la OT, dentro de la misma pantalla y separado por una tarjeta con una línea violeta a la izquierda. Se completa ahí mismo (ADR 149) | Si la OT tiene formularios |
| Materiales usados | Tarjeta | Ayuda: "Anotá cuánto usaste de lo que te entregaron y agregá lo demás a mano." Por cada cosa que te entregaron para la OT: el nombre, **Entregado: N** y el campo **Usado (u)**. Si no te entregaron nada: "No te entregaron materiales para esta OT." | OT En curso |
| Agregar material · Descripción · Cantidad · Unidad · Confirmar · Quitar | Botón y campos | Suma un material escrito a mano; **Unidad** se elige de la lista (con **Buscar**). **Confirmar** lo deja como renglón ("1 l · Pintura blanca", con tilde verde); si falta algo dice "Escribí qué material es." o "La cantidad tiene que ser mayor que cero.". Después, **Agregar otro material** (ADR 196) | OT En curso |
| Renglón confirmado · ✏ Editar · 🗑 Quitar | Renglón y botones | El lápiz vuelve a abrir el material para cambiarlo; el tacho lo saca (con **Deshacer**) | Material confirmado |
| Pedido de materiales · Pedir materiales | Tarjeta y botón | Lo que ya pediste para esa OT, un renglón por material: "2 u · Térmica tetrapolar", la aclaración, el estado (En preparación, En compras, Para retirar, Entregada, Rechazada, Cancelada), el número del pedido y, si te dieron una parte, cuánto falta. Lo pedido sin señal dice **Sin enviar**. Si no pediste nada: "Si te falta algo, pedilo desde acá." El botón abre Pedir materiales con la OT elegida (ADR 200). Fuera de En curso, la tarjeta aparece si hay algo pedido | OT En curso (antes de iniciar, **Pedir materiales** está arriba, al lado de **Cómo llegar**) |
| Firma del local | Tarjeta | "Que firme el encargado o quien esté a cargo del local." **Nombre de quien firma**, **¿Quedó conforme?** (**Conforme** / **No conforme**), **Comentario** de quien firma (opcional si quedó conforme; con No conforme es obligatorio: "Como no quedó conforme, contá qué quedó mal."), el recuadro para firmar con el dedo y **Borrar firma**. Lo mismo que en el panel y el portal (ADR 191) | OT En curso |
| No hay quien firme · Por qué no firmó nadie · Hay quien firme | Botón, campo y botón | Si no hay nadie, tocás **No hay quien firme** y escribís por qué. **Hay quien firme** vuelve a la firma | OT En curso |
| Firma del técnico | Tarjeta | "Firmás vos, que finalizás la OT." Tu nombre, el recuadro y **Borrar firma** | OT En curso |
| "Lo que completás se guarda solo en el celular." | Ayuda | Todo lo que vas escribiendo queda guardado en el celular aunque cierres la app | OT En curso |
| Para finalizar falta: | Cartel rojo | Aparece al tocar **Finalizar** si falta algo, y la pantalla baja hasta él. Un botón por cosa: **Completar** (nombre del formulario), **Revisar los materiales usados**, **La firma del local**, **Tu firma**. Al tocarlo te lleva a esa parte. Lo que vas completando queda tachado en verde; con todo listo dice "Ya está todo: tocá Finalizar." | Al finalizar con algo incompleto |
| Finalizar | Botón | Revisa todo y manda juntos los formularios, los materiales y las firmas (no hay comentarios del trabajo: lo que pasó va en el formulario, ADR 193). La OT pasa a Para validar | OT En curso |
| Pausar | Botón | Pide el motivo. Los formularios a medio hacer se guardan como borrador | OT En curso |
| Por qué la pausás · Pausar la OT · Volver | Campo y botones (en la barra de abajo) | Escribís el motivo y confirmás la pausa, o volvés sin pausar | Después de tocar Pausar |
| Mensajes con el local | Sección | La conversación del pedido: la misma que el encargado ve en su portal (ADR 138). Ayuda: "Lo ve el encargado en su portal y le llega un aviso. Si responde, te llega a vos." | OT que nació de un pedido del portal |
| Mensajes (nombre · fecha y hora · texto) | Lista | Lo que escribieron vos, el local y la oficina; los tuyos van en violeta claro y los avisos del sistema en gris. Si no hay: "Todavía no hay mensajes." | Siempre en la sección |
| Voy para allá · Llego en 30 minutos · Ya llegué · Quedó funcionando | Botones | Mandan ese mensaje al local con un toque. Están en la tarjeta de arriba (**Avisale al local**) | OT de un pedido |
| Escribile al local · Enviar mensaje | Campo y botón | Escribís un mensaje y lo mandás | Siempre en la sección |
| Mandar una foto | Botón | Abre la cámara; la foto queda en **Fotos y archivos** del pedido (en el portal) y se manda el mensaje "Te mandé una foto del trabajo." | Siempre en la sección |
| Fotos y archivos | Sección | Solo para ver lo que te mandó la oficina (coordinador o jefe de área) y lo subido a la OT, en miniaturas: las fotos se ven chiquitas, los videos con el ícono ▶ y los demás archivos con el ícono de documento; debajo, nombre y fecha. Tocá uno para abrirlo. Desde acá no se suben fotos: se suman en el formulario, si lo pide (ADR 191) | Si la OT tiene archivos |
| **Reportar un problema** | Botón | Avisa de otro problema que encontraste en ese local. No cambia la OT (ADR 202) | OT sin terminar |
| Historial | Sección que se abre | Cada cambio de estado (anterior → nuevo), fecha, quién y el motivo. Está cerrado: tocá el título para abrirlo; el número dice cuántos renglones tiene. Cerrado, muestra el último motivo (por qué se devolvió, por ejemplo) | Siempre |

### Preguntas de los formularios
Se responden dentro de la OT, en la tarjeta de cada formulario (ADR 149). Ya no hay que entrar a cada formulario aparte.

| Elemento (texto exacto) | Tipo | Qué hace |
|---|---|---|
| "Podés guardar un borrador y seguir después. Al enviar, ya no se puede cambiar." | Ayuda | Explica la pantalla |
| Preguntas de texto, número, medición, escala, opciones, Sí / No y checklist (Bien, Mal, No aplica) | Campos | Se responden tocando o escribiendo. Las que no dicen "(opcional)" son obligatorias |
| Tareas para tildar | Casillas numeradas | Tocá cada tarea cuando la hiciste: queda en verde. Arriba dice "2 de 5 hechas". Si te equivocaste, tocala de nuevo. Podés guardar el borrador y seguir después. Si la lista no dice "(opcional)", hay que tildar todas para enviar ("Faltan tareas por tildar.") | Si el formulario la tiene |
| Lista desplegable | Fichas o campo | Con hasta 5 opciones se ven como fichas para tocar. Con más, el campo **Elegir** abre una hoja desde abajo con **Buscar**: escribí parte del nombre y quedan las que coinciden | Preguntas de lista desplegable |
| Checklist: Bien · Mal · No aplica | Fichas | Bien en verde, Mal en rojo, No aplica en gris | Preguntas de checklist |
| Fuera de rango | Insignia | La medición está fuera de lo aceptable |
| Elegir fecha · Elegir hora | Botones | Abren el calendario o el reloj del celular (24 h). La fecha queda escrita dd/mm/aaaa y la hora hh:mm |
| Sacar foto · O elegir de la galería | Botón y enlace | Agregan una foto (se achica sola) y la muestran en miniatura grande, con ✕ para quitarla y **Deshacer**. Según la pregunta aparece uno o los dos |
| Adjuntar archivo | Botón | Agrega un PDF, foto, Word o Excel (hasta 4 MB) |
| Quitar | Botón | Saca esa foto o archivo de la respuesta |
| Firmar · Usar esta firma · Borrar firma · Firmar de nuevo | Botones | Firmar abre el recuadro; firmás con el dedo y tocás Usar esta firma. "Firmada" cuando ya está |
| Tomar ubicación | Botón | Guarda la posición del celular y su precisión (± metros) |
| Escanear QR · Cancelar | Botones | Abre la cámara para leer la etiqueta del equipo |
| Tarea 1… · Qué hay que hacer · Especialidad · Urgencia · Agregar tarea · Quitar | Pregunta "Tareas a programar" (recorridas) | Cada tarea se vuelve un ticket del local al enviar |
| Casilla por equipo · Qué le pasa | Pregunta "Equipos del local" (recorridas) | Marca los equipos que no funcionan: ticket y "Fuera de servicio" al enviar. "¿Falta un equipo? Cargalo desde el panel y volvé a abrir el formulario." |
| "Hay mediciones fuera de rango o ítems con falla." | Aviso | Hay algo fuera de lo normal |
| Enviar formulario | Botón | Revisa y envía. Después ya no se cambia |
| Guardar borrador | Botón | Guarda lo que hay para seguir después |

## Acciones
### Entrar por primera vez
1. Abrí **Gior Técnicos**.
2. Escribí **Usuario o mail** (lo más fácil: tu usuario, ej.: `lperez`) y **Contraseña** (con el ojo podés ver lo que escribiste).
3. Tocá **Ingresar**.
4. Si tenés más de una empresa, tocá la tuya.
5. Leé los términos y tocá **Acepto**.
6. El celular pregunta si la app puede mandarte notificaciones: tocá **Permitir** (así te enterás de las OT nuevas).
**Resultado:** ves el **Inicio**. La aceptación queda registrada; no se vuelve a pedir hasta que cambien los términos.
**Captura:** `tecnicos/app/ingresar`, `tecnicos/app/terminos`, `tecnicos/app/permiso-avisos`

### Dejar que la ubicación se mande con la app cerrada
1. En el **Inicio**, tocá **Permitir ubicación** (aparece con el aviso amarillo).
2. Leé el aviso **Tu ubicación en el trabajo** y tocá **Acepto** (con **Ahora no** se cierra y no se pide nada).
3. El celular pregunta por la ubicación: tocá **Mientras se usa la app**.
4. Se abre la pantalla de permisos: elegí **Permitir todo el tiempo** y volvé con ←.
**Resultado:** el aviso amarillo desaparece y en la barra del celular queda "Compartís tu ubicación en el horario de
trabajo.". Desde ahí la ubicación se manda cada 2 minutos (o lo que diga la empresa) en el horario de trabajo,
aunque cierres la app. Al tocar **Salir** se deja de mandar.
**Captura:** `tecnicos/app/permiso-ubicacion-siempre`

### Ver lo que contó el local
1. Abrí la OT.
2. Bajá hasta **Lo que contó el local**: leé el peligro (si hay), qué pasa y el horario para ir.
3. Para hablar con el local, tocá **Llamar**.
4. Tocá una foto para verla grande, o **Ver video 1** para mirar el video.
**Resultado:** llegás sabiendo qué pasa. Si no aparece la sección, la OT no viene de un pedido del portal o no hay señal.

### Escribirle al local
1. En la OT, bajá hasta **Mensajes con el local**.
2. Tocá una respuesta rápida (por ejemplo **Voy para allá**) o escribí en **Escribile al local** y tocá **Enviar mensaje**.
3. Para mandar una foto del trabajo, tocá **Mandar una foto** y sacala.
**Resultado:** "El mensaje se envió." El encargado lo ve en la **Conversación** del pedido en su portal y le llega un
aviso. Cuando el local contesta, te llega el aviso "El local escribió en TK-…", que abre la OT. Necesita señal.

### Cargar una tarea en el informe diario
1. En Inicio tocá **Informe diario**.
2. Tocá **Agregar tarea**.
3. En **Dónde la hiciste** elegí el local (si estás en uno, ya viene elegido). Abajo de **Buscar local** aparecen **Tus locales**; si fue en otro, escribí el nombre en **Buscar local** y elegilo de **Locales que coinciden**, o tocá **Otro lugar** y escribilo (ej.: "Taller central").
4. En **Qué hiciste** contá la tarea (ej.: "Cambié dos tubos del depósito").
5. Tocá **Guardar tarea**: aparece "Listo. Se guardó la tarea." y queda en **Otras tareas**.
- Para corregirla, tocala, cambiá lo que haga falta y **Guardar tarea**; para sacarla, **Borrar tarea** ("Se borró la tarea.").
- Se puede cargar o corregir hoy y ayer. Necesita señal: sin señal dice "Sin señal no se puede guardar la tarea. Probá de nuevo en un rato.".
- Errores: "Escribí qué hiciste.", "Elegí el local o escribí el lugar." y "Revisá los materiales: a uno le falta el nombre o la cantidad.".

### Reportar un problema que no podés resolver
Cuando encontrás algo que necesita otro técnico, un proveedor o un repuesto (ADR 202). Le llega al coordinador como un ticket.
1. En **Informe diario** tocá **Reportar un problema**. Si estás haciendo una OT, usá el mismo botón adentro de la OT.
2. Elegí el local en **¿En qué local?** (si estás en uno, ya viene elegido; desde una OT no se pregunta).
3. En **¿Qué equipo es?** elegí el equipo o dejá **No es de un equipo**. Si ese equipo ya tiene un ticket abierto, te avisa:
   reportalo solo si es otro problema.
4. En **¿Qué pasa?** contá lo que viste.
5. En **¿Qué hace falta?** elegí **Otro técnico**, **Un proveedor**, **Un repuesto** o **Que lo decida el coordinador**.
6. Elegí la **Prioridad** (viene en Media; **Urgente** si hay peligro o el local no puede trabajar) y, si podés, sumá fotos.
7. Tocá **Enviar reporte**.
**Resultado:** "Listo. Le avisamos al coordinador." Queda en **Problemas que encontré**, con cómo va. Cuando cambia, te llega un aviso.
Sin señal: "Guardado. Se manda solo cuando vuelva la señal."
- Errores: "Elegí el local.", "Escribí qué pasa." y "Elegí qué hace falta.".
**Captura:** `tecnicos/app/reportar-problema`, `tecnicos/app/problemas-que-encontre`

### Armar tu cuadrilla
1. En **Inicio** (o en **Informe diario**), tocá **Armar cuadrilla**.
2. Tocá a tu compañero (pueden ser varios).
3. Tocá **Pedir que confirme**.
**Resultado:** "Esperando que confirme Pedro". Cuando confirma, la tarjeta queda verde. Desde ahí, lo que carga uno en **Otras tareas** queda en el informe de todos, con "Cargada por…". Si la corregís, cambia para todos.
**Captura:** `tecnicos/cuadrilla/armar`

### Tomar un vehículo
1. En **Inicio**, tocá **Vehículo asignado** y el que vas a usar (o **Recibir**, si te lo entregan).
2. Marcá **Bien** o **Mal** en Limpieza, Combustible, Aceite, Agua y Ruedas.
3. Escribí los **Kilómetros** que marca el tablero. Si hace falta, contá algo en **Algo para aclarar**.
4. Tocá **Confirmar que lo recibí**.
**Resultado:** queda a tu nombre. Al que lo tenía le llega cómo lo recibiste.
- Errores: "Marcá bien o mal en cada punto.", "Escribí los kilómetros que marca el tablero." y "La última vez tenía 99.512. Revisá el número."
**Captura:** `tecnicos/vehiculo/recibir`

### Ver los papeles del vehículo
1. En **Inicio**, tocá **Vehículo asignado**.
2. Abajo de **Tomar otro vehículo**, tocá **Ver documentación**.
3. Tocá una foto para verla grande, o **Ver documento** si es un PDF.
**Resultado:** ves la cédula, el seguro, la VTV y lo que haya cargado la oficina, con su vencimiento. Las fotos quedan en el celular: si abriste la pantalla una vez con señal, las ves también sin señal. Los PDF necesitan señal.
- Solo ves los del vehículo que tenés. Si no hay nada: "Todavía no tiene documentos cargados.".
**Captura:** `tecnicos/vehiculo/documentacion`

### Entregar el vehículo
1. En **Vehículo asignado**, tocá **Entregar vehículo**.
2. Tocá a tu compañero, o **Queda libre**.
**Resultado:** sigue siendo tuyo hasta que tu compañero lo recibe. Lo que tenga pendiente pasa a quien lo reciba.
**Captura:** `tecnicos/vehiculo/entregar`

### Salir de la cuadrilla o cambiar
1. En la tarjeta verde tocá **Salir** (seguís solo) o **Cambiar** (elegís a otro).
**Resultado:** lo que hicieron juntos queda en los dos informes. Al compañero y al jefe de área les llega el aviso. A la noche la cuadrilla termina sola.
**Captura:** `tecnicos/cuadrilla/salir`

### Sacar de tu informe una tarea en la que no estuviste
1. En **Informe diario**, tocá la tarea que cargó tu compañero.
2. Tocá **No estuve en esta**.
**Resultado:** "Listo. La tarea ya no está en tu informe." Los demás la siguen viendo. Solo la puede borrar quien la cargó.

### Anotar materiales o pedir algo en una tarea propia
1. En el **Informe diario**, tocá **Agregar tarea** (o tocá una tarea de hoy o de ayer).
2. En **Materiales usados** tocá **Agregar material** y escribí **Descripción** (ej.: "Burlete de goma"), **Cantidad** (ej.: "2,5") y en **Unidad** tocá la lista y elegí la unidad (ej.: "Metro (m)"; podés escribir en **Buscar**). Tocá **Confirmar**: queda como renglón ("2,5 m · Burlete de goma"). Para otro, **Agregar otro material**. En cada renglón, el lápiz lo edita y el tacho lo saca (ADR 196).
3. Tocá **Guardar tarea**. Lo anotado aparece en la tarea y en **Materiales usados**, al final del informe.
4. Si te falta algo, en **Pedido de materiales** tocá **Pedir materiales**: se guarda la tarea (si falta algo, avisa igual que **Guardar tarea**) y se abre el pedido con el aviso "El pedido queda unido a tu tarea del informe diario.". Completalo y tocá **Enviar pedido** (ver **Pedir materiales**). El pedido queda unido a la tarea (ADR 151): en la tarea aparece "Pedidos: SOL 9 (5 m Burlete de goma)" y en **Solicitudes**, al final del informe de ese día, "De la tarea: …".
- Por ahora lo que anotás no descuenta stock.

### Ir al local
1. En la OT, tocá **Cómo llegar**.
**Resultado:** se abre el GPS del celular (Google Maps) con el local como destino. Si el local no tiene dirección
cargada, avisa "El local no tiene dirección cargada.".

### Pedir materiales
1. Desde la OT tocá **Pedir materiales** (el pedido queda unido a esa OT), o desde el **Inicio** › **Pedir materiales**.
2. Elegí la categoría: Repuesto, Insumo, Herramienta, EPP o Ropa de trabajo.
3. En **¿Qué necesitás?** escribí el nombre, con o sin tildes (`termica tetrapolar` encuentra "Térmica 4x25 A tetrapolar"):
   si está en el pañol aparece abajo, con su foto si tiene, y lo tocás (la foto queda a la vista); si no, queda lo que escribiste.
4. En **Observaciones (opcional)** aclará lo que haga falta (ejemplo: `Los de puño largo`), también si lo elegiste de la
   lista. Poné la **Cantidad** y, si no es un artículo de la lista, elegí la **Unidad** (con artículo, se ve la del artículo). Tocá **Confirmar**: queda como renglón ("2 par · Guantes", con la aclaración abajo); el lápiz lo edita y el tacho lo saca. Para pedir otra cosa, tocá **Agregar otro** (ADR 196). Si tocás **Enviar pedido** con un renglón abierto y bien escrito, va igual.
5. En **Fotos (opcional)** tocá **Sacar foto** o **De la galería** para mostrar lo que necesitás ("Sacale una
   foto a lo que necesitás (la pieza rota, la etiqueta). Hasta 4."). Cada foto tiene **Quitar foto N**; si te equivocaste, **Deshacer**.
6. Si hace falta ya, tocá **Es urgente**. Podés escribir el **Motivo**.
7. Tocá **Enviar pedido** (abajo, fijo; si falta algo, el aviso aparece al lado del botón). Las fotos quedan en **Fotos y archivos** del pedido (las ve el pañol en el panel). Si
   alguna no sube: "El pedido se envió, pero una foto no se pudo subir."
**Resultado:** si lo pediste desde una OT, volvés a la OT con "Listo. Enviamos el pedido." abajo y lo pedido queda como lista en
**Pedido de materiales** (ADR 200). En **Mis pedidos** ves cada pedido con su estado: En preparación, En compras, Para retirar,
Entregada, Rechazada o Cancelada. Los que están **Para retirar** van con borde verde, "Listo para retirar en (lugar)" y el botón
**Ya lo retiré, firmar**. Sin señal el pedido se guarda en el celular ("Sin señal: guardamos el pedido y se manda solo cuando vuelva."),
aparece como **Sin enviar** y se manda solo con señal (ADR 180).
Si el pañol te dio una parte, abajo de cada renglón ves qué te dieron, qué tenés para retirar y qué falta (ejemplo:
"Te dieron 4 · Para retirar 2 · Falta 4"). Cuando te dieron todo, esa línea desaparece. Datos demo: SOL-000008 de
`tecnico@demo.gior` ("Te dieron 4 · Falta 6" en Cinta aisladora).

### Ver lo que tengo a cargo
1. En el **Inicio** tocá **Herramientas y EPP** (la burbuja roja dice cuántas cosas hay para revisar).
**Resultado:** las herramientas que tenés asignadas o prestadas, con su foto si tienen y la fecha para devolver. Si hay vencidas, arriba
un cartel rojo "Tenés que devolver N herramienta(s)" con cómo devolverlas, y cada una va con borde rojo y **Vencida**. Sin señal se ve lo
guardado con "Sin señal · datos de las hh:mm". Arriba, **Entregas por confirmar** (con **Por confirmar** y el botón **Confirmar y firmar**) si te dieron algo
(EPP, ropa, insumos o una herramienta, que dice **Prestada** o **Asignada**) que todavía no firmaste. Abajo, **Ropa y EPP recibidos**: lo último que te entregaron de cada cosa, con **Reponer el …**
y **Hay que reponer** o **Reponer pronto** cuando corresponde.

### Pedir más días para una herramienta
Si te la prestaron y no llegás a la fecha (ADR 195). Hace falta señal.
1. En **Herramientas y EPP**, tocá **Pedir más días** en la herramienta.
2. Elegí **1 día más**, **3 días más**, **7 días más** o **15 días más**: al lado dice hasta qué día. Si querés, escribí **Para qué la necesitás**.
3. Tocá **Pedir más días**.
**Resultado:** "Listo. Le avisamos al pañol. Cuando te contesten, te llega un aviso." En la herramienta queda "Pediste tenerla hasta el (día). Falta
que te contesten." y el botón pasa a **Cambiar el pedido**. Hasta que te contesten vale la fecha de antes. Si te dicen que sí, cambia
**Devolver antes del**; si no, te llega "No hay más días: (herramienta)" con el porqué. Sin elegir días: "Elegí hasta cuándo la necesitás.".
Sin señal: "Para pedir más días hace falta señal. Probá de nuevo cuando tengas.". Lo que dice **Asignada** no tiene fecha y no lleva este botón.
**Captura:** `tecnicos/app/pedir-mas-dias`

### Retirar un pedido que está listo
1. Te llega "Tu pedido está listo para retirar", con el lugar y qué es. También está en **Herramientas y EPP** › **Entregas por confirmar**, con "Listo para retirar en …".
2. Pasá a buscarlo. **Cuando lo tengas**, tocá **Confirmar y firmar**, firmá y tocá **Confirmar y firmar**.
**Resultado:** "Listo. Quedó firmado que lo recibiste." El pedido queda **Entregada**; el pañol no tiene que registrar nada.
Mientras no lo tenés no aparece **No lo recibí**.
**Captura:** `tecnicos/app/retirar-pedido`

### Confirmar algo que te entregaron
1. Te llega el aviso "Juan Pérez te entregó: 1 par Botines de seguridad" o "Te prestaron: Taladro percutor". Tocalo y tocá **Confirmar y firmar**.
   También está en **Inicio** › **Herramientas y EPP** › **Entregas por confirmar** › **Confirmar y firmar**.
2. Revisá lo que dice, firmá con el dedo en el recuadro y tocá **Confirmar y firmar**.
**Resultado:** aparece "Listo. Quedó firmado que lo recibiste." y al pañol le llega el aviso. Una herramienta
recién aparece en tu lista cuando la firmás. Todo lo que te dan se firma acá, en tu app.
Si no te llegó: tocá **No lo recibí**, escribí **Qué pasó** y tocá **Avisar que no llegó**
("Listo. Le avisamos al pañol que no lo recibiste.").
**Captura:** `tecnicos/app/entrega-confirmar`, `tecnicos/app/entrega-confirmada`

### Firmar una devolución
1. Cuando devolvés una herramienta, el pañol la registra y te llega "Devolviste: Taladro percutor". Tocalo y tocá
   **Firmar devolución**. También está en **Inicio** › **Herramientas y EPP** › **Devoluciones por firmar**.
2. Mirá **Cómo volvió** (ejemplo: "Volvió bien" o "Dañada. Se trabó el mecanismo") y quién la recibió.
3. Firmá con el dedo y tocá **Firmar devolución**.
**Resultado:** "Listo. Quedó firmada la devolución." y al pañol le llega el aviso.
Si no es así: tocá **No estoy de acuerdo**, escribí **Qué pasó** y tocá **Avisar al pañol** ("Listo. Le avisamos al pañol que
no estás de acuerdo."). Queda anotado en el historial de la herramienta.
**Captura:** `tecnicos/app/devolucion-firmar`

### Abrir un aviso
1. Tocá la **campanita** (arriba a la derecha). En **Para hacer** está lo que espera algo tuyo.
2. Tocá el botón de la tarjeta (ejemplo: **Ver trabajo**): abre la OT y el aviso queda leído.
3. Si solo querés avisar que lo viste, tocá la tarjeta y después **Confirmo que lo leí**.
**Resultado:** el número de la campanita baja en uno y la tarjeta se pone gris. Queda registrado con la hora del servidor y
no se puede borrar. Si es algo para firmar, sigue marcado hasta que lo firmes. Sin señal, el botón abre igual pero el aviso
queda sin leer.
**Captura:** `tecnicos/app/aviso`, `tecnicos/app/avisos`, `tecnicos/app/aviso-confirmado`

### Empezar una OT
1. En el **Inicio** tocá **Mis OT** y el día de la OT (o la tarjeta **Lo que sigue**), y después la OT.
2. Tocá **Iniciar**. La primera vez el celular pide permiso de ubicación: tocá **Permitir**.
**Resultado:** aviso "Empezaste la OT." y el estado pasa a **En curso**. Tu ubicación queda en el historial de la OT.
**Captura:** `tecnicos/app/iniciar`

### Pausar una OT
1. En la OT en curso, tocá **Pausar**.
2. Escribí **Por qué la pausás** (por ejemplo: falta un repuesto).
3. Tocá **Confirmar**.
**Resultado:** aviso "Pausaste la OT." y el estado pasa a **Pausada**. Para retomarla tocá **Seguir con la OT**.
**Captura:** `tecnicos/app/pausar`

### Completar la OT (formularios, materiales y firmas)
1. En la OT en curso, bajá y completá cada formulario en su tarjeta. Para fotos tocá **Sacar foto** o **Elegir de la galería**.
2. En **Materiales usados** anotá cuánto usaste de lo entregado; con **Agregar material** sumás lo que no estaba y tocás **Confirmar** para dejarlo como renglón.
3. Si te falta algo, tocá **Pedir materiales**.
4. Que firme alguien del local: nombre, **Conforme** o **No conforme**, un comentario si quiere (si no quedó conforme, es obligatorio) y la firma con el dedo. Si no hay nadie, tocá
   **No hay quien firme** y escribí por qué.
5. Firmá vos en **Firma del técnico**.
**Resultado:** todo queda guardado en el celular mientras trabajás; se manda al finalizar.
**Captura:** `tecnicos/app/completar-ot`, `tecnicos/app/firmas-ot`

### Finalizar una OT
1. En la OT en curso, con todo completo, tocá **Finalizar** (abajo de todo).
2. Si falta algo aparece **Para finalizar falta:**; tocá cada botón para ir a esa parte, completala y volvé a tocar **Finalizar**.
**Resultado:** aviso "Finalizaste la OT."; en Mis OT pasa a Finalizada y queda para que la valide el jefe de área.
En el panel, la OT muestra el **Cierre del técnico**. Sin señal: "Sin señal: lo guardamos y se manda solo cuando vuelva."
**Captura:** `tecnicos/app/finalizar`, `tecnicos/app/finalizar-falta`

### Trabajar sin señal
1. Sin señal, abrí la app como siempre: entra sola con la última empresa y en cada pantalla (Inicio, Mis OT, la OT, Avisos,
   Herramientas y EPP, Mis pedidos, Informe diario) ves lo guardado con una franja amarilla "Sin señal · datos de las hh:mm · 2 cambios
   por enviar". Si de algo no hay nada guardado, lo dice ("no hay datos guardados") en lugar de mostrarlo vacío (ADR 180).
2. Iniciá, pausá, completá formularios (con fotos y firma), finalizá, pedí materiales y reportá problemas igual que con señal.
**Resultado:** aviso "Sin señal: lo guardamos y se manda solo cuando vuelva."; la OT y el pedido muestran **Sin enviar** y la
franja cuenta los cambios por enviar. Cuando vuelve la señal se manda todo solo, en
el orden en que lo hiciste y con la hora en que lo hiciste.
3. Si algo no se pudo aplicar (por ejemplo, cancelaron la OT mientras no tenías señal), aparece en rojo
"No se pudo enviar: …" con el motivo. Leelo y tocá **Volver a mandar**. Si ya no hace falta, tocá **Descartar** y después **Sí, descartar**: se borra.
Si lo que falló fue el sistema y no lo que hiciste, no tenés que hacer nada: se vuelve a mandar solo.
**Captura:** `tecnicos/app/sin-senal`, `tecnicos/app/sin-enviar`, `tecnicos/app/no-se-envio`

### Actualizar la app
La app busca versiones nuevas sola al abrirla y al volver a ella, y las baja sin preguntar: se aplican la próxima vez
que la abrís. Para hacerlo a mano:
1. Arriba a la derecha tocá **⋮** y después **Buscar actualizaciones**.
2. Si hay una versión nueva, aparece "Descargando la actualización…" y después "La actualización está lista. Tocá Actualizar ahora."
3. Tocá **Actualizar ahora**.
**Resultado:** la app se reinicia con la versión nueva. Si no había, dice "Ya tenés la última versión."
**Captura:** `tecnicos/app/actualizaciones`

### Sacar la foto de la credencial
1. En el **Inicio** tocá **Mi credencial**.
2. Tocá **Sacar foto** (o **Cambiar foto**) y dale permiso a la cámara si lo pide.
3. Sacate la foto de frente con la cámara de adelante, ajustá el recorte cuadrado y confirmá.
**Resultado:** "Listo. Guardamos tu foto." y la foto aparece en la credencial.
**Captura:** `tecnicos/app/mi-perfil`, `tecnicos/app/mi-perfil-foto`

### Cambiar mis datos (ADR 139)
1. En el **Inicio** tocá **Mi credencial** y después **Editar mis datos**.
2. En **Mi legajo** cambiá lo que haga falta: **Datos personales** (Nombre, Apellido), **Contacto** (Teléfono (WhatsApp), **Email**: "Vacío: entrás solo con tu nombre de usuario."), **Trabajo** (Vehículo a cargo), **Ropa de trabajo** (talles) y **Acceso** (Nombre de usuario).
3. Tocá **Guardar legajo**.
**Resultado:** "Listo. Se guardó el legajo." Si cambiaste el mail, desde ahora entrás con el nuevo (o con tu usuario).
Mensajes: "Revisá los campos marcados." (con el error debajo de cada campo: "Escribí el nombre.", "Escribí solo números.", "Escribí un email válido.", "De 3 a 30 letras o números, sin espacios."), "Ya hay otra cuenta con ese mail." y, sin señal, el aviso de sin conexión (hace falta señal para guardar). El rol, los locales y las especialidades los cambia quien te gestiona.
**Captura:** `tecnicos/app/mi-legajo`

### Mostrar la credencial
1. En el **Inicio** tocá **Mi credencial**. Funciona también sin señal.
2. Mostrá la pantalla. Quien quiera comprobarla escanea el QR con la cámara de su celular.
**Resultado:** en su celular se abre **Verificación de credencial** con tu nombre, empresa, rol y si estás vigente.
**Captura:** `tecnicos/app/credencial`, `tecnicos/app/verificar-credencial`

### Responder una auditoría de herramientas
1. En el **Inicio** tocá **Auditorías** (la burbuja roja dice cuántas tenés para responder).
2. Tocá la auditoría (las que dicen **Sin responder** van primero; **Vencida** si ya pasó la fecha).
3. En cada herramienta: tocá **Sacar foto** (solo con la cámara), elegí **Cómo está** (Bien, Dañada, Incompleta) y
   **Dónde está** (La tengo, Perdida, Prestada). Si la prestaste, elegí **a quién**. Tocá **Guardar herramienta**.
4. Si tenés otra que no está en la lista, escribí **Qué herramienta es**, elegí **Asignación** o **Préstamo** y tocá
   **Agregar herramienta**. Las que agregaste se pueden **Quitar**.
5. Tocá **Enviar auditoría**.
**Resultado:** volvés a la lista y la auditoría pasa a **Para revisar**. El pañol la revisa.
**Captura:** `tecnicos/app/auditorias`, `tecnicos/app/auditoria-herramienta`, `tecnicos/app/auditoria-enviar`

### Confirmar un préstamo
1. En **Auditorías**, arriba, **Préstamos por confirmar** muestra lo que otro técnico dice que te prestó.
2. Tocá **Sí, la tengo** o **No la tengo**.
**Captura:** `tecnicos/app/prestamos`

## Estados y reglas
- **Botones de Android y teclado** (ADR 188): nada queda debajo de los botones de navegación del celular. Al tocar un
  campo, la pantalla sube sola para que se vea arriba del teclado; la barra de abajo de la OT queda encima del teclado.
- Solo ves las OT asignadas a vos. La base de datos controla qué podés ver y hacer, igual que en el panel.
- Asignada → En curso → (Pausada ↔ En curso) → Para validar (el jefe de área la valida). Si el jefe de área la devuelve, aparece Devuelta y la seguís.
- Para finalizar, los formularios de la OT tienen que estar enviados.
- **Iniciar, pausar, seguir y finalizar toman tu ubicación** (sello de ubicación, ADR 060). Sin GPS no se puede: el
  panel muestra a qué distancia del local estabas.
- Con la app abierta y en el horario de trabajo que configuró la empresa, la app manda tu posición cada 2 minutos
  (si te moviste; si estás quieto, una cada 30 minutos). Fuera de horario no manda nada.
- **Avisos en el celular** (ADR 061): te llegan los avisos que elegiste en **Mis avisos** del panel (OT asignada,
  urgente, devuelta, cancelada, entregas). Llegan aunque la app esté cerrada. Al tocar **Salir**, ese celular deja de
  recibirlos; si otra persona entra en tu celular, los avisos pasan a ser de ella.
- **Confirmar la lectura** (ADR 066): un aviso cuenta como leído cuando tocás su botón (por ejemplo **Ver trabajo**) o **Confirmo que lo leí**. Queda
  registrado cuándo lo leíste (hora del servidor, no la del celular); no se puede desmarcar ni borrar, y la empresa
  lo puede ver en la auditoría.
- **Credencial** (ADR 067): si te dan de baja en la empresa, la verificación del QR pasa a decir que no está
  vigente al instante, aunque tengas la credencial guardada en el celular. Las fotos anteriores quedan guardadas.
- **Sin señal** (ADR 062) trabajás igual: lo hecho queda en el celular y se manda solo. Al tocar **Salir** se
  borra lo guardado (lo que falta mandar queda y sale cuando vuelvas a entrar).
- **Llegadas y salidas automáticas** (ADR 145): no hay que marcar nada. Cuando el celular está a 100 m o menos de
  un local durante 2 minutos, cuenta como llegada; cuando te alejás más de 200 m, como salida. Pasar por la puerta no
  cuenta. Al jefe de área y al gerente les llega un aviso ("(Tu nombre) llegó a (local)" y cuando te vas). Si
  el celular deja de mandar la ubicación 45 minutos (apagado, sin batería o la app cerrada con **Forzar detención**),
  la visita se cierra sola y también se avisa. Por eso conviene no forzar el cierre de la app.
  La salida la marca solo el celular con el que llegaste (ADR 148): si tu cuenta está abierta en otro celular, ese no
  dice que te fuiste. Igual, cada técnico tiene que usar su propia cuenta.
- **Ubicación en vivo** (ADR 095): en el horario de trabajo, la empresa puede pedirle tu ubicación al celular en ese
  momento. La app contesta sola, sin mostrar ningún aviso. Fuera de horario no se puede pedir.
- Los formularios se completan solo con la OT **En curso**. Las fotos, firmas y archivos quedan guardados en la OT.

## Errores y mensajes
| Mensaje (texto exacto) | Por qué aparece | Qué hacer |
|---|---|---|
| No se pudo abrir el archivo. Probá de nuevo con conexión. | Tocaste una foto o **Ver video** sin señal o con el enlace vencido | Buscá señal y tocá de nuevo |
| Hace falta tu ubicación para este paso. Prendé el GPS y probá de nuevo. | Sin GPS o sin permiso de ubicación | Prendé el GPS y probá de nuevo |
| Las auditorías necesitan señal. Buscá señal y probá de nuevo. | Abriste Auditorías sin conexión | Buscá señal y tocá Probar de nuevo |
| Sacale una foto a la herramienta. | Falta la foto (salvo si está perdida) | Tocá **Sacar foto** |
| Elegí cómo está la herramienta. / Elegí si la tenés, la perdiste o la prestaste. / Elegí a qué técnico se la prestaste. | Falta elegir | Elegí la opción |
| Te faltan herramientas por completar. | Al enviar, hay herramientas sin guardar | Completalas y tocá **Guardar herramienta** |
| Firmá con el dedo dentro del recuadro. | Tocaste **Confirmar y firmar** o **Firmar devolución** sin firmar (o con una firma muy corta). Sale en rojo justo abajo del recuadro | Firmá |
| Contá qué pasó. | Tocaste **Avisar que no llegó** o **Avisar al pañol** sin escribir. El casillero **Qué pasó** queda en rojo, con el mensaje abajo | Escribí qué pasó |
| Algo salió mal. Ya avisamos para que lo arreglen. | Una pantalla falló (el error se manda solo para arreglarlo) | Tocá **Probar de nuevo** |
| Buscando actualizaciones… / Descargando la actualización… | Tocaste Buscar actualizaciones | Esperá |
| Ya tenés la última versión. | No hay versión nueva | Nada |
| La actualización está lista. Tocá Actualizar ahora. | Bajó una versión nueva | Tocá **Actualizar ahora** |
| Esta versión no se actualiza sola. Instalá la última APK. | La app instalada no recibe actualizaciones | Pedile a administración la última APK |
| Sin señal: ves lo último que bajó (hh:mm). | No hay conexión | Nada: trabajá igual |
| Sin señal: lo guardamos y se manda solo cuando vuelva. | Hiciste algo sin conexión | Nada: se manda solo |
| Cambios sin enviar (se mandan solos con señal): N | Quedan cosas por mandar | Buscá señal o esperá |
| No se pudo enviar: … | El sistema no aceptó lo guardado (dice por qué) | Leelo y tocá **Volver a mandar**. Si vuelve a salir, avisale al jefe de área antes de tocar **Descartar** |
| El sistema no respondió. Probá de nuevo en un rato. | Falló el sistema, no tu señal | Esperá un rato y probá de nuevo; lo guardado en el celular se manda solo |
| La hora del celular no es válida. Revisá la fecha y la hora del teléfono. | El celular tiene mal la fecha | Corregí la fecha del teléfono |
| Usuario o contraseña incorrectos. Revisalos y probá de nuevo. | Datos mal escritos o vacíos | Revisalos (usá el ojo) |
| No pudimos conectarnos. Revisá la señal y probá de nuevo. | Sin internet | Buscá señal y tocá Probar de nuevo o tirá hacia abajo |
| Tu usuario no tiene acceso a ninguna empresa activa. | No tenés empresa asignada | Avisale a administración |
| La app no está configurada. Avisale a administración. | La app se compiló sin los datos de conexión | Avisale a administración |
| Contá por qué la pausás (por ejemplo: falta un repuesto). Mínimo 3 letras. | Motivo vacío o muy corto | Escribí el motivo |
| No tenés OT abiertas asignadas. | No hay OT para vos | Nada: cuando te asignen una, aparece |
| Completá y enviá los formularios de la OT antes de finalizarla. | Hay formularios sin enviar | Completalos y volvé a tocar Finalizar |
| Corregí lo marcado antes de enviar. | Faltan datos obligatorios o hay datos mal | Mirá los mensajes en rojo debajo de cada pregunta |
| Para esto la app necesita la cámara. Activala en los ajustes del celular. | Sin permiso de cámara o fotos | Dale permiso en los ajustes |
| La app necesita la ubicación. Activala en los ajustes del celular. | Sin permiso de ubicación | Dale permiso en los ajustes |
| El GPS está apagado. Prendelo y probá de nuevo. | Ubicación del celular apagada al iniciar, pausar o finalizar | Prendé la ubicación y volvé a tocar el botón |
| No pudimos ubicarte. Salí a un lugar abierto y probá de nuevo. | El GPS no encontró la posición en 15 segundos | Acercate a una ventana o salí y probá de nuevo |
| Ese código no es de un equipo de Gior. | El QR no es una etiqueta de equipo | Escaneá la etiqueta del equipo |
| Firmá con el dedo dentro del recuadro. | Tocaste Usar esta firma sin firmar | Firmá y volvé a tocar |
| Ese tipo de archivo no se puede adjuntar en esta pregunta. | El archivo no es de los tipos que pide | Elegí otro archivo |
| El archivo pesa más de 4 MB. | Archivo grande | Elegí uno más chico |
| Hay una foto, firma o archivo que no es de esta OT. Volvé a cargarlo. | Un adjunto no corresponde a la OT | Quitalo y volvé a sacar la foto o firmar |
