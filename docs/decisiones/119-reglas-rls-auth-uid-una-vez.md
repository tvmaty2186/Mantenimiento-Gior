# ADR 119 – Las reglas RLS calculan `auth.uid()` una sola vez por consulta

**Fecha:** 2026-12-19 · **Estado:** aceptada (recomendación de la auditoría técnica del 19/12,
`docs/revisiones/2026-12-19-auditoria-tecnica.md` §6).

## Contexto
23 reglas RLS de `public` usaban `auth.uid()` suelto. Postgres lo vuelve a calcular por **cada fila** que revisa;
con miles de OT, tickets o avisos eso suma tiempo. El asesor de rendimiento de Supabase lo marca (`auth_rls_initplan`).

## Decisión
- Siempre `(select auth.uid())` dentro de una regla RLS: Postgres lo calcula **una vez** por consulta (initplan).
- Migración `20261219000600_rls_auth_uid_una_vez.sql`: reescribe con `alter policy` todas las reglas que lo usaban
  suelto. Mismo texto, mismos roles y comando; no cambia quién ve qué.
- Prueba `supabase/tests/database/069_rls_auth_uid_una_vez.sql`: falla si alguna regla nueva vuelve a usar
  `auth.uid()` sin `select`.
- Dentro de funciones (`tiene_permiso`, etc.) no hace falta: ya se calcula una vez por llamada.

## Consecuencias
- Las consultas con muchas filas no pagan el costo por fila. Sin cambios visibles en el panel ni en la app.
- Toda regla nueva debe escribir `(select auth.uid())`.
