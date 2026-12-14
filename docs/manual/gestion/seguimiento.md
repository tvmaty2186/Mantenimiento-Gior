# Seguimiento GPS

**Para qué sirve:** ver dónde está cada técnico ahora, por dónde anduvo hoy y qué locales piden asistencia o tienen tareas programadas.
**Quién la ve:** permiso `tecnicos.consultar_ubicacion` · **Cómo se llega:** Inicio › **Seguimiento GPS**, o
Personal › Seguimiento GPS (`/admin/seguimiento`)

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
| Filtrar el mapa | Botón | Aplica los filtros al mapa y a la tabla "Locales que piden atención" | — |
| Quitar filtros | Botón | Vuelve a mostrar todo | Sin filtros elegidos |
| Control de visitas | Botón | Abre "Control de visitas" (ver `control-visitas.md`) | — |
| Configurar | Botón | Abre "Configurar seguimiento" (ver `seguimiento-configuracion.md`) | Sin permiso `configuracion.administrar` |
| Mapa / Recorrido de hoy: (técnico) | Título del mapa | Dice si se ven todos o el recorrido de uno | — |
| Mostrar en el mapa | Leyenda, **arriba del mapa** | Cada tipo con su color y su letra: L Locales, O Oficinas, T Talleres, D Depósitos, P Pañoles, S Otros sitios, y Técnicos (círculo). Cada casilla prende o apaga ese tipo. Un lugar con dos tipos lleva las dos letras (ej.: TP = taller y pañol) | Sin lugares ni técnicos |
| Ver nombres | Casilla | Muestra los nombres de los lugares sobre el mapa | Igual que la leyenda |
| ! Pide asistencia / 1 Tareas programadas | Referencias, debajo de la leyenda | Explican las marquitas de los locales: círculo rojo "!n" arriba = pedidos de asistencia abiertos; cuadrado azul "n" abajo = tareas programadas sin terminar | Ningún local tiene pedidos ni tareas |
| Lugares del mapa | Marcas con letras | Al pasar el mouse dicen el nombre, qué son y sus avisos (ej.: "Belgrano (Local) – Pide asistencia: 1 · Tareas programadas: 1"). Los técnicos se dibujan **encima** de los locales | — |
| + / − | Botones | Acercan o alejan el mapa | — |
| Última posición | Lista | Cada técnico con "En línea" o "Sin señal", la hora y el lugar donde está o el más cercano ("Cerca de: … (120 m)") | — |
| Ver recorrido / Ver todos | Enlace | Muestra en el mapa y en la tabla el recorrido de hoy de ese técnico, o vuelve a todos | — |
| Locales que piden atención | Tabla | Local (enlace a su ficha), Marca, Localidad, Pide asistencia y Tareas programadas; primero los que piden asistencia. "(Sin ubicación)" si el local no está en el mapa | Sin permiso para ver tickets ni OT |
| Recorrido de hoy: (técnico) | Tabla | Desde, Hasta, Lugar (o "En viaje") y Posiciones | Sin técnico elegido |
| Simular (solo demo) | Formulario | Hace de cuenta que el celular llegó a un lugar | Fuera del modo demo |

## Acciones
### Ver por dónde anduvo un técnico hoy
1. En **Última posición**, tocá **Ver recorrido** al lado del técnico.
**Resultado:** el mapa muestra su recorrido y abajo aparece la tabla "Recorrido de hoy".
2. Tocá **Ver todos** para volver.
**Captura:** `gestion/seguimiento/recorrido`

### Ver solo los locales que piden asistencia
1. En **Qué locales**, elegí **Solo los que piden asistencia** (podés sumar Marca, Localidad o Especialidad).
2. Tocá **Filtrar el mapa**.
**Resultado:** el mapa muestra solo esos locales con su círculo rojo y los técnicos encima; abajo, la tabla
"Locales que piden atención". Tocá **Quitar filtros** para volver a todo.
**Captura:** `gestion/seguimiento/filtros`

## Mensajes posibles
| Mensaje (texto exacto) | Cuándo aparece | Qué hacer |
|---|---|---|
| Todavía no hay posiciones de hoy. | Ningún celular mandó su posición hoy | Esperar a que empiece el horario de trabajo |
| Ningún local pide asistencia ni tiene tareas programadas. | Con los filtros elegidos no hay pedidos ni tareas | Quitar filtros |
| El seguimiento está apagado. Prendelo en Configurar. | La empresa no sigue a los técnicos | Tocá **Configurar** |

## Datos demo
Tomás Técnico tiene posiciones de hoy; tocá **Ver recorrido** en Tomás para ver la tabla. Con **Simular llegada** se ve el aviso de llegada.
Belgrano y Palermo Soho piden asistencia y tienen tareas; Caballito (sin ubicación) y Recoleta tienen tareas programadas.
