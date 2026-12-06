# ADR 048 – El tipo de auditoría lo decide el sistema, técnico por técnico

**Fecha:** 2026-12-06 · **Estado:** aceptada (pedido del dueño). Cambia el ADR 041.

## Contexto
En el ADR 041 el pañol elegía "Inicial" o "Control" para toda la auditoría. El dueño definió que lo decide si el
técnico ya tiene o no una lista de herramientas.

## Decisión
- Al crear una auditoría (a mano o programada), para cada técnico:
  - **Inicial** (lista vacía para cargar) si no tiene herramientas asignadas por el pañol ni declaradas activas.
  - **Control** (con su lista cargada) si tiene alguna.
- El tipo se guarda en cada respuesta (`auditoria_respuestas.tipo`). La auditoría queda `inicial`, `control` o
  `mixta` (en pantalla: "Mixta") si a unos les tocó una y a otros la otra.
- `public.crear_auditoria` ya no recibe el tipo; el formulario muestra un aviso en lugar de la lista.

## Consecuencias
- Migración `20261206000500_auditoria_tipo_automatico.sql` (función `privado.tiene_lista_herramientas`).
- Prueba `029_auditorias_herramientas.sql` actualizada: inicial sin lista, control con lista, mixta en una programada.
