# ADR 149 – Completar la OT en una sola pantalla y finalizar con el cierre del técnico

**Fecha:** 2026-12-21 · **Estado:** aceptada · **Cambia:** ADR 060 (finalizar desde la app), ADR 023 (la firma del local
pasa a pedirse al finalizar).

Pedido del dueño (21/12): el técnico entra desde el informe diario a su OT, la lee, toca **Iniciar** y completa todo en
la misma pantalla, en este orden: formularios (integrados, separados entre sí), comentarios, materiales utilizados,
pedido de materiales, firma del local, firma del técnico y **Finalizar**. La firma la hace solo el que finaliza; si no
hay nadie del local se puede finalizar explicando por qué; los materiales se eligen de lo entregado o se escriben a mano
(sin descontar stock por ahora); las fotos las pide cada formulario; en la app se ven miniaturas de fotos y videos.

## Decisión
- **App, pantalla de la OT:** antes de iniciar se ve todo para leer (formularios en gris). En curso, cada formulario va
  en su tarjeta (título, estado y una línea violeta a la izquierda) y se completa ahí. Debajo: **Comentarios del
  trabajo**, **Materiales usados**, **Pedido de materiales**, **Firma del local** (nombre, conforme / no conforme con qué
  quedó mal, firma; o **No hay quien firme** con el motivo) y **Firma del técnico**. Todo se guarda solo en el
  celular mientras trabaja (también sin señal). **Pausar** guarda los formularios a medio hacer como borrador.
- **Finalizar** revisa lo mismo que la base (formularios completos, materiales con cantidad, firma del local o motivo,
  firma del técnico). Si falta algo muestra **Para finalizar falta:** con un botón por cosa que lleva a esa parte.
  Con todo completo manda, por la cola sin señal (ADR 062) y en orden, los formularios y después el cierre.
- **Base:** `public.finalizar_ot_app()` (idempotente por operación, como `sincronizar_estado_ot`) exige OT en curso,
  técnico asignado, formularios enviados, firma del técnico válida y firma del local o motivo; firma la conformidad
  (`firmar_conformidad`), guarda el cierre y finaliza con el sello de ubicación. Si algo falla no queda nada guardado.
  Tablas nuevas, inmutables y solo por esa función: `cierres_ot` (comentario, firma del técnico, conformidad o motivo)
  y `ot_materiales_usados` (de un renglón de las solicitudes de la OT o escrito a mano). `materiales_entregados_ot()`
  da lo entregado (entregas firmadas) al técnico para esa OT.
- **Panel:** la OT muestra la sección **Cierre del técnico**.
- **Miniaturas:** en **Fotos y archivos** de la app, fotos en miniatura y videos con el ícono ▶ (sin módulos nativos
  nuevos, así llega por actualización sin reinstalar). Las fotos de los formularios también se ven en miniatura.

## Consecuencias
- `cambiar_estado_ot` no cambia: el panel y versiones viejas de la app pueden seguir finalizando sin cierre (estamos en
  modo de prueba; todos reciben la actualización). Más adelante se puede exigir el cierre también ahí.
- Los materiales usados todavía no descuentan stock; cuando el técnico tenga stock asignado se usan `ot_materiales_usados`.
