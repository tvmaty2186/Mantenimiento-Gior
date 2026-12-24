# ADR 157 – Reportar un problema más corto y WhatsApp desde el portal

**Fecha:** 2026-12-24 · **Estado:** aceptada (pedido del dueño). Reemplaza las preguntas de los ADR 131 y 135.
El número 156 es la entrega de vehículos entre técnicos (en construcción en otra rama).

## Contexto
El reporte tenía demasiadas preguntas. El dueño pidió dejar solo: equipo (de la lista o escrito a mano), especialidad,
un campo de texto, prioridad en una lista desplegable, fotos y contacto. Y que el local pueda escribirle por WhatsApp al
técnico asignado si está en turno, o al coordinador regional a cualquier hora.

## Decisión
**Reportar un problema** (`apps/web/src/app/local/nuevo/NuevoProblema.tsx`):
- **¿Qué equipo?**: lista del local, **No sé cuál es** o **No está en la lista, lo escribo** (aparece un campo). Si el
  local no tiene equipos cargados, se escribe directamente. Se sacó el escáner de QR del formulario; el QR leído con la
  cámara del celular sigue abriendo el pedido con el equipo elegido.
- **Especialidad** (antes "¿De qué tipo es?"): si el equipo elegido ya tiene una, se usa esa y no se pregunta.
- **Contá el problema**: lo único obligatorio.
- **Prioridad**: Baja, Media (viene elegida), Alta o Urgente. Ya no se calcula. Urgente va con atención inmediata.
- **Fotos** y **¿Con quién habla el técnico?** quedan igual.
- Se sacaron: qué pasa (opciones), peligro y sus consejos, funciona, afecta la venta, desde cuándo y horario.
- El título se arma con el equipo (o lo escrito, o la especialidad) y el primer renglón: `tituloDelReporte`.

Las columnas del reporte guiado quedan en `tickets`: los pedidos anteriores se siguen viendo completos en el panel, el
portal y la app. El equipo escrito a mano queda en el título (no crea un equipo).

**WhatsApp** (migración `20261224000500_whatsapp_del_local.sql`):
- En el pedido, **Escribir por WhatsApp**: técnicos de la OT sin terminar que están en turno y el Supervisor regional
  del local (el "coordinador regional"), con el mensaje empezado (local, pedido y título). `contactos_del_pedido()`.
- En **Técnicos**, el botón también en los técnicos en turno. `tecnicos_del_local()`.
- "En turno": un turno **publicado** de trabajo o de guardia (activa o pasiva) que está corriendo
  (`privado.en_turno_ahora`). Fuera de turno el teléfono del técnico **no sale de la base**.
- Sin teléfono en el legajo, no hay botón.

## Consecuencias
- Cambia el ADR 128: el local puede ver el celular del técnico mientras está en turno (WhatsApp lo muestra).
- El coordinador recibe menos datos cargados: si falta algo, pregunta en la conversación o por WhatsApp.
- La base sigue marcando Urgente un pedido con peligros (`peligro_urgente`), aunque el portal ya no los mande.
