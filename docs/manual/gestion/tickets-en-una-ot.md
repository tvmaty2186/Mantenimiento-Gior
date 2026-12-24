# Varios tickets en una OT

**Para qué sirve:** juntar varios tickets del mismo local en una sola OT, para que el técnico resuelva todo en una visita.
**Quién la ve:** permisos `tickets.gestionar` y `ordenes.crear` · **Cómo se llega:** ficha del ticket › **Gestión del
ticket** › **Crear OT**, o ficha de la OT › **Tickets de esta OT** › **Sumar tickets**.

## En la ficha del ticket (Crear OT)
| Elemento (texto exacto) | Tipo | Qué hace | Cuándo aparece |
|---|---|---|---|
| Sumar otros tickets del local (opcional) | Lista (varios) | Otros tickets abiertos o en revisión del mismo local. Ayuda: "Elegí otros tickets abiertos de este local para resolverlos en la misma OT." | Si hay otros tickets abiertos en el local |
| ¿En qué OT? (opcional) | Lista | "Una OT nueva" o una OT del local que todavía no empezó (nueva o asignada). Ayuda: "Dejalo así para crear una OT nueva, o elegí una OT de este local que todavía no empezó." | Si el local tiene OTs sin empezar |
| Título de la OT (opcional) | Texto | Título de la OT nueva. Ayuda: "Si lo dejás vacío, va el primer ticket y cuántos más hay." | OT nueva con otros tickets elegidos |
| Formularios a completar | Lista (varios) | Obligatorio: toda OT lleva al menos uno | Solo con OT nueva |
| Técnicos / Programada para | Lista / Fecha | Como siempre (ver `nuevo-ticket.md`) | Solo con OT nueva |
| Crear OT / Sumar a la OT | Botón | Crea la OT nueva o suma los tickets a la OT elegida | Siempre |

## En la ficha de la OT
| Elemento (texto exacto) | Tipo | Qué hace | Cuándo aparece |
|---|---|---|---|
| Tickets de esta OT | Sección | Cada ticket con su número (abre el ticket) y su estado | La OT tiene más de un ticket, o se le pueden sumar |
| Sumar tickets | Botón | Abre **Tickets del local** | OT nueva o asignada, con permisos y tickets abiertos en el local |
| Tickets del local | Lista (varios) | Tickets abiertos o en revisión del local. Ayuda: "Tickets abiertos de este local que se resuelven en esta OT. Solo mientras la OT no empezó." | Después de tocar Sumar tickets |
| Sumar a la OT / Volver | Botones | Suma los elegidos / cierra sin sumar | Después de tocar Sumar tickets |
| "Los tickets quedaron en esta OT." | Aviso verde | — | Después de sumar |

## Acciones
### Crear una OT con varios tickets
1. Abrí uno de los tickets y tocá **Crear OT**.
2. En **Sumar otros tickets del local**, elegí los otros.
3. Si querés, escribí el **Título de la OT** (por ejemplo "Arreglos del martes"), elegí **Técnicos** y **Programada para**.
4. Tocá **Crear OT**.
**Resultado:** se abre la OT con la lista de tickets en la descripción y la sección **Tickets de esta OT**. Cada ticket
queda **Con OT** y su hilo dice "Se creó la OT-…".
**Captura:** `gestion/tickets-en-una-ot/crear`

### Sumar un ticket a una OT que ya existe
1. Abrí el ticket y tocá **Crear OT**.
2. En **¿En qué OT?** elegí la OT del local.
3. Tocá **Sumar a la OT**.
**Resultado:** vas a la OT con "Los tickets quedaron en esta OT."; el hilo del ticket dice "Se sumó a la OT-…".

### Sumar tickets desde la OT
1. En la ficha de la OT, en **Tickets de esta OT**, tocá **Sumar tickets**.
2. Elegí los tickets en **Tickets del local** y tocá **Sumar a la OT**.
**Captura:** `gestion/tickets-en-una-ot/desde-la-ot`

## Reglas
- Solo tickets **del mismo local**, abiertos o en revisión; hasta 30 por vez.
- A una OT existente solo se suman tickets mientras **no empezó** (Nueva o Asignada).
- La OT toma la urgencia más alta de los tickets, los equipos de todos y la especialidad si todos tienen la misma.
- Al **validar** la OT, todos sus tickets quedan **Resueltos**; si se **cancela**, todos vuelven a **En revisión**.
- Para el mismo día en locales distintos: una OT por local, asignadas al mismo técnico desde la **Agenda**.

## Datos demo
`admin@demo.gior`: Palermo Soho tiene tickets abiertos ("Pierde agua la bacha de la cocina") y OTs nuevas para sumarles.
