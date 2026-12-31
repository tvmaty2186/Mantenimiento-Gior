# CLAUDE.md – Mantenimiento Gior

Sistema de gestión de mantenimiento para locales gastronómicos: panel web, app de técnicos y portal de encargados.
**Antes de cambiar algo, leé la sección de `docs/` que corresponde** (índice en `docs/README.md`).
Dónde está alojado cada cosa (Supabase, Vercel, cuentas): `docs/BITACORA.md` – mantenerla al día.
**Al terminar cada parte, sin que lo pidan:** actualizar en la bitácora §10 (estado y fecha del encabezado) y
una línea en §11 (historial), en el mismo commit que se une a `main`.

## Estructura

- `packages/shared` – catálogo de permisos (`src/permisos.ts`), validaciones y lógica compartida.
  Formularios dinámicos: `src/formularios.ts` es la ÚNICA fuente de reglas (tipos de campo, condiciones,
  validación de definiciones y respuestas) para panel, app y servidor (ADR 013).
- `supabase/migrations` – migraciones SQL (única forma de cambiar la base).
- `supabase/tests/database` – pruebas pgTAP (seguridad, RLS, reglas).
- `supabase/tests/stub` – entorno mínimo de Supabase SOLO para pruebas locales/CI.
- `packages/ui` – sistema de diseño (tokens, `Boton`, `Campo`, `TablaDatos`...) y textos en `src/textos/es-AR.ts`.
- `apps/web` – panel (Next.js 16, App Router; `src/proxy.ts` hace de middleware). Datos solo vía `src/lib/datos`
  (`Repositorio`: carpeta `supabase/` real, `demo/` en memoria, un archivo por tema – ADR 011 y 196). Pruebas de punta a punta en `apps/web/e2e`.
- `docs/` – documento de ingeniería; `docs/decisiones/` – ADRs.
- `docs/manual/` – manual técnico de usuario por perfil (fuente de los videos tutoriales – doc 13).
- `apps/mobile` – app de técnicos (Expo SDK 58, Expo Router – ADR 054). Rutas solo en `src/app/`; datos vía
  `src/lib/datos.ts` con la sesión del técnico (RLS). Textos de `@gior/ui/textos`. Instalar paquetes con `npx expo install`.

## Comandos

- `pnpm install` – dependencias.
- `pnpm lint` – revisor de código (ADR 186). `pnpm typecheck` / `pnpm test` – tipos y pruebas unitarias.
- `pnpm test:db` – crea una base vacía, aplica todas las migraciones y corre pgTAP
  (requiere PostgreSQL 16 + pgTAP local; variables PGHOST/PGUSER/PGPASSWORD).
- `pnpm --filter @gior/shared gen:sql-permisos` – genera el SQL del catálogo de permisos.
- Panel en modo demo (sin Supabase): `GIOR_MODO_DEMO=1 pnpm --filter @gior/web build` y luego
  `GIOR_MODO_DEMO=1 pnpm --filter @gior/web start`. Usuarios: `admin@demo.gior`, `coordinador@demo.gior`,
  `tecnico@demo.gior`, `tecnico2@demo.gior`, `encargado@demo.gior` (solo el local Palermo), `supervisor@demo.gior` (Coordinador regional de Palermo y Belgrano), contraseña `demo1234`.
  Datos nuevos del panel: agregarlos a la interfaz `Repositorio` y a sus DOS implementaciones (demo y Supabase).
- `pnpm --filter @gior/web e2e:cambios` – mientras se trabaja: solo las e2e de lo cambiado (~1 min; doc 09 §2.1).
- `pnpm --filter @gior/web e2e` – todas: flujos y controles de diseño (doc 11 §13) con Playwright, después del build demo (~11 min).
  **Antes de unir a `main`** no hace falta correrla acá: se sube la rama, GitHub corre lo que corresponde a lo cambiado
  y se une con ese CI en verde. Todas las noches GitHub corre todo (doc 09 §2.1).
  En este contenedor: `PW_CHROMIUM_PATH=/opt/pw-browsers/chromium`.
- App de técnicos (`apps/mobile`): `pnpm --filter @gior/mobile typecheck` / `test`; compilar con
  `npx expo export --platform android` (o `web`) dentro de `apps/mobile`. Conexión: `apps/mobile/.env` (ver `.env.example`).
- Base de producción: `python3 scripts/produccion/aplicar_migraciones.py` (después de `pnpm test:db` en verde) y
  `scripts/produccion/consulta.py` para mirar datos. Ver `docs/BITACORA.md` §7 y §10 (dónde quedó el trabajo).

## Reglas obligatorias

1. **Toda tabla nueva**: `empresa_id`, RLS activado, políticas con `privado.tiene_permiso(...)`
   (las de lectura, con `privado.empresas_con(...)` y las demás del ADR 176), trigger de
   auditoría, columnas `version`/`creado_*`/`actualizado_*` si es editable, y **prueba pgTAP de aislamiento** en el mismo cambio.
2. **Permisos**: se agregan en `packages/shared/src/permisos.ts`; luego se genera una migración NUEVA
   `<fecha>_catalogo_permisos.sql` con el generador (una prueba verifica que coincidan).
3. **Nunca**: desactivar RLS, usar la clave `service_role` en código de cliente, editar migraciones ya publicadas,
   saltear o borrar pruebas para que CI pase.
4. **Evidencias inmutables** (auditoría, eventos, firmas, entregas, ubicaciones, movimientos): solo INSERT.
   Única excepción: las posiciones del GPS se borran solas a los 15 días (ADR 047).
5. **Funciones `security definer`**: siempre con `set search_path = ''` y nombres calificados (`public.`, `privado.`).
6. **Textos de interfaz** en español rioplatense (voseo), cortos y dentro de los límites del doc 11. **Fechas siempre dd/mm/aaaa y hora de 24 h**
   (`@gior/shared` `fechas.ts`, ADR 082), nunca `toLocaleDateString`/`dateStyle` ni un `<input type="date">` suelto.
7. **Interfaz**: respetar el doc 11 (botones en una línea, nada encimado, tablas estilo Excel, preferencias guardadas,
   a pantalla completa usar todo el ancho, sin `max-w-*` en el contenedor de la página – ADR 026).
8. Documentar decisiones nuevas como ADR y actualizar `docs/` en el mismo cambio.
9. **Contraseñas**: siempre con botón para verla (ojo). Usar `Entrada type="password"` o `EntradaContrasena` de
   `@gior/ui`, nunca un `<input type="password">` suelto. Lo mismo en la app móvil (doc 11 §4.2).
10. **Pantalla nueva del panel**: agregarla a `apps/web/e2e/diseno.spec.ts` (controles de diseño en todos los anchos).
11. Nunca exportar valores que no sean componentes desde archivos `'use client'` si los usa el servidor
    (el servidor recibe una referencia, no el valor; ver `src/componentes/menu.ts`).
12. **Manual de usuario** (ADR 031, doc 13): toda pantalla, botón, campo, estado o mensaje nuevo o modificado
    actualiza su ficha en `docs/manual/` (cada botón explicado, acciones paso a paso, textos exactos) y una línea
    en `docs/manual/NOVEDADES.md`, en el mismo cambio. Datos demo en todos los estados y capturas por paso:
    ver doc 13 § 4 (lo necesita el equipo de videos tutoriales).
13. **Unir a `main`:** cuando el trabajo esté terminado, Claude lo une a `main` sin preguntar, con las pruebas que
     correspondan en verde y resolviendo los conflictos (incluida la numeración de los ADR) con lo que ya esté en `main`.
14. **Todo sistema y toda APK** (ADR 064): actualizaciones automáticas, botón **Buscar actualizaciones** y reporte de
    errores a `public.reportar_error` (de ahí a issues de GitHub con `scripts/produccion/errores_a_github.py`).
    Al empezar a trabajar, correr ese script y arreglar los issues `error-automatico` abiertos.
15. **Enlaces del panel:** `import Link from '@/componentes/Enlace'`, nunca `next/link` directo (sin precarga – ADR 101).

## Método de trabajo

Ver `docs/09-proceso-y-calidad.md` §8: gerente + constructores en ramas separadas + revisor distinto + CI como árbitro.
