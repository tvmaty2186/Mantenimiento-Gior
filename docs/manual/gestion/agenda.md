# Agenda de órdenes

**Para qué sirve:** ver las OT como un almanaque: el **mes** entero, una **semana** o un **día**, con el estado al día
de cada OT, y encontrarlas rápido con **filtros** y **búsqueda**. También sirve para pasar una OT a otro día.
**Quién la ve:** permiso `agenda.ver` (el técnico ve **Mi agenda**, solo lo suyo; el **Coordinador regional** ve las OT de sus locales y de sus **técnicos a cargo**, con sus técnicos como filas – ADR 132) · **Cómo se llega:** Operación ›
**Agenda** (`/admin/agenda`). Se abre en la última vista que usaste (la primera vez, **Mes**).

## Qué hay en la pantalla
| Elemento (texto exacto) | Tipo | Qué hace | Cuándo no aparece |
|---|---|---|---|
| Agenda de órdenes / Mi agenda | Título | — | — |
| ‹ (Mes anterior / Semana anterior / Día anterior) | Botón con flecha | Va al período anterior | — |
| Hoy | Botón | Vuelve a hoy en la misma vista | — |
| › (Mes siguiente / Semana siguiente / Día siguiente) | Botón con flecha | Va al período siguiente | — |
| Período, ej. "Diciembre 2026", "14/12 – 20/12/2026", "sábado 19/12/2026" | Título | Lo que se está viendo | — |
| Mes, Semana, Día | Botones (Vista) | Cambian la vista; la elegida queda en color | — |
| Buscar OT, local o equipo | Buscador | Muestra solo las OT que tienen todas las palabras escritas: número (OT-000012 o 12), título, local, técnico, equipo (código o nombre), tipo de equipo o especialidad. No importan las tildes | — |
| Filtros / Filtros (N) | Botón | Abre o cierra el cuadro de filtros; (N) = cuántos filtros hay puestos | — |
| Borrar filtros | Botón | Saca todos los filtros y lo buscado | Sin filtros ni búsqueda |
| Por técnico / Por día | Botón | En **Semana**: una fila por técnico, o una columna por día | Fuera de Semana, en el celular y en Mi agenda |
| Cuadro de filtros: Local, Técnico, Tipo de equipo, Equipo, Estado, Prioridad, Tipo, Especialidad | Listas con buscador (varias opciones) | Muestran solo las OT que cumplen. En **Técnico** está **Sin asignar** | Cerrado; Técnico no está en Mi agenda |
| Solo vencidas o atrasadas | Casilla | Solo las OT con marca Vencida o Atrasada | Cuadro cerrado |
| Ocultar validadas y canceladas | Casilla | Esconde las OT ya cerradas | Cuadro cerrado |
| "N OT" y botones por estado, ej. "Asignada 4" | Botones | Cuántas OT hay en el período por estado; tocar uno filtra por ese estado (tocarlo otra vez lo saca) | Estados sin OT |
| Ayuda: "Arrastrá una OT a otro día para cambiarla. Mantiene la hora y el técnico." | Texto | — | Sin permiso, en el celular o en Mi agenda |
| "No hay OT programadas en estas fechas." / "No hay OT con estos filtros en estas fechas." | Aviso | No hay nada para mostrar | Si hay OT |
| Qué significa cada color | Desplegable (antes "Referencias", ADR 183) | Muestra el color e ícono de cada estado y las marcas Vencida y Atrasada | — |
| Atrasadas de antes (N) | Sección | OT sin terminar programadas antes de las fechas que se ven ("OT sin terminar programadas antes de estas fechas."). Muestra las primeras 8 y **Ver todas (N)** / **Ver menos** | Si no hay |
| Sin fecha programada (N) | Sección | OT abiertas sin fecha. "Arrastralas a un día para programarlas." (al soltarla en un día queda a las 09:00) Las primeras 8 y **Ver todas (N)** | Si no hay |

### Vista Mes
- Grilla de lunes a domingo. Los días de otro mes se ven más claros, **hoy** tiene el número en un círculo de color y
  los feriados tienen fondo amarillo con su nombre.
- Cada día muestra hasta 3 OT (hora y título, con el color de su estado) y **+N más** si hay más. Tocar el número del
  día o **+N más** abre la vista **Día**. Tocar una OT abre la OT.
- **En el celular:** cada día muestra un punto de color por OT (hasta 4) y un reloj rojo si alguna está vencida.
  Tocá un día y sus OT aparecen debajo de la grilla, con todo el detalle.

### Vista Semana
- Una columna por día (en el celular, un día abajo del otro), con tarjetas: hora, número (abre la OT), estado,
  título, local y técnicos. En **Mi agenda** se ve también tu turno de cada día.
- **Por técnico** (compu): una fila por técnico que tiene OT o turno esa semana (aunque esté inactivo o sea
  gerente) y **Sin asignar** al final. En cada celda, el turno (nombre de la ficha, ej. "Mañana") y las OT.
  Ya no aparecen filas vacías con "Sin turno".

### Vista Día
- Las OT del día por hora, con todo: hora, número, estado, marca, título, local, técnicos, equipos, prioridad,
  especialidad, preventiva o correctiva y **Vence:** (en rojo si venció).
- **Turnos del día:** quién tiene turno y en qué horario. Si nadie: "Nadie tiene turno cargado este día.".
- **OT sin hora** (ADR 133): van primeras en su día. En el mes no muestran hora; en semana y día dicen **Sin hora**. Si se mueven a otro día, siguen sin hora.

### Colores y marcas
| Estado | Color e ícono |
|---|---|
| Nueva | blanco con borde azul, círculo con punto |
| Asignada | azul, persona con tilde |
| En curso | azul, llave |
| Pausada | amarillo, pausa |
| Finalizada | verde, tilde |
| Validada | blanco con borde verde, sello |
| Devuelta | amarillo, flecha de vuelta (falta corregir algo) |
| Cancelada | gris, tachada |
| **Vencida** | borde rojo y reloj despertador: pasó la fecha límite y no terminó |
| **Atrasada** | reloj amarillo: estaba para un día que ya pasó y no terminó |

Los colores son los mismos de todo el sistema (ADR 182): rojo urgente o vencido, amarillo espera o falta algo, azul nuevo
o en curso, verde terminado, gris informativo o cancelado.

## Acciones
### Pasar una OT a otro día arrastrándola (compu)
1. Agarrá la OT con el mouse (en Mes, Semana, Por técnico, Día, Atrasadas de antes o Sin fecha programada).
2. Soltala en otro día.
3. Aparece "Listo, la OT cambió de día." (o "Listo, la OT quedó programada." si no tenía fecha).
**Resultado:** la OT queda ese día a la misma hora; si tenía vencimiento, se corre los mismos días. Si no tenía
fecha, queda a las 09:00. El técnico no cambia (aunque la sueltes en la fila de otro).

### Cambiar el día de una OT con el botón (celular o teclado)
1. Abrí la vista **Día** (o la lista de Atrasadas de antes / Sin fecha programada, o un día en el Mes del celular).
2. En la tarjeta de la OT, tocá **Cambiar día**.
3. Se abre **Cambiar el día de la OT**: en **Nuevo día** escribí o elegí la fecha (dd/mm/aaaa).
4. Tocá **Guardar** (o **Cancelar** para dejarla como estaba).
**Resultado:** igual que arrastrar.

### Encontrar OT
1. Escribí en **Buscar OT, local o equipo** (ej. "freidora palermo"): se filtra mientras escribís.
2. Tocá **Filtros** y elegí local, técnico, tipo de equipo, equipo, estado, etc. Se puede elegir más de uno en cada lista.
3. Tocá un botón de estado (ej. **En curso 3**) para ver solo ese estado.
4. **Borrar filtros** saca todo.
Los filtros, la vista y "Por técnico" quedan guardados para la próxima vez; lo buscado no.

## Reglas
- Mover pide `agenda.editar` o el permiso de editar OT (`ordenes.crear`); además, la OT tiene que ser de un local en el
  que puedas editar OT. Una OT validada o cancelada no se mueve. Queda en el historial de cambios de la OT.
- La agenda trae solo las OT de las fechas que se ven, más las atrasadas sin terminar y las sin fecha.

## Datos demo
- Jefe de área (`coordinador@demo.gior`): OT de esta semana asignadas (Freidora no calienta, con Tomás Técnico, turno
  "Trabajo 08:00–16:00") y sin asignar (Revisar pérdida del lavavajillas); hay OT en varios estados para ver los colores.
- Técnico (`tecnico@demo.gior`): **Mi agenda**, solo sus OT.
- Capturas por paso (doc 13 §4): Mes, Semana, Por técnico, Día, cuadro de Filtros abierto, ventana Cambiar el día.
