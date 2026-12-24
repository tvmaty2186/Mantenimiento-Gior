# ADR 160 – La devolución de una herramienta también se firma en la app

**Fecha:** 2026-12-24 · **Estado:** aceptada (pedido del dueño). Completa el ADR 159.

## Contexto
Con el ADR 159 el técnico firma en su app todo lo que recibe. La devolución seguía firmándose en la pantalla del pañol,
donde se podía "firmar escribiendo el nombre" por otro. El dueño pidió pasarla también a la app.

## Decisión
- **El pañol registra** cómo volvió (`devolver_herramienta`, sin firma) y la herramienta cambia de estado en el momento: no queda
  trabada esperando la firma.
- **El técnico firma en su app** lo que quedó registrado (`firmar_devolucion`), con la nota incluida: movimiento
  `firma_devolucion`, con firma, huella y comprobante.
- **"No estoy de acuerdo"** (`objetar_devolucion`): queda en el historial (`objecion_devolucion`) y le avisa a quien la recibió. No
  cambia el estado de la herramienta: lo resuelven hablando.
- **Sin firma:** si no la devolvió, o si nunca había firmado que la recibió.
- Va por funciones propias (`devoluciones_para_firmar`) y no por las de entregas: una app sin actualizar no puede mostrar
  "Confirmá que lo recibiste" para algo que se devolvió.

## Consecuencias
- (+) Ya nadie firma en la pantalla de otro.
- (−) Entre que se registra y se firma, el historial dice **Falta la firma**.
- Migración `20261224001200_devolucion_en_la_app.sql`; prueba `098_devolucion_en_la_app.sql`.
