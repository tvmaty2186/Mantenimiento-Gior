# ADR 078 – Aviso de herramientas a cargo al desactivar a una persona

**Fecha:** 2026-12-13 · **Estado:** aceptada (pendiente anotado en la bitácora: "aviso al desactivar un técnico que tiene cosas a cargo")

## Contexto
Si se desactiva a un técnico que todavía tiene herramientas prestadas o asignadas, nadie se entera y la herramienta
queda "a cargo" de alguien que ya no entra al sistema.

## Decisión
- En la ficha de la persona (`/admin/usuarios/<id>`), quien ve herramientas (`herramientas.ver` o
  `herramientas.administrar`) ve un aviso amarillo si la persona tiene herramientas a cargo:
  - activa: "Tiene N herramienta(s) a cargo. Pedí que las devuelva antes de desactivarlo.";
  - ya desactivada: "Está desactivado y sigue con N herramienta(s) a cargo.".
- El aviso enlaza a **Qué tiene cada uno** (`/admin/herramientas/a-cargo`). Se usa `Repositorio.aCargo`, que ya existía.
- Solo avisa: no impide desactivar (puede haber renuncias o urgencias). Sin migraciones.

## Consecuencias
- (+) Se ve el problema en el lugar donde se toma la decisión.
- (−) No cubre la ropa y EPP entregados (eso es del técnico; no se devuelve).
- Pruebas: `e2e/usuarios.spec.ts` ("avisa que el técnico tiene herramientas a cargo antes de desactivarlo").
