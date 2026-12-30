# Seguimiento GPS

**Para qué sirve:** ver dónde está cada técnico ahora, por dónde anduvo hoy y qué locales piden asistencia o tienen tareas programadas.
**Quién la ve:** permiso `tecnicos.consultar_ubicacion` · **Cómo se llega:** Inicio › **Seguimiento GPS**, o
Personal › Seguimiento GPS (`/admin/seguimiento`)

Para ver a las **cuadrillas** y mover técnicos, usá **Cuadrillas en vivo** (`cuadrillas-en-vivo.md`).

## Qué hay en la pantalla
| Elemento (texto exacto) | Tipo | Qué hace | Cuándo no aparece |
|---|---|---|---|
| Seguimiento GPS | Título | — | — |
| "Dónde está cada técnico y qué locales piden asistencia o tienen tareas. Filtrá por marca, zona o especialidad." | Ayuda | — | — |
| Qué locales | Lista | "Todos los locales", "Solo los que piden asistencia", "Solo con tareas programadas" o "Con asistencia o tareas" | — |
| Marca | Lista | "Todas las marcas" o una marca | Ningún local tiene marca |
| Localidad | Lista | "Todas las localidades" o una localidad | Ningún local tiene localidad |
| Especialidad | Lista | Cuenta solo los pedidos y tareas de esa especialidad y muestra solo los locales que tienen alguno | — |
| Técnico | Lista | "Todos los técnicos" o uno: muestra su recorrido de hoy | — |
| Filtrar el mapa | Botón | Los filtros se aplican solos al elegir cada opción (ADR 183); el botón queda para usar con teclado | — |
| Quitar filtros | Botón | Vuelve a mostrar todo | Sin filtros elegidos |
| Control de visitas | Botón | Abre "Control de visitas" (ver `control-visitas.md`) | — |
| Configurar | Botón | Abre "Configurar seguimiento" (ver `seguimiento-configuracion.md`) | Sin permiso `configuracion.administrar` |
| Mapa / Recorrido de hoy: (técnico) | Título del mapa | Dice si se ven todos o el recorrido de uno. Mientras baja el mapa dice "Cargando mapa…" | — |
| Mostrar en el mapa | Botón que se abre, **arriba del mapa** | Cerrado de entrada (en el celular ocupaba más que el mapa). Abierto muestra cada tipo con su color y su letra: L Locales, O Oficinas, T Talleres, D Depósitos, P Pañoles, S Otros sitios, y Técnicos (círculo). Cada casilla prende o apaga ese tipo. Un lugar con dos tipos lleva las dos letras (ej.: TP = taller y pañol) | Sin lugares ni técnicos |
| Ver nombres | Casilla | Muestra los nombres de los lugares sobre el mapa | Igual que la leyenda |
| ! Pide asistencia / 1 Tareas programadas | Referencias, debajo de la leyenda | Explican las marquitas de los locales: círculo rojo "!n" arriba = pedidos de asistencia abiertos; cuadrado azul "n" abajo = tareas programadas sin terminar | Ningún local tiene pedidos ni tareas |
| Lugares del mapa | Marcas con letras | Al pasar el mouse dicen el nombre, qué son y sus avisos (ej.: "Belgrano (Local) – Pide asistencia: 1 · Tareas programadas: 1"). Los técnicos se dibujan **encima** de los locales | — |
| + / − | Botones | Acercan o alejan el mapa | — |
| Última posición | Lista | Cada técnico con **En el local**, **En el lugar**, **En viaje**, **Detenido** o **Sin señal** (la misma regla que Cuadrillas en vivo), la última señal y el lugar donde está o el más cercano ("Cerca de: … (120 m)") | — |
| Ver recorrido / Ver todos | Enlace | Muestra en el mapa y en la tabla el recorrido de hoy de ese técnico, o vuelve a todos | — |
| Ubicación en vivo | Sección | "Le pide la ubicación al celular del técnico en este momento. Solo en el horario de seguimiento." | Sin permiso `tecnicos.consultar_ubicacion` |
| Técnico | Lista (en Ubicación en vivo) | El técnico al que se le pide la ubicación | — |
| Pedir ubicación | Botón | Le manda al celular un aviso que no se ve; la app contesta sola con su posición | — |
| Pedidos de hoy | Tabla (en Ubicación en vivo) | Técnico, Pedido (hora), Pedido por, Respuesta (hora, **Esperando**, **Sin celular** o **Sin respuesta**) y Dónde está ("Lugar: …" o "Cerca de: … (m)") con **Ver recorrido** | Sin pedidos hoy: "Hoy no se pidió ninguna ubicación." |
| Locales que piden atención | Tabla | Local (enlace a su ficha), Marca, Localidad, Pide asistencia y Tareas programadas; primero los que piden asistencia. "(Sin ubicación)" si el local no está en el mapa | Sin permiso para ver tickets ni OT |
| Recorrido de hoy: (técnico) | Tabla | Desde, Hasta, Lugar (o "En viaje") y Posiciones | Sin técnico elegido |
| Simular (solo demo) | Formulario | Hace de cuenta que el celular llegó a un lugar | Fuera del modo demo |

En el celular los filtros quedan guardados en **Filtros**, así el mapa se ve primero.

## Acciones
### Ver por dónde anduvo un técnico hoy
1. En **Última posición**, tocá **Ver recorrido** al lado del técnico.
**Resultado:** el mapa muestra su recorrido y abajo aparece la tabla "Recorrido de hoy".
2. Tocá **Ver todos** para volver.
**Captura:** `gestion/seguimiento/recorrido`

### Saber dónde está un técnico ahora
1. En **Ubicación en vivo**, elegí el **Técnico**.
2. Tocá **Pedir ubicación**.
**Resultado:** aparece "Le pedimos la ubicación. Aparece acá y en el mapa cuando el celular responda." y en la tabla
queda **Esperando**. La página se actualiza sola cada 10 segundos: cuando el celular contesta, se ve la hora en
**Respuesta**, el lugar en **Dónde está** y el técnico en el mapa.
**Captura:** `gestion/seguimiento/ubicacion-en-vivo`

### Ver solo los locales que piden asistencia
1. En **Qué locales**, elegí **Solo los que piden asistencia** (podés sumar Marca, Localidad o Especialidad).
2. El mapa se actualiza solo al elegir (con teclado, tocá **Filtrar el mapa**).
**Resultado:** el mapa muestra solo esos locales con su círculo rojo y los técnicos encima; abajo, la tabla
"Locales que piden atención". Tocá **Quitar filtros** para volver a todo.
**Captura:** `gestion/seguimiento/filtros`

## Mensajes posibles
| Mensaje (texto exacto) | Cuándo aparece | Qué hacer |
|---|---|---|
| Todavía no hay posiciones de hoy. | Ningún celular mandó su posición hoy | Esperar a que empiece el horario de trabajo |
| Ningún local pide asistencia ni tiene tareas programadas. | Con los filtros elegidos no hay pedidos ni tareas | Quitar filtros |
| Elegí el técnico. | Se tocó **Pedir ubicación** sin elegir técnico | Elegir el técnico |
| No tiene la app con avisos en ningún celular: puede que no responda. | El técnico no tiene la app instalada o no aceptó los avisos | Igual puede responder con el próximo envío del seguimiento; si no, avisarle que abra la app |
| Fuera del horario de seguimiento no se pide la ubicación. | Fuera del horario configurado en **Configurar** | Esperar al horario de trabajo |
| Esa persona no está activa en la empresa. | El técnico está dado de baja | — |
| El seguimiento está apagado. Prendelo en Configurar. | La empresa no sigue a los técnicos | Tocá **Configurar** |

## Estados y reglas
- En el mapa y la lista aparecen solo los técnicos: el gerente no, aunque tenga la app.
- **Ubicación en vivo** (ADR 095) solo funciona en el horario de seguimiento. Si se pide otra vez dentro de los 2
  minutos y no respondió, no se manda otro aviso.
- Con la app abierta contesta en segundos. Con la app cerrada puede tardar hasta el próximo envío del seguimiento
  (2 minutos). Si en 10 minutos no contesta, queda **Sin respuesta**.

## Datos demo
En **Ubicación en vivo**, elegí Tomás Técnico y tocá **Pedir ubicación**: responde al instante. Tomás Técnico tiene posiciones de hoy; tocá **Ver recorrido** en Tomás para ver la tabla. Con **Simular llegada** se ve el aviso de llegada.
Belgrano y Palermo Soho piden asistencia y tienen tareas; Caballito (sin ubicación) y Recoleta tienen tareas programadas.

## Mapa y recorrido (ADR 183)
- El mapa ocupa casi toda la altura de la pantalla en computadoras; la lista **Última posición** va al costado, angosta.
- Al tocar **Ver recorrido** de un técnico, el recorrido de hoy se dibuja con una línea gruesa con borde blanco,
  un punto chico en cada posición y un círculo donde empezó.
