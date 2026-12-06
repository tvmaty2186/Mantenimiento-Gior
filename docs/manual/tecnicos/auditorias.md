# Auditorías de herramientas (técnicos)

**Para qué sirve:** contestar las auditorías que manda el pañol: una foto nueva de cada herramienta, cómo está y
dónde está. También confirmar las herramientas que te prestó otro técnico.
**Quién la ve:** todos los técnicos · **Cómo se llega:** el aviso "Auditoría de tus herramientas", o Materiales ›
Auditorías (`/admin/auditorias`)

## Qué hay en la pantalla
### Auditorías
| Elemento (texto exacto) | Tipo | Qué hace | Cuándo aparece |
|---|---|---|---|
| Préstamos por confirmar | Sección | Herramientas que otro técnico dice que te prestó, con su foto y "Te la prestó: …" | Si hay alguna |
| Sí, la tengo · No la tengo | Botones | Contestás si la tenés | Una vez por herramienta |
| Mis auditorías | Lista | Tus auditorías: tipo y mensaje (abre la auditoría), Vence, estado ("Sin responder", "Para revisar", "Revisada", "Vencida") y cuántas te observaron | Siempre ("No tenés auditorías de herramientas." si no hay) |

### Responder una auditoría
| Elemento (texto exacto) | Tipo | Qué hace |
|---|---|---|
| Una tarjeta por herramienta | Sección | Foto anterior, Foto nueva e insignias ("Sin completar" hasta que la guardes) |
| Foto nueva | Selector de foto | En el celular abre la cámara. La foto se achica sola antes de subirla |
| Cómo está | Lista | Bien, Dañada o Incompleta |
| Dónde está | Lista | La tengo, Perdida o Prestada |
| Se la prestaste a | Lista | Aparece si elegís Prestada: a qué técnico |
| Guardar herramienta | Botón | Guarda esa herramienta (con la hora y tu ubicación) |
| Quitar | Botón | Solo en las que agregaste vos: la saca de la lista |
| Tengo otra herramienta: Qué herramienta es, Asignación o préstamo, Agregar herramienta | Campos y botón | Suma una herramienta que no está en la lista |
| Enviar auditoría | Botón | Envía todo con tu ubicación. Después ya no se puede cambiar |

## Acciones
### Contestar la auditoría
1. Abrí el aviso o tocá la auditoría en **Mis auditorías**.
2. En cada herramienta tocá **Foto nueva** y sacale una foto.
3. Elegí **Cómo está** (ejemplo: Bien) y **Dónde está** (ejemplo: La tengo).
4. Tocá **Guardar herramienta**. Aparece "Se guardó la herramienta.".
5. Si tenés otra que no está, escribila en **Qué herramienta es** y tocá **Agregar herramienta**; después completala igual.
6. Al final tocá **Enviar auditoría** y permití la ubicación si el celular la pide.
**Resultado:** "Enviaste la auditoría. El pañol la va a revisar."
**Captura:** `tecnicos/auditorias/responder`

### Confirmar un préstamo
1. En **Préstamos por confirmar**, mirá la foto y quién te la prestó.
2. Tocá **Sí, la tengo** o **No la tengo**.
**Resultado:** la herramienta sale de la lista.
**Captura:** `tecnicos/auditorias/prestamo`

## Mensajes posibles
| Mensaje (texto exacto) | Cuándo aparece | Qué hacer |
|---|---|---|
| Sacale una foto a la herramienta. | Guardaste sin foto (y no la perdiste) | Sacá la foto |
| La foto pesa más de 4 MB. Sacá otra. | La foto es muy pesada | Sacá otra |
| Elegí a qué técnico se la prestaste. | Elegiste Prestada sin técnico | Elegí el técnico |
| Te faltan herramientas por completar. | Enviaste con herramientas sin guardar | Completalas |
| Cargá al menos una herramienta. | Enviaste un inventario vacío | Agregá lo que tenés |
| No se pudo tomar tu ubicación. Activala o tocá de nuevo para enviar igual. | El celular no dio la ubicación | Activá la ubicación y tocá Enviar auditoría; o tocá de nuevo para enviarla sin ubicación |
| Ya pasó el plazo, pero todavía la podés enviar. | Pasó la fecha de Vence | Enviala igual |
| Ya la enviaste. El pañol la está revisando. | Abriste una ya enviada | Esperá la revisión |

## Reglas
- Tenés 24 horas como mínimo para responder: hacelo cuando puedas parar.
- La hora la pone el servidor y se guarda tu ubicación: sacá la foto con la herramienta en la mano.
- Si el pañol observa algo, vas a ver la **Nota del pañol** en esa herramienta.

## Datos demo para practicar
- `tecnico@demo.gior` (Tomás): **Control de diciembre** sin enviar (falta el taladro) y un préstamo por confirmar
  (Juego de destornilladores aislados, de Tamara).
- `tecnico2@demo.gior` (Tamara): la misma auditoría ya enviada, esperando revisión.
