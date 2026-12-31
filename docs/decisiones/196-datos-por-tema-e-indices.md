# ADR 196 – Acceso a datos por tema e índices de relaciones

**Fecha:** 2026-12-31 · **Estado:** aceptada

## Contexto
Últimos dos puntos de la auditoría técnica del 30/12. Los archivos del acceso a datos del panel (`supabase.ts`, 4.042
líneas, y `demo.ts`, 7.628) eran difíciles de leer y de cambiar entre dos sesiones a la vez. Y en la base había 127
relaciones sin índice propio.

## Decisión
**Un archivo por tema** en `apps/web/src/lib/datos/supabase/` y `apps/web/src/lib/datos/demo/`, con los mismos nombres en los
dos (`herramientas.ts`, `tickets.ts`, `ordenes.ts`…).
- `index.ts` junta los temas en `repositorioSupabase` y `repositorioDemo`: las pantallas no cambian. Si a uno le falta un
  método de `Repositorio`, TypeScript avisa ahí.
- Lo que usa un solo tema queda en su archivo. Lo compartido: `supabase/comun.ts`; en la demo, `apoyo/` (permisos, avisos,
  nombres…), `inicial/` (datos de prueba), `tipos.ts` y `estado.ts` (una sola memoria para todos).
- El código se movió con un programa, sin reescribirlo, y se comparó línea por línea con el original.

**Seis índices, no 127.** Se agregan solo los de búsquedas que existen, en tablas que crecen todos los días. Medido en la
base local con datos simulados (200.000 movimientos de stock, 60.000 pedidos, 40.000 cierres):

| Búsqueda | Antes | Después |
|---|---|---|
| Saldo de un artículo en un depósito | 1,7 ms | 0,1 ms |
| Materiales de una OT | 32,8 ms | 0,04 ms |
| Pedidos de una OT | 12,7 ms | 0,02 ms |
| Pedidos de una persona | 1,0 ms | 0,2 ms |
| Reservado para un renglón | 7,1 ms | 0,03 ms |
| Cierres de un técnico | 3,5 ms | 0,7 ms |

## Consecuencias
- Un método nuevo va en el archivo de su tema, en las dos carpetas.
- Con los datos de hoy no se nota diferencia: es para cuando haya volumen.
- El resto de las relaciones queda sin índice a propósito: son datos de quién hizo algo, tablas chicas o relaciones que ya
  cubre un índice por empresa. Cada índice de más hace más lento cada guardado. El aviso de Supabase va a seguir.
- Migración `20261231004000_indices_de_relaciones.sql`. Prueba: pgTAP 115.
