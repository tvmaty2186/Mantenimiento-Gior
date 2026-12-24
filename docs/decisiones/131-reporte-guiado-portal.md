# ADR 131 – Reporte guiado del portal: lo que el coordinador necesita para saber qué pasó y a quién mandar

**Reemplazada por ADR 157:** el reporte ya no hace estas preguntas; los datos de los pedidos anteriores se conservan.
**Cambiada por ADR 135:** el reporte pasa a una sola pantalla, con el local elegido y videos. Lo de abajo describe la versión en pasos.

**Fecha:** 2026-12-19 · **Estado:** aceptada (pedido del dueño: "Reportar un problema no sirve para reportar un
problema. Pensá en la info que necesita el coordinador para saber qué pasó y a quién pueda mandar").

## Contexto
El pedido del portal (ADR 068) pedía un texto libre ("¿Qué pasa?"), una urgencia (Baja/Media/Alta/Urgente) y fotos.
- Los encargados escribían "no anda la heladera": el coordinador no sabía qué pasaba ni a quién mandar.
- Con **No sé cuál es**, o si no era un equipo (una pérdida, una luz), el pedido llegaba **sin especialidad**.
- La urgencia era una opinión: casi todos elegían Urgente.
- Faltaba lo necesario para mandar a alguien: si funciona, si afecta la venta, si hay peligro, desde cuándo,
  a qué hora puede entrar el técnico y con quién habla.

## Decisión
**Reportar un problema** pasa a 5 pasos, casi todo con toques (`apps/web/src/app/local/nuevo/NuevoProblema.tsx`):
1. **Dónde:** local (si tiene varios), equipo (lista o QR) o **No es un equipo o no sé cuál** → **¿De qué tipo es?**
   con las especialidades activas de la empresa y **Otro**. La especialidad del pedido sale del equipo o de lo elegido.
2. **Qué pasa:** síntomas (varios): No prende, No enfría, No calienta, Hace ruido, Pierde agua, Huele raro,
   Salta la térmica, Se rompió una parte, Otra cosa. **¿Hay peligro?**: Olor a gas, Chispas o humo, Agua cerca de la
   luz, Alguien se lastimó; al marcar uno aparece enseguida **qué hacer mientras tanto**. **Contá algo más** (opcional).
3. **Cómo los afecta:** ¿Funciona? (Sí, normal / A medias / No funciona), ¿Afecta la venta? (No / Un poco / Paramos un
   sector), ¿Desde cuándo? (Hoy / Ayer / Hace días). La **urgencia se calcula** (`urgenciaDelReporte` en
   `@gior/shared/reporte.ts`): peligro o un sector parado → Urgente; no funciona y afecta la venta → Alta; no funciona o
   afecta un poco → Media; si no, Baja. Urgente va con atención inmediata. El coordinador la puede cambiar.
4. **Fotos y contacto:** hasta 3 fotos (sin equipo pide la foto de la chapita), **¿A qué hora puede ir el técnico?**
   (Cuando quiera / Antes de abrir / Después de cerrar / Otro horario + cuál) y **¿Con quién habla el técnico?**
   (nombre y teléfono, vienen del legajo de quien reporta y se pueden cambiar).
5. **Revisar:** todo en una pantalla, con **Cambiar** en cada parte, y **Enviar pedido**.

El **título se arma solo** (`tituloDelReporte`): "Heladera exhibidora de postres – No enfría, Pierde agua".

**Base** (`20261219001300_reporte_guiado.sql`): columnas nuevas en `public.tickets` (`sintomas`, `peligros`,
`funciona`, `afecta_venta`, `desde`, `horario`, `horario_detalle`, `contacto_nombre`, `contacto_telefono`) con `check`
de los valores válidos. Solo hay permiso de INSERT para ellas: lo que contó el local **no se edita después**.
El disparador `peligro_urgente` deja el pedido **Urgente e inmediato** si marcó algún peligro, diga lo que diga el
que lo manda. No hace falta tabla nueva (las políticas y la auditoría de `tickets` ya cubren las columnas).

**Coordinador** (`/admin/tickets/[id]`): sección **Lo que contó el local** (peligro arriba, qué pasa, si funciona, si
afecta la venta, desde cuándo, horario para ir y contacto con el teléfono para llamar) y **Historial del equipo**
(últimos 8 pedidos y OT del mismo equipo, para ver si se repite). Los técnicos sugeridos por especialidad y local
(ADR 058) y la sugerencia de la IA (ADR 099) ya estaban: ahora el pedido llega con la especialidad puesta.
El encargado ve la misma ficha en su pedido (`/local/tickets/[id]`).

## Consecuencias
- Los pedidos viejos y los que se cargan desde el panel (**Nuevo ticket**) no tienen estos datos: la ficha no aparece.
- Los textos de las opciones viven en `textos.reporte` (planos, `sintoma_no_enfria`…); `apps/web/src/lib/reporte.ts`
  arma los mapas. Una prueba revisa que cada opción tenga su texto.
- Agregar un síntoma o un peligro: `@gior/shared/reporte.ts`, el `check` de la base (migración nueva), los textos.
