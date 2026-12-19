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
  `claude/**`, antes de unir a `main` (no además en la sesión). Un primer trabajo, "Qué cambió", decide qué corre:
  documentos solos, nada; código, tipos y unitarias; `supabase/`, pgTAP; panel, las e2e que elige `e2e:cambios`
  (todas si cambió algo compartido o un workflow). Al unir a `main`, si ese commit ya pasó en su rama, no se repite.
- Todas las noches corre todo (y a mano con *Run workflow*), por si la selección dejó algo afuera.
- Se arregló una prueba de Solicitudes que fallaba de a ratos (buscaba un texto que también estaba en la ayuda).

## Consecuencias
- (+) Arreglo común: ~1 minuto en vez de 20. Tanda completa: ~10 minutos. En GitHub, ~8.
- (−) `e2e:cambios` decide por la ruta de la pantalla: una prueba que llega a una pantalla sin escribir su ruta no se
  elige. Por eso GitHub corre todo cada noche.
