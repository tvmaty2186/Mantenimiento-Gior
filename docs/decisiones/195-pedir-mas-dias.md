# ADR 195 – El técnico pide más días para una herramienta desde la app

**Fecha:** 2026-12-31 · **Estado:** aceptada

## Contexto
Cuando a un técnico no le alcanzaba el plazo de un préstamo, lo arreglaba por teléfono y el pañol tenía que acordarse de
entrar a **Extender préstamo**. Mientras tanto la herramienta figuraba vencida (anotado en el ADR 180).

## Decisión
- En **Herramientas y EPP**, cada préstamo tiene **Pedir más días**: 1, 3, 7 o 15 días, con la fecha que queda a la vista,
  y para qué (opcional). Se cuenta desde el día en que vencía o, si ya venció, desde hoy. La hora no cambia.
- El pedido queda **en la asignación** (`pide_hasta`, `pide_motivo`, `pide_en`), sin tabla nueva: hay uno solo por
  préstamo y ya tiene aislamiento por empresa y auditoría. Pedir de nuevo lo cambia.
- `public.pedir_mas_dias()`: solo quien la tiene y ya la firmó, hasta 90 días. Le avisa al pañol (`herramienta.pide_plazo`).
- `public.responder_mas_dias()`: con `herramientas.administrar`. **Darle más días** usa `extender_prestamo()` (historial y
  aviso de siempre); **No se puede** le avisa al técnico, con el porqué si se escribe (`herramienta.plazo_negado`).
- El pedido se cierra solo si cambia la fecha o la herramienta vuelve (disparador `cerrar_pedido_de_plazo`).

## Consecuencias
- Pedir no cambia la fecha: hasta que contesten, el préstamo sigue venciendo cuando vencía.
- Hace falta señal: no va a la cola, porque contesta una persona y el pedido podría llegar tarde.
- Migración `20261231003000_pedir_mas_dias.sql`. Pruebas: pgTAP 114, unitarias y e2e de herramientas.
