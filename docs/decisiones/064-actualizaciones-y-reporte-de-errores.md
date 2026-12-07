# ADR 064 – Actualizaciones automáticas y reporte de errores en todos los sistemas

**Fecha:** 2026-12-07 · **Estado:** aceptada

## Contexto
El dueño pidió, para **todas las APK y sistemas**: actualizaciones automáticas, un botón **Buscar actualizaciones** y
un reporte de errores que suba los errores a un repositorio para evaluarlos y arreglarlos.

## Decisión
### Actualizaciones
- **Panel:** cada build lleva su versión (`NEXT_PUBLIC_GIOR_VERSION` = commit corto de Vercel, o `local-…`). El
  navegador pregunta `/api/version` (sin caché) cada 5 minutos y al volver a la pestaña. Si cambió: si la pestaña no se
  está mirando recarga sola; si se está usando, muestra "Hay una versión nueva…" con **Actualizar ahora** (nunca se
  recarga en medio de un formulario). Al pie de todas las pantallas: "Versión del sistema" y **Buscar actualizaciones**.
- **App:** `expo-updates` (EAS Update), `runtimeVersion` por versión de la app, canales `preview` y `production`
  (eas.json). Busca al abrir y al volver a la app (cada 30 minutos como mucho) y baja la actualización sola; se aplica
  al reabrir o con **Actualizar ahora**. En Mis OTs: **Buscar actualizaciones** y la versión. Lo que cambie código
  nativo necesita APK nueva (sube `version` en app.json); el resto llega solo con `eas update`.
### Reporte de errores
- Base: `errores_grupos` (uno por error distinto, por huella md5 de origen + mensaje sin números ni ids + primer
  renglón útil de la pila) y `errores_sistema` (cada caso; inmutable, se purgan a los 90 días con pg_cron
  `gior-purgar-errores`, como el GPS – regla 4). Solo el superadministrador ve y cambia estado/nota/issue (RLS con
  `privado.es_superadmin()`). Los grupos no tienen `empresa_id` porque son del sistema (no de una empresa); el caso
  guarda la empresa solo si quien reporta es miembro.
- `public.reportar_error(...)` (security definer, también `anon` para el servidor y la pantalla de ingreso): agrupa,
  cuenta siempre y reabre un error **Resuelto** que vuelve. Topes: 300 casos/min en total, 30/min por usuario,
  50/hora por grupo. Sin datos personales (sin parámetros de la URL).
- Panel: `ReporteErrores` (errores sin atrapar del navegador) → `POST /api/errores`; `error.tsx` y
  `global-error.tsx` ("Algo salió mal. Ya avisamos para que lo arreglen." + **Probar de nuevo**);
  `instrumentation.ts` `onRequestError` (origen "servidor", con la clave pública). Filtro en el cliente: cada error
  una vez por minuto y 20 por pantalla (`crearFiltroErrores`, `@gior/shared`).
- App: `ErrorBoundary` de Expo Router con la misma pantalla, manejador global de `ErrorUtils`; sin señal quedan
  guardados (hasta 20) y se mandan después.
- **A GitHub:** `scripts/produccion/errores_a_github.py` crea un issue por cada grupo **Nuevo** en
  `tvmaty2186/mantenimiento-gior` (privado) con la etiqueta `error-automatico`, guarda el número y lo pasa a
  **Revisando**; si un error con issue vuelve, comenta y reabre el issue. Lo corre Claude (tarea programada diaria o
  al empezar cada sesión) y después arregla los issues con su prueba.
- Pantalla **Configuración › Errores** (solo superadministrador): tabla y detalle con estado, issue, nota y últimos
  casos con el detalle técnico.
- Regla 14 del CLAUDE.md: todo sistema o APK nuevo trae actualizaciones automáticas, **Buscar actualizaciones** y
  reporte de errores a este circuito.

## Consecuencias
- (+) Los errores reales llegan solos al repositorio, agrupados y sin repetir.
- (+) Nadie se queda con una versión vieja del panel; la app recibe arreglos sin instalar otra APK.
- (−) EAS Update necesita el proyecto de Expo creado (bitácora §10 paso 5): hasta entonces la app dice "Esta versión
  no se actualiza sola. Instalá la última APK."
- (−) `anon` puede llamar a `reportar_error`: limitado por los topes y sin poder leer nada.
- Pruebas: `supabase/tests/database/040_reporte_errores.sql`, `packages/shared/test/errores.test.ts`,
  `apps/mobile/src/utils/reporte-errores.test.ts`, `apps/web/e2e/errores.spec.ts` y diseño de las dos pantallas.
