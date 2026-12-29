# ADR 164 – Proveedores: a quién mandar cuando nuestros técnicos no lo pueden resolver

**Fecha:** 2026-12-29 · **Estado:** aceptada (pedido del dueño: "una base de datos de proveedores, con nombre, especialidad,
teléfono de contacto, y poder asignarles órdenes de trabajo cuando nuestros técnicos no pueden resolver"; "el coordinador o el
administrador tienen que tener una opción para habilitar ese proveedor para que lo pueda asignar el supervisor regional").

## Decisión
- **Lista de proveedores por empresa** (`proveedores`, `proveedor_especialidades`): nombre, teléfono, notas y una o más
  especialidades, que son las mismas áreas de los técnicos. No tienen usuario ni entran al sistema.
- **Se habilitan de a uno** (`para_supervisor`): quien asigna solo en sus locales (Supervisor regional) ve y asigna únicamente
  los habilitados. Ejemplo del dueño: solo destapaciones. Se eligió por proveedor y no por especialidad porque así lo pidió, y
  porque una misma especialidad puede tener proveedores caros y baratos.
- Permisos nuevos: `proveedores.administrar` (Administrador y Coordinador) y `proveedores.asignar` (los mismos en toda la
  empresa; Supervisor regional, en sus locales).
- **Un proveedor a la vez por OT** (`ot_proveedores`, con los anteriores guardados). Con proveedor, la OT nueva pasa a
  Asignada aunque no tenga técnico. Los técnicos asignados quedan (pueden acompañar). Cada cambio deja un comentario en la OT.
- Al que eligió coordinación y no está habilitado, el Supervisor regional no lo puede cambiar ni quitar.
- **Terminar:** como el proveedor no usa la app, quien lo asigna toca **Registrar que terminó** y cuenta qué hizo. La OT queda
  finalizada, para validar, sin exigir los formularios del técnico.
- Se lo contacta con **Llamar** y **WhatsApp** (mensaje empezado con el local y el trabajo). No se le manda nada solo.

## Consecuencias
- (+) Se sabe qué trabajos hizo cada proveedor y por qué se lo llamó.
- (−) No hay precios ni facturas del proveedor: si hace falta, va en otra decisión.
- Migraciones `20261229000100` y `20261229000200`; pruebas `101_proveedores.sql` y `e2e/proveedores.spec.ts`.
