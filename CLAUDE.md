# CLAUDE.md – Mantenimiento Gior

Sistema de gestión de mantenimiento para locales gastronómicos: panel web, app de técnicos y portal de encargados.
**Antes de cambiar algo, leé la sección de `docs/` que corresponde** (índice en `docs/README.md`).

## Estructura

- `packages/shared` – catálogo de permisos (`src/permisos.ts`), validaciones y lógica compartida.
- `supabase/migrations` – migraciones SQL (única forma de cambiar la base).
- `supabase/tests/database` – pruebas pgTAP (seguridad, RLS, reglas).
- `supabase/tests/stub` – entorno mínimo de Supabase SOLO para pruebas locales/CI.
- `docs/` – documento de ingeniería; `docs/decisiones/` – ADRs.
- Próximamente: `apps/web` (Next.js), `apps/mobile` (Expo), `packages/ui` (sistema de diseño).

## Comandos

- `pnpm install` – dependencias.
- `pnpm typecheck` / `pnpm test` – tipos y pruebas unitarias.
- `pnpm test:db` – crea una base vacía, aplica todas las migraciones y corre pgTAP
  (requiere PostgreSQL 16 + pgTAP local; variables PGHOST/PGUSER/PGPASSWORD).
- `pnpm --filter @gior/shared gen:sql-permisos` – genera el SQL del catálogo de permisos.

## Reglas obligatorias

1. **Toda tabla nueva**: `empresa_id`, RLS activado, políticas con `privado.tiene_permiso(...)`, trigger de
   auditoría, columnas `version`/`creado_*`/`actualizado_*` si es editable, y **prueba pgTAP de aislamiento** en el mismo cambio.
2. **Permisos**: se agregan en `packages/shared/src/permisos.ts`; luego se genera una migración NUEVA
   `<fecha>_catalogo_permisos.sql` con el generador (una prueba verifica que coincidan).
3. **Nunca**: desactivar RLS, usar la clave `service_role` en código de cliente, editar migraciones ya publicadas,
   saltear o borrar pruebas para que CI pase.
4. **Evidencias inmutables** (auditoría, eventos, firmas, entregas, ubicaciones, movimientos): solo INSERT.
5. **Funciones `security definer`**: siempre con `set search_path = ''` y nombres calificados (`public.`, `privado.`).
6. **Textos de interfaz** en español rioplatense (voseo), cortos y dentro de los límites del doc 11.
7. **Interfaz**: respetar el doc 11 (botones en una línea, nada encimado, tablas estilo Excel, preferencias guardadas).
8. Documentar decisiones nuevas como ADR y actualizar `docs/` en el mismo cambio.

## Método de trabajo

Ver `docs/09-proceso-y-calidad.md` §8: gerente + constructores en ramas separadas + revisor distinto + CI como árbitro.
