# ADR 063 – Auditorías de herramientas en la app

**Fecha:** 2026-12-06 · **Estado:** aceptada (paso 4 de la app, bitácora §10)

## Contexto
Las auditorías de herramientas (ADR 041) se respondían desde el panel en el navegador del celular, donde la foto no
se puede forzar a la cámara. El ADR 041 dejó dicho que en la app sería **solo cámara**.

## Decisión
- La app suma **Auditorías** (botón en Mis OTs; si hay pendientes, aviso "Tenés auditorías de herramientas para
  responder: N"). Lista: primero las pendientes (la que vence antes arriba) con "Vencida" si pasó la fecha; después las
  enviadas y revisadas. Arriba, **Préstamos por confirmar** con "Sí, la tengo" / "No la tengo".
- Cada herramienta: **Sacar foto** solo con la cámara (`launchCameraAsync`; no hay botón de galería), se achica y se
  sube apenas se saca a esa herramienta (`entidad = 'auditoria_item'`) con la ubicación de ese momento; **Cómo está**,
  **Dónde está** y, si la prestó, **a quién**. Las mismas reglas que la base, validadas antes en el celular
  (`validarItem`). "Agregar herramienta" (qué es y asignación o préstamo) y **Quitar** para las agregadas.
- **Enviar auditoría** manda la ubicación si se puede; sin GPS se envía igual (como en el panel).
- No hay cambios en la base: se usan `responder_item_auditoria`, `agregar_item_auditoria`, `quitar_item_auditoria`,
  `enviar_auditoria`, `confirmar_prestamo_auditoria` y `tecnicos_auditoria`, con la sesión del técnico (RLS).
- Las auditorías necesitan señal (la foto se compara con la anterior en el momento): sin señal lo dice y no se guarda
  nada a medias.

## Consecuencias
- (+) La foto de la auditoría es siempre nueva y tomada en el momento.
- (−) Sin señal no se puede responder (a diferencia de las OTs, ADR 062).
- Pruebas: `apps/mobile/src/utils/auditorias.test.ts`; la base ya tiene `029_auditorias_herramientas.sql`.
