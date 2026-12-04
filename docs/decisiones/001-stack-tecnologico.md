# ADR 001 – Stack tecnológico

**Estado:** Aceptada · **Fecha:** 2026-12-04

## Contexto
Producto nuevo, robusto y seguro, mantenido principalmente con Claude Code, con presupuesto inicial acotado
y poco interés en administrar servidores.

## Decisión
TypeScript en todo el sistema. Panel y portal en **Next.js** desplegado en **Vercel**. Backend en **Supabase**
(PostgreSQL, Auth, Storage, Edge Functions, Realtime, Cron). Monorepo con pnpm + Turborepo.

## Alternativas consideradas
- Backend propio (NestJS + PostgreSQL + S3): más control, pero más infraestructura que mantener y más costo inicial.
- Firebase: buena experiencia móvil, pero base NoSQL menos adecuada para datos relacionales, reportes y permisos por filas.

## Consecuencias
- (+) Arranque rápido y barato; seguridad por filas nativa de PostgreSQL; ecosistema muy documentado.
- (+) Se puede migrar a PostgreSQL propio en el futuro (es PostgreSQL estándar).
- (−) Dependencia de proveedores (mitigada por usar tecnologías estándar).
