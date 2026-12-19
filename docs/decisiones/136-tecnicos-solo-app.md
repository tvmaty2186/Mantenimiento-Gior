# ADR 136 – Los técnicos solo entran a la app

**Fecha:** 2026-12-19 · **Estado:** aceptada · **Completa:** ADR 054 (app de técnicos) y ADR 134.

Pedido del dueño (19/12): "Los técnicos solo deben poder ingresar a la app, no al sistema ni al portal."

## Decisión
- **Quién es técnico para esto** (`usaSoloApp` en `apps/web/src/lib/portal.ts`): ejecuta OT solo propias
  (`ordenes.ejecutar` con alcance propio) y ve solo sus OT, y no gestiona pedidos, no crea OT ni administra roles.
  El supervisor regional (ejecuta en sus locales y hace recorridas, ADR 114), el coordinador, el administrador y el
  superadministrador siguen entrando al panel.
- Si un técnico abre el panel (`/admin`), el portal (`/local`) o el inicio (`/`), va a **`/solo-app` – Entrá desde la
  app**: un texto corto, **Bajar la app** (`/app`, ADR 123) y **Salir** (`lib/solo-app.ts`, en los layouts).
- Las rutas de servidor (por ejemplo `/admin/archivos/<id>` y `/c/<código>` de la credencial) no pasan por los layouts y
  siguen andando. Los datos los sigue cuidando RLS.
- **Modo demo y pruebas:** muchas pruebas de punta a punta entran como técnico en la web para recorrer las reglas de
  sus pantallas (entregas, auditorías, OT). En modo demo, con la cookie `gior_pruebas_tecnico_web` (la pone
  `e2e/ayudas.ts`), el técnico sigue entrando. En producción esa cookie no hace nada (`modoDemo()` es falso). La
  prueba `flujos.spec.ts` entra sin la cookie y comprueba que va a Entrá desde la app.

## Consecuencias
- El técnico ve una sola herramienta: la app.
- Las pantallas web del técnico quedan solo para las pruebas; más adelante se pueden sacar.
- Pruebas: `portal.test.ts` (`usaSoloApp`), `e2e/flujos.spec.ts`, `e2e/diseno.spec.ts` (`/solo-app`).
