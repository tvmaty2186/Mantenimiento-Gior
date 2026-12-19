# ADR 124 – Pruebas del panel rápidas: solo lo cambiado y diseño en paralelo

**Fecha:** 2026-12-19 · **Estado:** aceptada (pedido del dueño: "que las pruebas corran sobre los cambios así no
tardan tanto… avanzá con lo mejor").

## Contexto
Cada cambio corría las ~1200 pruebas del panel: ~20 minutos, 16 de ellos en `diseno.spec.ts`, que iba de a una
prueba. GitHub repetía lo mismo en un único trabajo.

## Decisión
- Playwright con dos grupos (`apps/web/playwright.config.ts`): **flujos** (de a uno: cambian la demo en memoria) y
  **diseno** (controles de diseño, `fullyParallel`, de a 4).
- `pnpm --filter @gior/web e2e:cambios` (`apps/web/scripts/e2e-cambios.mjs`): mira los archivos cambiados respecto de
  `origin/main` y corre solo las pruebas que visitan esas pantallas, sus controles de diseño y las pruebas
  modificadas; si cambió algo compartido, todo.
- `pnpm --filter @gior/web e2e`: todo, flujos y después diseño de a 4.
- CI: el trabajo del panel se reparte en dos que corren a la vez (flujos y diseño), y corre también al subir una rama
  `claude/**`: la tanda completa se hace una sola vez, en GitHub, antes de unir a `main` (no además en la sesión).
- Se arregló una prueba de Solicitudes que fallaba de a ratos (buscaba un texto que también estaba en la ayuda).

## Consecuencias
- (+) Arreglo común: ~1 minuto en vez de 20. Tanda completa: ~10 minutos. En GitHub, ~8.
- (−) `e2e:cambios` decide por la ruta de la pantalla: una prueba que llega a una pantalla sin escribir su ruta no se
  elige. Por eso la tanda completa sigue antes de unir a `main` y en GitHub.
