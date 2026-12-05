# ADR 014 – Órdenes de trabajo: estado controlado por el servidor y ejecución desde la app

**Estado:** Aceptada · **Fecha:** 2026-12-05

## Contexto
Las OT pasan por varios estados (doc 07 §1) y cada paso tiene un responsable distinto. Si el cliente pudiera
escribir el estado, un técnico podría marcar como validada su propia OT o saltear pasos.

## Decisión
- El estado de `ordenes_trabajo` **no** se puede escribir desde el cliente (sin permiso de columna y bloqueado por
  trigger). Solo cambia con `public.cambiar_estado_ot` (transiciones y permisos del doc 07 §1) y
  `public.asignar_tecnicos_ot` (nueva ↔ asignada). Cada cambio queda en `ot_historial` (inmutable) y emite un evento.
- Alcance "propio" de `ordenes.*` = ser técnico asignado a la OT (`privado.asignado_a_ot`).
- Ejecutar (iniciar, pausar, finalizar) exige ser técnico asignado aunque el rol tenga alcance de empresa.
  Desde el panel solo se valida, se devuelve o se cancela; la ejecución se hace desde la app (Fase 3), que sumará
  el sello de ubicación obligatorio a esas transiciones.
- Devolver, pausar y cancelar piden motivo. Una OT validada o cancelada ya no se edita.
- Los formularios de la OT quedan fijados en la versión publicada al momento de crearla (ADR 013).
- Comentarios: solo se agregan. Los internos no los ve ni los escribe quien tiene alcance "propio".
- Los nombres de técnicos se leen con `public.nombres_usuarios` (miembros de la misma empresa) para no abrir la
  tabla de usuarios a quien no tiene `usuarios.ver`.

## Consecuencias
- (+) El historial es confiable y nadie valida su propio trabajo.
- (−) Corregir un estado por error requiere una nueva transición (o soporte), no una edición directa.
