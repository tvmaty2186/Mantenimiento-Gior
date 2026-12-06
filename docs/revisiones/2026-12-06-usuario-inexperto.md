# Revisión como usuaria inexperta – 6/12/2026

Hice de **administrativa nueva**, con poca experiencia en sistemas, que entra por primera vez al panel demo
(`admin@demo.gior`; tarea 10 con `encargado@demo.gior`). Usé solo lo que se ve en pantalla: no leí código,
manual ni documentos. Navegador Chromium (Playwright), ventana de 1366×800 y de 390×844 (celular) para el encargado.
Capturas y scripts: `/tmp/claude-0/s/504940315191/scratchpad/novato/`.

Nota de método: a mitad de la revisión el panel demo se reinició (memoria nueva). Las tareas 1 a 7 se hicieron
antes del reinicio y la 8 a 12 después; no hizo falta rehacer nada porque ninguna tarea dependía de otra.

## Resumen

| # | Tarea | Resultado | Clics aprox. | Principal dificultad |
|---|-------|-----------|-------------:|----------------------|
| 1 | OT por cámara que no enfría en Palermo + técnico de refrigeración | Con dificultad | 12 | El formulario "Nueva OT" no tiene técnico; hay que crearla y después bajar hasta "Técnicos asignados". Arriba solo se ve "Cancelar OT" en rojo. |
| 2 | Vacaciones de Tomás la semana que viene | Con dificultad | 12 | Ya estaban cargadas (dato demo), pero no me di cuenta hasta el error "Ese horario se pisa con otro turno", que no dice con cuál. Fechas en formato mm/dd/aaaa y con hora para unas vacaciones. |
| 3 | Especialidad "Vidriería" y asignársela a Tamara | Sí | 10 | La pantalla se llama "Áreas y especialidades" y el botón dice "Nueva área"; desde ahí no se asigna a técnicos, hay que ir a la ficha de Tamara. |
| 4 | Documentos vencidos o por vencer | Sí | 1 | Nada: los avisos rojo/amarillo aparecen apenas entrás. |
| 5 | OT de este mes por local (reportes) | Con dificultad | 5 | El reporte arranca con "11/07/2026 – 12/06/2026" (formato yanqui, parece julio a junio). Escribí la fecha a la argentina, quedó inválida y el reporte se mostró igual, sin aviso. No hay botón "Este mes". |
| 6 | Prestar el taladro a un técnico | Con dificultad | 9 | El taladro ya estaba prestado a Tomás: tuve que registrar la devolución primero. El botón se llama "Entregar y firmar", no "Prestar". |
| 7 | Pedir 2 pares de guantes de nitrilo para Tomás | Con dificultad | 9 | El formulario no muestra la unidad: puse 2 y quedó "2 caja" (yo quería pares). "Para quién" viene con mi nombre. |
| 8 | Alta de la nueva encargada de Belgrano | Con dificultad | 13 | Busqué en Personal y en la ficha del local Belgrano: nada. Estaba en Configuración → Usuarios, con el botón "Invitar". |
| 9 | Preventivo mensual para un equipo de Belgrano, creando el equipo sin perder lo cargado | Sí | 11 | "+ Nuevo equipo" dentro de la lista funciona y vuelve con todo cargado, pero te lleva a otra pantalla sin avisar que lo cargado se guarda (me asusté). La especialidad no se completa sola con el área del equipo. |
| 10 | (Encargado) Avisar que pierde agua la bacha | Sí | 6 | "Ticket" no es una palabra que use un encargado. Había un ticket abierto igual (TK-000001) y no me avisó del duplicado. "Atención" y "Urgencia" parecen la misma pregunta. |
| 11 | ¿Dónde están ahora los técnicos? | Sí | 1 | Ninguna importante: el mapa y "Última posición" se entienden. Las letras L / O / TP / D del mapa son crípticas. |
| 12 | Revisar las auditorías de herramientas | Con dificultad | 6 | Etiquetas que se contradicen ("Perdida" + "Bien", "La tengo" + "Dañada"); las tarjetas cambian de orden después de aceptar; para entrar hay que tocar la fecha. |

Total: 12 tareas, 12 terminadas (5 sin problemas, 7 con dificultad). Ninguna me dejó trabada del todo.

## Detalle por tarea

### 1. Orden de trabajo por la cámara de Palermo – Con dificultad (≈12 clics)

- **Dónde busqué primero:** el ícono "Órdenes de trabajo" de Inicio. Lo encontré enseguida.
- **Lo que hice:** "Nueva OT" → Local "Palermo Soho" → Título → Descripción → Prioridad "Alta" → Área "Refrigeración" →
  "Crear OT". Recién en la ficha de la OT bajé hasta "Técnicos asignados", elegí a Tomás y toqué "Guardar asignación".
- **Lo que me confundió:**
  - En "Nueva orden de trabajo" **no hay campo de técnico**. Pensé que me estaba salteando algo. Después de crearla,
    lo primero que se ve en "Acciones" es un solo botón rojo **"Cancelar OT"**; para asignar hay que bajar unas dos pantallas.
  - El campo se llama **"Área"**, pero dentro de la lista la opción para agregar dice **"Nueva especialidad"**.
  - En la lista de técnicos aparece **"Ana Administradora"** (yo) como si fuera técnica, todo bajo un grupo "Otros".
    Tomás dice "No está de turno · 2 OT abiertas", pero no dice que **sí** tiene Refrigeración; solo se aclara cuando
    alguien *no* la tiene. Esperaba un "Recomendado" o "Sabe Refrigeración".
  - "El principal es el responsable": no vi cómo elegir el principal.
  - Las fechas "Programada para" y "Vence" están en **mm/dd/yyyy** con AM/PM.
  - En la lista hay una columna "Atención" que dice "Programada" en todas: no supe qué significaba.
- **Qué esperaba:** un campo "Técnico" en el mismo formulario de alta (opcional), con los que saben refrigeración arriba.

### 2. Vacaciones de Tomás – Con dificultad (≈12 clics)

- **Dónde busqué primero:** Personal → Técnicos → Tomás Técnico. En su ficha ya decía "Próximos turnos: Vacaciones
  lun 07-12 – vie 11-12". No entendí si ya estaba hecho o si lo había cargado otra persona.
- Igual fui a "Ver turnos" → "Cargar turno" → Persona Tomás → Tipo "Vacaciones" → Hasta el viernes → "Cargar turno".
  Salió: **"Ese horario se pisa con otro turno de la misma persona."** No dice con cuál turno ni las fechas, y no ofrece
  ir a verlo. Por lo menos no se borró lo que había escrito.
- Para probar que el formulario anda, cargué vacaciones en otra semana (14 al 18) y funcionó. Después las borré
  tocando el turno en la grilla → "Borrar turno" → "Confirmar" (se borraron los 5 días juntos, bien).
- **Lo que me confundió:**
  - Los campos "Desde/Hasta" muestran **12/07/2026, 08:00 AM**. En Argentina eso es 12 de julio. Y para vacaciones
    me pide horario (08:00 a 16:00); después la grilla muestra "Vacaciones 08:00–24:00" el lunes y "00:00–16:00" el viernes.
  - El subtítulo "Hacé clic en un turno para cambiarlo" aparece también en la página "Cargar turno", donde no hay turnos.
  - En la lista de personas aparecen también "Elena Encargada" y "Carlos Coordinador".
  - En la grilla, Tamara figura el mismo día con "Franco" y "Guardia pasiva": no entendí si trabaja o no.
- **Qué esperaba:** para vacaciones, solo fechas (sin hora) en formato dd/mm/aaaa, y que el error diga
  "Tomás ya tiene Vacaciones del 07/12 al 11/12".

### 3. Especialidad "Vidriería" para Tamara – Sí (≈10 clics)

- **Dónde busqué primero:** Personal → Técnicos → botón "Especialidades" (arriba a la derecha). Me llevó a
  **"Áreas y especialidades"**, el menú de arriba saltó a **Configuración**, y el recuadro dice "Nueva área". Escribí
  "Vidriería" → "Crear" → "El área se creó." (¿área o especialidad?).
- Toqué "Editar" en Vidriería esperando poder sumar técnicos: solo nombre, color y "Activo". Volví a Personal → Técnicos →
  Tamara Técnica → Especialidades → marqué Vidriería → "Guardar técnico" → "Las especialidades y los locales se guardaron."
- **Qué esperaba:** una sola palabra (especialidad) y poder asignar técnicos desde la especialidad también.

### 4. Documentos vencidos o por vencer – Sí (1 clic)

- Inicio → "Documentos". Arriba aparecen "Hay 1 documento vencido." (rojo) y "Hay 1 documento por vencer." (amarillo),
  y la tabla con la columna "Estado". Certificado de fumigación de Belgrano vencido el 3/12/2026; Habilitación municipal
  de Palermo Soho vence el 18/12/2026. Muy claro.
- Detalle menor: los avisos no se pueden tocar para filtrar solo esos documentos. Acá las fechas están en dd/mm/aaaa,
  pero en los formularios no (ver tarea 5).

### 5. OT de este mes por local – Con dificultad (≈5 clics)

- **Dónde busqué primero:** "Reportes" en el menú de arriba. Bien a la vista.
- **Lo que me confundió:**
  - Arriba dice **Desde 11/07/2026 Hasta 12/06/2026**. Lo leí como "11 de julio al 12 de junio". Son los últimos 30 días,
    no "este mes".
  - Escribí 01122026 en "Desde" (1 de diciembre, a la argentina) y toqué "Ver reporte": la fecha quedó inválida y el reporte
    **se mostró igual, sin ningún aviso**. Creí que había funcionado.
  - Con el calendario elegí el 1 de diciembre y ahí sí: Palermo Soho 1 OT creada, Belgrano 0, Recoleta 0 (Caballito ya ni
    aparece). La tabla cuenta OT **creadas**; mi jefe preguntó cuántas "se hicieron": hay una columna "Terminadas", pero no
    queda claro si cuenta las terminadas en el mes o las creadas en el mes que se terminaron.
  - "Respuesta (horas) 376,2" sin explicación de si es bueno o malo.
- **Qué esperaba:** botones rápidos "Este mes / Mes pasado", fechas dd/mm/aaaa y un error si la fecha no es válida.

### 6. Prestar el taladro – Con dificultad (≈9 clics)

- **Dónde busqué primero:** Inicio → "Herramientas". La tabla muestra "TAL-01 Taladro percutor – Prestada – Tomás Técnico".
  El texto de arriba dice "Desde su ficha se presta o se asigna", así que entré a la ficha.
- Como ya estaba prestado, hice la devolución: "Cómo volvió: Volvió bien" → marqué "Firmo escribiendo mi nombre" →
  "Registrar devolución". Después apareció la sección **"Entregar"**: elegí Tamara Técnica, "Préstamo", motivo → "Firmo
  escribiendo mi nombre" → "Entregar y firmar" → "Listo. La herramienta quedó a cargo del técnico."
- **Lo que me confundió:**
  - No hay un botón "Prestar": la sección se llama "Entregar" y solo aparece cuando la herramienta está disponible.
    Con la herramienta prestada no hay ninguna pista de que primero hay que devolverla.
  - Firma: el panel lo uso yo; ¿firma el técnico en mi computadora o firmo yo? El nombre de quien devuelve venía
    completado con "Tomás Técnico".
  - Se ve un **"SHA-256: d744b9…"** larguísimo en el historial. No sé qué es.
  - Herramientas está en el menú **Personal**, no en Activos (donde están Equipos y Stock).

### 7. Pedir 2 pares de guantes de nitrilo para Tomás – Con dificultad (≈9 clics)

- **Dónde busqué primero:** Inicio → "Solicitudes" (el texto "Pedí ropa, EPP, herramientas…" me confirmó que era ahí).
  "Nueva solicitud" → Tipo "EPP" → Para quién "Tomás Técnico" → Artículo "GUA-NIT · Guantes de nitrilo" → Cantidad 2 →
  "Enviar solicitud" → "Listo. Enviamos la solicitud."
- **Lo que me confundió:**
  - En la solicitud creada dice **"2 caja – Guantes de nitrilo – En pañol: 10 caja"**. En el formulario no se ve la unidad,
    así que pedí 2 cajas en vez de 2 pares sin darme cuenta. Tampoco se ve el stock mientras completo.
  - "Para quién" viene con **mi** nombre: si no miro, el pedido sale para mí.
  - "Qué tipo de pedido" empieza en "—": tuve que pensar si guantes es "EPP", "Ropa de trabajo" o "Insumo".
  - Hay un pedido igual de Tomás (SOL-000004, 2 caja guantes, "Para retirar") y no me avisó.
  - La pantalla después de enviar muestra "Aprobar / Rechazar / Cancelar solicitud": ¿la apruebo yo misma?
- **Qué esperaba:** la unidad al lado de la cantidad ("caja de 100", "par") y el stock a la vista.

### 8. Alta de la nueva encargada de Belgrano – Con dificultad (≈13 clics)

- **Dónde busqué primero:** menú **Personal** (Técnicos, Turnos y guardias, Herramientas, Auditorías, Entregas,
  Solicitudes, Seguimiento GPS): ninguna opción para personas que no sean técnicos. Después Activos → Locales → Belgrano:
  la ficha tiene datos, foto, ubicación y equipos, pero **no dice quién es la encargada** ni deja agregarla.
- Lo encontré en **Configuración → Usuarios** → "Invitar". Email `lucia.fernandez@ejemplo.com`, Nombre "Lucía Fernández",
  Rol "Encargado de local", Locales a cargo "Belgrano" → "Invitar" → "Listo. Le mandamos el mail de invitación."
  En la lista quedó "Todavía no entró".
- **Lo que me confundió:** "Invitar" no me sonó a "dar de alta". Los roles "Pañol / Suministro", "Compras", "Solo lectura"
  no tienen explicación. "Locales a cargo" está activo aunque el rol no sea encargado. El rol dice "Encargado" para una mujer.
- **Qué esperaba:** "Usuarios" o "Personas" dentro de Personal, y en la ficha del local "Encargado/a: … + Agregar".

### 9. Preventivo mensual en Belgrano creando el equipo – Sí (≈11 clics)

- **Dónde busqué primero:** Operación → Preventivos → "Nuevo plan". Cargué título y descripción, Local Belgrano y abrí
  "Equipo": había Cámara de congelados, Tablero y Termotanque, y abajo **"+ Nuevo equipo"**. Lo toqué.
- Me llevó a **otra pantalla** ("Nuevo equipo", con el menú de arriba en Activos) y **no decía** que lo que había cargado
  en el plan se iba a conservar. Pensé que lo había perdido. Completé Nombre "Campana de cocina", Área "Cocción" →
  "Guardar y volver": volví al plan con título, descripción, prioridad, local y el equipo nuevo ya elegido. La frecuencia
  ya venía en "Cada mes" ("Primeras fechas: 6/12/2026, 6/1/2027, 6/2/2027", muy útil). "Crear plan" → "Plan creado."
- **Lo que me confundió:**
  - Sin cartel del tipo "Guardamos tu plan, al terminar volvés".
  - "Especialidad" del plan quedó vacía aunque el equipo nuevo es de "Cocción". En el equipo se llama "Área" y en el plan
    "Especialidad".
  - "Crear la OT antes (días)" y "Margen para hacerla (días)" se entienden por el texto de ayuda, pero son conceptos nuevos.
  - Arriba de la lista hay "Plan en varios locales" y "Generar OT ahora": no supe si tenía que tocarlos.
- Nota técnica: mi primer intento se hizo en dos ventanas de navegador distintas y ahí el título y la descripción
  **no** se conservaron (probablemente el borrador vive en la pestaña). Si una persona abre "Nuevo equipo" en otra pestaña
  o se le cierra el navegador, pierde lo cargado.

### 10. (Encargada) Pierde agua la bacha – Sí (≈6 clics, en celular)

- Entré con `encargado@demo.gior` en un celular (390 px). Inicio muestra Tickets, Órdenes de trabajo, Locales, Equipos,
  Documentos. Dudé entre "Tickets" y "Órdenes de trabajo"; probé "Tickets" porque el texto dice "Pedidos de los locales".
- "Nuevo ticket" → Local ya en "Palermo Soho" → Qué pasa "Pierde agua la bacha de la cocina" (el ejemplo del campo era
  justo ese) → Descripción → Especialidad "Agua y sanitarios" → Urgencia "Alta" → "Enviar ticket" →
  "El ticket se envió. Vas a ver acá cada cambio." con "Paso 1 de 5: Abierto". Muy bien.
- **Lo que me confundió:**
  - Ya había un **TK-000001 "Pierde agua la bacha de la cocina"** abierto y no me avisó; quedó duplicado.
  - "Atención (Programada/Inmediata)" y "Urgencia (Baja…Urgente)" parecen la misma pregunta.
  - El subtítulo de la lista ("Revisalos, creá la OT o respondé por mensaje") le habla a la administración, no al encargado.
  - En el celular la tabla solo deja ver "Número" y parte de "Qué pasa": el estado no se ve sin deslizar.
  - Para adjuntar una foto hay que esperar a que el ticket esté creado.

### 11. ¿Dónde están los técnicos? – Sí (1 clic)

- Inicio → "Seguimiento GPS": mapa con los nombres y a la derecha "Última posición": Tamara "En línea 16:00 – Lugar:
  Recoleta Shopping… (0 m)", Tomás "En línea 16:00 – Lugar: Belgrano (0 m)". Muy claro.
- Detalles: los cuadraditos con letras L, O, TP, D del mapa no se entienden hasta bajar a la leyenda; "(0 m)" no sé qué significa.
  Tamara está de franco y aparece "En línea", pero el texto dice que solo se sigue en horario de trabajo. La caja
  "Simular (solo demo)" en la misma pantalla distrae.

### 12. Auditorías de herramientas – Con dificultad (≈6 clics)

- **Dónde busqué primero:** menú Personal → "Auditorías". Lista con 2 auditorías; "Control de diciembre" está "Para revisar".
- Para abrirla hay que tocar la **fecha** (cortada: "6/12/26, 10:01 a…"), no el mensaje. Adentro: "Respuestas de los técnicos"
  y "Diferencias". Toqué "Tamara Técnica" y aparecieron las 4 herramientas con foto anterior / nueva y botones
  "Aceptar" / "Observar". Observé el multímetro con una nota y acepté la linterna: "Se guardó la revisión."
- **Lo que me confundió:**
  - Etiquetas juntas que se contradicen: Multímetro **"Perdida" + "Bien"**; Pinza **"La tengo" + "Dañada"**.
    ¿"Aceptar" una herramienta perdida significa que acepto que se perdió?
  - Al aceptar u observar, **las tarjetas cambian de orden** (la linterna saltó arriba) y el mensaje "Se guardó la revisión"
    quedó debajo de otra herramienta. Me perdí.
  - Para Tomás dice "Sin responder" en un lado y "Sin enviar" en otro.
  - "Sin confirmar · Prestada a: Tomás Técnico" en "Diferencias": no entendí quién tiene que confirmar qué.
  - No hay un botón para "cerrar" o dar por revisada la auditoría completa; no sé cuándo termino.

## Observaciones generales

- Al lado del selector de empresa hay un **rectángulo blanco vacío** en la barra de arriba (en todas las pantallas).
- El selector de empresa ("Gastronomía Demo S.A." / "Cadena de Cafeterías Ejemplo") está siempre a la vista. Me dio miedo
  cambiarlo sin querer, y al abrir cualquier lista sus opciones aparecen mezcladas con las demás.
- Agrupación del menú poco intuitiva para mí: Herramientas, Entregas y Solicitudes en **Personal**; Especialidades y
  Usuarios en **Configuración**; Stock en Activos.
- Las tablas muestran fechas como 3/12/2026 (bien), pero **todos los campos de fecha** del formulario están en mm/dd/aaaa con AM/PM.
- Los mensajes de éxito ("La OT se creó.", "Listo. Enviamos la solicitud.") son claros y en un tono amable.

## Lo que más me costó (top 5)

1. **Fechas en formato estadounidense** en todos los campos (12/07/2026 = 7 de diciembre, 04:00 PM). En Reportes, una fecha
   mal escrita se ignora sin aviso y el reporte muestra otro período. Riesgo real de cargar vacaciones o vencimientos en el mes equivocado.
2. **Asignar el técnico de una OT**: no está en "Nueva OT"; después de crearla solo se ve "Cancelar OT" (rojo) y la asignación
   queda dos pantallas más abajo. La lista no destaca a quién sabe la especialidad y me incluye a mí como técnica.
3. **Dar de alta a una persona** (encargada): no está en Personal ni en la ficha del local; está en Configuración → Usuarios y
   el verbo es "Invitar".
4. **Unidades y valores por defecto en Solicitudes**: pedí "2 pares" y salió "2 caja" porque la unidad no se ve al cargar;
   "Para quién" viene con mi nombre.
5. **Palabras que cambian para lo mismo**: Área / Especialidad, Prestar / Entregar, Atención / Urgencia / Prioridad,
   Sin responder / Sin enviar; y etiquetas contradictorias en auditorías ("Perdida" + "Bien"). Los errores tampoco dicen
   el porqué concreto ("Ese horario se pisa con otro turno" sin decir cuál).

## Lo que me resultó fácil

- La pantalla de **Inicio con íconos grandes**: casi siempre encontré el punto de partida en un clic.
- **Documentos**: los avisos de vencido / por vencer están arriba y en colores.
- **Seguimiento GPS**: mapa + "Última posición" con el nombre del local, sin tener que interpretar nada.
- **Nuevo ticket del encargado** en el celular: formulario corto, ejemplo útil en el campo, local ya elegido y la frase
  "Si no sabés cuál es, dejalo vacío".
- **"+ Nuevo equipo" dentro del plan preventivo**: vuelve al plan con todo cargado y el equipo ya elegido; la vista previa
  "Primeras fechas: …" ayuda mucho.
- Los formularios **no borran lo escrito** cuando hay un error, y los mensajes de éxito son claros.
- Las confirmaciones antes de borrar ("Borrar turno" → "Confirmar") me dieron tranquilidad.
