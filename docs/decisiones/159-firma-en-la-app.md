# ADR 159 – Todo lo que recibe un técnico lo firma en su app

**Fecha:** 2026-12-24 · **Estado:** aceptada (pedido del dueño). Cambia la firma de los ADR 036, 059, 096 y 097.

## Contexto
El dueño pidió: "Cuando el técnico recibe una entrega de lo que sea, EPP, herramientas o insumos, debe firmar desde la app.
Se hace la entrega desde el portal del sistema." Las entregas en mano ya funcionaban así (ADR 083). Faltaban las
herramientas con código y lo que se retira en un pañol: la firma se dibujaba en la pantalla de quien entregaba, que
además podía marcar "Firmo escribiendo mi nombre" en lugar del técnico.

## Decisión
- **Nadie firma una entrega en el panel.** Quien entrega la registra y queda **Por confirmar**; el técnico la firma con
  su cuenta. La base no tiene más funciones que acepten la firma de quien recibe desde otra cuenta.
- **Retiro en pañol:** `public.dar_entrega(entrega)` reemplaza a `entregar_programada`. Guarda `dada_en` y `dada_por`, le
  avisa al técnico y desde ahí la entrega no se edita. El stock sale cuando firma, como antes.
- **Herramientas:** `entregar_herramienta` y `entregar_herramienta_solicitud` ya no reciben firma. La asignación nace con
  `confirmada_en` vacío. El historial suma los movimientos `recepcion` (con la firma, huella y comprobante) y `rechazo`.
- **Una sola lista y una sola pantalla en la app:** `entregas_para_confirmar` suma las herramientas, y `confirmar_entrega` y
  `rechazar_entrega` sirven para las dos cosas.
- **"No lo recibí" en una herramienta:** se cierra la asignación, la herramienta vuelve a estar disponible, le avisa a quien
  la entregó y, si salió de una solicitud, la solicitud vuelve al pañol.
- **Error de carga:** si el técnico nunca firmó que la recibió, la devolución se registra sin su firma.

## Consecuencias
- (+) La constancia es siempre del técnico, con su cuenta, su firma y la hora del servidor.
- (−) Sin señal no se puede firmar: queda por confirmar hasta que tenga conexión.
- La **devolución** de una herramienta se sigue firmando en el panel (cambió con el ADR 160: también va en la app).
- El aviso "Te prestaron: …" pasa a **Para hacer** (ADR 158): ahora pide la firma.
- Migración `20261224001100_firma_en_la_app.sql`; prueba `097_firma_en_la_app.sql`; `apps/web/e2e/herramientas.spec.ts`,
  `solicitudes.spec.ts` y `seguimiento.spec.ts`.
