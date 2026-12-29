# ADR 165 – El Supervisor regional asigna las OT de sus locales

**Fecha:** 2026-12-29 · **Estado:** aceptada (pedido del dueño: "el coordinador puede generar una OT, asignarla a un local;
inmediatamente le aparece al supervisor regional y él puede asignar un técnico o un proveedor; también puede hacerlo el
coordinador o puede dejarlo para que lo haga el supervisor regional").

## Decisión
- El Supervisor regional tiene `ordenes.asignar` con alcance `locales_asignados`: asigna en sus locales, **solo a sus técnicos a
  cargo o a él mismo** (ADR 132), o a un proveedor habilitado (ADR 164). Los que puso coordinación se ven, pero no los saca.
- **Nueva OT: el técnico pasa a ser opcional** (cambia ADR 133). Sin técnico, la OT queda Nueva y dice que la asigne quien la
  creó o el supervisor regional. Con despacho automático la sigue asignando el sistema.
- Aviso nuevo `ot.para_asignar` al crearse la OT ("OT nueva en Palermo: …"), en **Para hacer**. Reemplaza para esas personas a
  `local.ot_nueva` y `local.urgencia`, así no llegan dos. Si es urgente con despacho manual ya reciben `ot.inmediata`.
- En la lista de OT, "Hay N OT para asignar" con acceso directo, y la insignia **Sin asignar**.
- En la app se ve el proveedor y, a quien puede asignar, **Asignar en el panel**.

## Consecuencias
- (+) Coordinación carga y suelta: no hace falta saber quién está libre en cada zona.
- (−) Una OT puede quedar sin nadie si ninguno la toma: por eso el contador está a la vista también para coordinación.
- Si el local no tiene supervisor regional, no le llega a nadie más: la asigna coordinación.
- Migración `20261229000300`; pruebas `102_asigna_el_supervisor.sql` y `e2e/proveedores.spec.ts`.
