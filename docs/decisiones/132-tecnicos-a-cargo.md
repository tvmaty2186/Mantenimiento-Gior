# ADR 132 – Técnicos a cargo del supervisor regional

**Fecha:** 2026-12-19 · **Estado:** aceptada (pedido del dueño: "¿cómo hago para asignarle técnicos a cargo a un
encargado regional?" y "si pongo un técnico a cargo, de base tiene los mismos locales que su coordinador regional;
después se podrá editar").

## Contexto
El rol **Supervisor regional** (ADR 088) solo tenía locales a cargo (`membresia_locales`). No había forma de decir qué
técnicos sigue cada supervisor: si un técnico suyo iba a un local que no era del supervisor, el supervisor no veía ese
trabajo.

## Decisión
- Tabla nueva `membresia_tecnicos` (empresa, membresía del supervisor, técnico). Solo se escribe desde el sistema:
  **Personal › ficha › Técnicos a cargo**, que guarda junto con el rol y los locales (`guardar_membresia` con
  `p_tecnicos`; sin pasarlo no se tocan). Pide `usuarios.editar` y persona de rol menor (ADR 116). No se elige a uno
  mismo ni a alguien que no es técnico activo de la empresa.
- El campo aparece en la ficha cuando el rol elegido tiene locales a cargo (supervisor) o si la persona ya tiene
  técnicos. Es la misma lista múltiple compacta del panel (ADR 126: hasta 5 etiquetas, si no 4 y **+N más**).
  En **Personal** la columna **Técnicos a cargo** aparece solo si alguien tiene técnicos (no ocupa lugar si no).
- **De arranque, el técnico toma los locales del supervisor:** al sumar un técnico, sus locales de trabajo
  (`tecnico_locales`) reciben los locales del supervisor (se suman a los que ya tenía, no se borra nada). Después se
  editan en **Técnicos › ficha**.
- Qué ve el supervisor (solo VER; ejecutar, asignar o validar siguen pidiendo el local o estar asignado):
  - OT donde está asignado alguno de sus técnicos, con todo lo de la OT (`privado.propietario_ot`).
  - Pedidos que hizo un técnico suyo o que están en una OT de sus técnicos.
  - El nombre y los equipos del local donde un técnico suyo tiene una OT (si no, la OT se vería sin local).
  - Sus técnicos en las listas de técnicos y como filas de la **Agenda**; el rol suma `agenda.ver` (locales asignados).
  - Reportes y tablero salen de lo que puede ver: se suman solos.
- Cómo: `privado.tiene_permiso` con alcance "locales asignados" acepta también como propietario a un técnico a cargo.
  El alcance "propio" (técnico) no cambia.

## Consecuencias
- (+) El supervisor sigue a su gente aunque trabaje fuera de sus locales, sin tocar los permisos de cada técnico.
- (+) Un técnico nuevo del supervisor queda listo para trabajar en sus locales.
- (−) Cambiar los locales del supervisor después no cambia los de sus técnicos (es solo de arranque).
- Pruebas: pgTAP `076_tecnicos_a_cargo.sql`; e2e `personal.spec.ts` ("al supervisor se le eligen técnicos a cargo").
- Manual: `gestion/usuarios.md`, `gestion/agenda.md` y NOVEDADES. Demo: Sergio Supervisor tiene a cargo a Tamara Técnica.
