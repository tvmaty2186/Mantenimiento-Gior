# ADR 037 – Herramientas: el alta no es la entrega, y cada una tiene su lugar

**Fecha:** 2026-12-05 · **Estado:** aceptada (corrige la pantalla de alta del ADR 036)

## Contexto
En el alta (ADR 036) se elegía "Cómo se entrega" (asignación / préstamo) y el plazo, pero no dónde estaba la
herramienta. El dueño marcó que está mezclado: una herramienta se crea y queda guardada en el pañol, un depósito o
un taller, sin técnico, hasta que el pañolero decide dársela a alguien.

## Decisión
- `herramientas.deposito_id`: **dónde se guarda** (un depósito activo que no sea la caja de un técnico: pañol,
  depósito o taller). Obligatorio al crearla desde el panel. Al devolverla, vuelve ahí.
- El alta solo pide los datos propios: código, nombre, marca, nº de serie, lugar y notas.
- **Asignación o préstamo se elige al entregar**, y para préstamo la fecha (se sugieren 7 días). Las columnas
  `modalidad` y `plazo_dias` siguen en la base (valores `ambas` y 7) pero ya no se muestran.
- Cambiar de lugar: `public.mover_herramienta` (solo si nadie la tiene) y queda en el historial como "Cambio de
  lugar" (`herramienta_movimientos.tipo = 'traslado'`). Cada movimiento guarda el lugar (`deposito_id`).
- El lugar no se edita directo (no hay permiso de update sobre la columna).
