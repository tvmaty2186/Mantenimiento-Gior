# ADR 138 – La misma OT en el panel y en la app, y mensajes entre el técnico y el local

**Fecha:** 2026-12-19 · **Estado:** aceptada · **Completa:** ADR 054 (app de técnicos), ADR 131 y ADR 137.

Pedidos del dueño (19/12): "en la OT desde la PC y desde la app técnico tienen campos distintos. Tendrían que ser los
mismos campos para que la info sea la misma para todos", y que el técnico pueda mandarle mensajes y fotos al local
desde la OT.

## Qué faltaba
- La app no mostraba: **Inmediata**, **Vence**, **Datos de la OT** (cuándo se atiende, especialidad, creada,
  iniciada, finalizada), **Técnicos asignados**, **Fotos y archivos**, **Comentarios** e **Historial**.
- La app mostraba "Lo que mandó el local" con menos datos que el panel (sin ¿Funciona?, ¿Afecta la venta? ni ¿Desde
  cuándo?) y con otro título; el panel no lo mostraba en la OT (solo en el ticket).

## Decisión
- **Mismas secciones y mismos títulos** (los textos de `@gior/ui`) en la OT del panel y de la app: Datos de la OT,
  Técnicos asignados, Equipos, Formularios, **Lo que contó el local**, Fotos y archivos, Comentarios e Historial. En
  la app es solo lectura salvo lo que el técnico ya podía hacer (comentar y subir fotos, igual que en el panel).
  Lo que queda solo en el panel es lo de oficina: editar datos, asignar, validar, repuestos (stock) e informe PDF.
- **`public.ficha_ot_app(ot)`** (security definer, solo si se ve la OT): atención, especialidad, fechas, técnicos,
  comentarios (los internos solo para quien no tiene alcance propio, como la política de `ot_comentarios`),
  archivos, historial y la conversación del pedido. La app la guarda para verla sin señal.
- **Lo que contó el local** en la OT del panel (`FichaReporte`), y en la app con los mismos datos.
- **Mensajes con el local:** la conversación del pedido (`ticket_mensajes`), la misma que el encargado ve en el
  portal. Las políticas de `ticket_mensajes` y `puede_subir_entidad('ticket')` suman `privado.ve_ot_del_ticket`:
  el técnico que ve la OT lee y escribe en el pedido del que salió y le sube fotos (quedan en Fotos y archivos del
  pedido). Respuestas de un toque: Voy para allá, Llego en 30 minutos, Ya llegué, Quedó funcionando.
- **Avisos:** lo que escribe el técnico le llega al encargado ("Te respondieron en TK-…", como antes); lo que
  escribe el local o la oficina les llega a los técnicos de la OT abierta ("El local escribió en TK-…", abre la OT).

## Consecuencias
- Migración `20261219001800_ficha_ot_app.sql`; prueba pgTAP 080 (ficha, comentario interno oculto, mensajes en los
  dos sentidos, foto al pedido, avisos y aislamiento).
- App: `src/lib/ficha.ts`, `src/utils/ficha.ts` (con prueba), `src/components/ficha-ot.tsx`, `mensajes-local.tsx`,
  `seccion.tsx`. Solo JavaScript: actualización EAS.
- Panel: `ordenes/[id]/page.tsx`; datos demo: TK-000006 (OT-000001) con reporte; e2e en `ordenes.spec.ts`.
