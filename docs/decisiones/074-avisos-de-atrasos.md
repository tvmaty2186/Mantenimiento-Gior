# ADR 074 – Avisos diarios de OT vencidas y de ropa o EPP para reponer

**Fecha:** 2026-12-13 · **Estado:** propuesta (en la rama `epp-reposicion`, cambia la base; la aplica el dueño)

## Contexto
El tablero muestra las OT vencidas y "Qué tiene cada técnico" la ropa y el EPP para reponer (ADR 072), pero hay que
entrar a mirar. Faltaban las "alertas de atrasadas" del plan (fase 4) y el aviso de RF-STK-09.

## Decisión
- Función `privado.avisar_atrasos(p_dia)` con pg_cron todos los días a las 8:33 de Argentina (`gior-atrasos`).
- **OT vencida:** las que vencieron ayer y siguen abiertas (nueva, asignada, en curso, pausada o devuelta) avisan a
  sus técnicos (`ot.vencida`) y a quien asigna OT en ese local (`ot.vencida_gestion`).
- **Ropa o EPP:** lo que se repone hoy (misma cuenta que `epp_tecnicos`, ahora en `privado.epp_vigente` sin control de
  permisos) avisa al técnico (`epp.reponer`) y a quien registra entregas (`epp.reponer_panol`).
- Sin columnas de "ya avisado": cada aviso depende de un día, así que sale una sola vez. Los cuatro tipos nuevos
  están en `packages/shared/src/avisos.ts` y se pueden apagar en Mis avisos.
- Migración `20261213000200_avisos_atrasos.sql`; prueba `supabase/tests/database/044_avisos_atrasos.sql`.

## Consecuencias
- (+) El técnico y la gestión se enteran sin entrar al panel (también por push, ADR 061).
- (−) Si el cron no corre un día, ese día no se avisa (no se recupera al siguiente).
- (−) La demo no corre tareas programadas: estos avisos solo se ven con la base real.
