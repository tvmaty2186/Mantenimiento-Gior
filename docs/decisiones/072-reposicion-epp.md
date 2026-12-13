# ADR 072 – Reposición de ropa y EPP por técnico

**Fecha:** 2026-12-13 · **Estado:** propuesta (en la rama `epp-reposicion`, cambia la base; la aplica el dueño)

## Contexto
RF-STK-09 pide ver la ropa y el EPP de cada técnico con su próxima reposición y una alerta. Desde el ADR 036 la
pantalla "Qué tiene cada técnico" ya lista lo recibido en entregas firmadas, pero sin plazo.

## Decisión
- Columna nueva `articulos.reposicion_dias` (1 a 3650, opcional) con permisos de escritura por columna para
  `authenticated`. En el panel: campo **Reposición cada (días)** en la ficha del artículo.
- Día de reposición = día argentino de la entrega firmada + días del artículo. Solo cuenta la **última** entrega de
  cada artículo; lo anterior se considera repuesto. Ropa sin artículo del catálogo no vence.
- **Hay que reponer** desde ese día; **Reponer pronto** en los 15 días previos (`AVISO_REPOSICION_DIAS`).
- Panel: "Qué tiene cada técnico" muestra **Reponer el …** y las insignias; la cabecera del técnico avisa si tiene algo
  para reponer. Cálculo en `lib/datos/herramientas.ts` (demo y Supabase usan el mismo).
- App: **A mi cargo** suma la sección "Ropa y EPP recibidos" con la función `epp_tecnicos(p_empresa, p_tecnico)`
  (`security definer`, `search_path ''`; ve todo quien registra entregas, y cada técnico lo suyo con `entregas.ver`).
  Si la base todavía no tiene la función, la app sigue mostrando las herramientas.
- Migración `20261213000100_epp_reposicion.sql`; prueba `supabase/tests/database/043_epp_reposicion.sql`.

## Consecuencias
- (+) El pañol sabe a quién reponerle y cuándo, sin planillas aparte.
- (−) No manda aviso push todavía: se ve al entrar. Un aviso diario necesita una tarea programada (pendiente).
- (−) El talle no se guarda por técnico; sigue en la descripción del pedido.
- Pruebas: `src/lib/datos/herramientas.test.ts`, `apps/mobile/src/utils/materiales.test.ts`, `e2e/herramientas.spec.ts`.
