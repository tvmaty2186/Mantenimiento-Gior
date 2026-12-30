# Auditorías de herramientas (pañol y administración)

**Para qué sirve:** pedirle a los técnicos una foto de cada herramienta que tienen, ver cómo están y revisar las
diferencias (dañadas, perdidas, prestadas a otro técnico o que no estaban en la lista).
**Quién la ve:** permiso `herramientas.auditar` (manda auditorías) o `herramientas.administrar` (revisa) ·
**Cómo se llega:** Materiales › Auditorías (`/admin/auditorias`)

## Qué hay en la pantalla
| Elemento (texto exacto) | Tipo | Qué hace | Cuándo no aparece / está deshabilitado |
|---|---|---|---|
| Auditorías programadas | Botón | Abre los controles que se mandan solos | — |
| Nueva auditoría | Botón | Abre el alta de una auditoría | Sin permiso `herramientas.auditar` |
| Tabla de auditorías | Tabla | Una auditoría por fila: Fecha (abre la auditoría), Tipo de auditoría, Mensaje, Estado, Respondidas, Revisadas, Vence, Origen, Registró | Sin auditorías: "Todavía no hay auditorías." |
| Estado | Insignia | "Sin responder", "Para revisar", "Revisada" o "Vencida" (pasó el plazo y falta que alguien responda) | — |

### Nueva auditoría
| Elemento (texto exacto) | Tipo | Qué hace |
|---|---|---|
| Aviso: "El tipo es automático: inicial si el técnico no tiene lista de herramientas; control si ya la tiene." | Aviso | A cada técnico le llega la que le corresponde. Si a unos les toca inicial y a otros control, la auditoría figura como **Mixta** |
| Tienen tiempo hasta | Fecha y hora | Plazo para responder. Como mínimo 24 horas (viene con 48 h) |
| Mensaje para los técnicos | Texto (opcional) | Lo leen arriba de la auditoría |
| Técnicos › Todos los técnicos | Casillas | Tildá los técnicos, o "Todos los técnicos" para tildarlos a todos |
| Enviar a los técnicos | Botón | Crea la auditoría y le avisa a cada técnico |

### Auditoría (una)
| Elemento (texto exacto) | Tipo | Qué hace |
|---|---|---|
| Fecha, Vence, Respondidas, Revisadas | Datos | Cómo va la auditoría. "Vence" en rojo si pasó el plazo y falta gente |
| Respuestas de los técnicos | Lista | Un técnico por fila con su estado. El nombre abre su respuesta |
| Diferencias | Tabla | Técnico (abre la herramienta en su respuesta), Herramienta, Qué pasa (Perdida, Dañada, Incompleta, Sin confirmar, No la tiene, Observada, Agregada, Sin completar, Sin responder). En una herramienta Perdida no se muestra cómo está (Bien, Dañada…) y Detalle (a quién se prestó, nota de la revisión). Sin diferencias: "No hay diferencias: todo está en orden." |

### Respuesta de un técnico (revisar)
| Elemento (texto exacto) | Tipo | Qué hace |
|---|---|---|
| Técnico, Vence, Enviada, Ubicación al enviar | Datos | La ubicación abre el mapa. "Sin ubicación" si el técnico no la permitió |
| Una tarjeta por herramienta | Sección | Nombre (si es del pañol, abre su ficha), Asignación o Préstamo, insignias de Dónde está y Cómo está |
| Foto anterior · Foto nueva | Fotos | Una al lado de la otra para comparar. Tocá una para verla grande. "Sin foto" si no hay. La nueva queda además como foto de la herramienta en su ficha (ADR 163) |
| Se la prestaste a + insignia | Dato | A quién dice que se la prestó y si lo confirmó: "Sin confirmar", "Confirmado" o "No la tiene" |
| Nota del pañol | Texto (opcional para aceptar) | Qué hay que corregir. El técnico la ve |
| Aceptar | Botón | Da por buena la respuesta del técnico. En una herramienta **Perdida**, aceptar confirma la pérdida y la saca de su lista |
| Observar | Botón | Marca una diferencia. Pide la nota |

### Auditorías programadas
| Elemento (texto exacto) | Tipo | Qué hace |
|---|---|---|
| Una tarjeta por programa | Sección | Auditorías por mes, Horario, Próxima, Técnicos e insignia "Activa" o "Pausada" |
| Editar | Botón (con lápiz) | Abre el mismo formulario para cambiarlo |
| Nombre, Auditorías por mes, Horas para responder, Desde la hora, Hasta la hora, Activa (se manda sola) | Campos | **Activa** viene tildada en un programa nuevo (ADR 184). | Cuántos controles por mes (1 a 8), en qué horario y cuánto tiempo tienen (24 a 168 h) |
| Técnicos | Casillas | "Si no tildás ninguno, va a todos los técnicos." (acá no hay casilla Todos los técnicos) |
| Guardar programa | Botón | Guarda y calcula la próxima fecha |

## Acciones
### Mandar una auditoría
1. Tocá **Nueva auditoría**.
2. Dejá el plazo en 48 horas (o elegí otro, de 24 horas como mínimo).
3. Tildá **Todos los técnicos** o algunos.
4. Tocá **Enviar a los técnicos**.
   El sistema decide solo: inicial (lista vacía) para quien no tiene herramientas cargadas, control (con su lista) para el resto.
**Resultado:** "Se envió la auditoría a los técnicos." y la lista de técnicos con "Sin responder".
**Captura:** `gestion/auditorias/nueva`

### Revisar una respuesta
1. Abrí la auditoría (tocá la fecha) y tocá el nombre del técnico con "Para revisar".
2. En cada herramienta compará la **Foto anterior** con la **Foto nueva**.
3. Arriba, **Aceptar las N bien** (con una sola, **Aceptar la correcta**) acepta de una vez las que el técnico tiene y están bien ("Las que el técnico tiene y están bien se aceptan juntas. Las demás, una por una."); queda "Listo. Se aceptaron las que estaban bien.". Para las demás: si está bien, tocá **Aceptar**. Si hay algo raro, escribí la **Nota del pañol** y tocá **Observar**.
4. Si una herramienta del pañol volvió dañada o se perdió, abrila (tocá su nombre) y registrá el cambio en su ficha.
**Resultado:** "Se guardó la revisión.", en la misma tarjeta (las tarjetas no cambian de lugar). Cuando están todas revisadas, la respuesta queda "Revisada" y al técnico le llega un aviso.
**Captura:** `gestion/auditorias/revisar`

La ubicación de envío y la de cada herramienta se ven como **Ver en el mapa** (con cuánto puede errar, ejemplo "Ver en el mapa (±12 m)"), no como números.

### Ver qué no está en orden
1. Abrí la auditoría.
2. Bajá hasta **Diferencias**.
3. Tocá el nombre del técnico para ir a esa herramienta.
**Resultado:** la lista de lo que hay que resolver (perdidas, dañadas, préstamos sin confirmar, observadas, agregadas y quién no envió).
**Captura:** `gestion/auditorias/diferencias`

### Programar controles automáticos
1. Tocá **Auditorías programadas**.
2. En **Nueva auditoría programada** escribí el nombre (ejemplo: `Control quincenal`).
3. Elegí **Auditorías por mes**, el horario y las horas para responder.
4. Tildá técnicos o dejá todos sin tildar (va a todos).
5. Tocá **Guardar programa**.
**Resultado:** "Se guardó la auditoría programada." y la fecha **Próxima** (un día y una hora al azar dentro del horario).
**Captura:** `gestion/auditorias/programadas`

## Mensajes posibles
| Mensaje (texto exacto) | Cuándo aparece | Qué hacer |
|---|---|---|
| Elegí al menos un técnico. | No tildaste ningún técnico | Tildá uno o "Todos los técnicos" |
| El plazo tiene que ser de 24 horas como mínimo. | El plazo es menor a 24 horas | Elegí una fecha más adelante |
| Escribí qué hay que corregir. | Tocaste Observar sin nota | Escribí la nota |
| El técnico todavía no la envió. | Intentaste revisar algo no enviado | Esperá a que la envíe |
| Otra persona modificó este registro. Recargá la página y volvé a intentar. | Otro la cambió al mismo tiempo | Recargá |

## Reglas y permisos
- Mandar y programar: `herramientas.auditar`. Revisar: `herramientas.administrar`. Lo tienen Gerente y Pañol / Suministro.
- Tipo automático: sin lista de herramientas (ni asignadas por el pañol ni aceptadas en una auditoría) → **Inicial**; con lista → **Control**. Las programadas siguen la misma regla.
- Aceptar una herramienta nueva la suma a lo que tiene el técnico (aparece en el próximo control). Aceptar una pérdida la saca de la lista.
- Las herramientas del pañol no cambian solas: el cambio se registra en su ficha.
- Las programadas se revisan cada hora. 6 horas antes del vencimiento, el técnico recibe un aviso.

## Datos demo para practicar
- **Control de diciembre** (vence en 2 días): Tomás Técnico "Sin responder" (una herramienta ya cargada) y Tamara
  Técnica "Para revisar" (pinza dañada, destornilladores prestados a Tomás, multímetro perdido y una linterna nueva).
- En **Control de diciembre**, Diferencias muestra: Tomás sin enviar, pinza dañada, destornilladores sin confirmar,
  multímetro perdido y linterna agregada.
- **Inicial** revisada: Tamara con todo aceptado; Tomás con una herramienta observada.
- Programa **Control quincenal** (2 por mes, de 9 a 12 h, 48 h para responder).
- `admin@demo.gior` manda y revisa.
