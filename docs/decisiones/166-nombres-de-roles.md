# ADR 166 – Los roles cambian de nombre y ninguna función depende de cómo se llaman

**Fecha:** 2026-12-29 · **Estado:** aceptada (pedido del dueño: "quiero cambiar el nombre de los roles, pero solo el nombre, no las
funciones").

| Antes | Ahora | `roles.clave` |
|---|---|---|
| Administrador | **Gerente** | `administrador` |
| Coordinador | **Jefe de área** | `coordinador` |
| Supervisor regional | **Coordinador regional** | `supervisor_regional` |

Los demás (Técnico, Encargado de local, Pañol / Suministro, Compras, Administrativo, Solo lectura) siguen igual.
**Ojo al leer decisiones anteriores:** "Coordinador" a secas es hoy el Jefe de área, no el Coordinador regional.

## Decisión
- Se renombran las plantillas y los roles copiados de ellas; personas y permisos no cambian.
- `roles.clave` (solo en plantillas) identifica al rol. `privado.rol_base(rol)` devuelve la clave de su plantilla y reemplaza a las
  comparaciones por nombre (referentes del local, WhatsApp del pedido, alta de empresas). El próximo cambio de nombre es solo un dato.
- Las migraciones nuevas buscan plantillas por `clave`, no por nombre.
- En pantalla ya no se dice "coordinación": se dice "el jefe de área", para no confundir con el Coordinador regional.
- **En Gior, el Jefe de área tiene por ahora los mismos permisos que el Gerente** (pedido del dueño, 29/12). Es configuración de la
  empresa en producción, no de la plantilla: se cambia en Roles y permisos.

## Consecuencias
- Las decisiones, la bitácora y las novedades viejas conservan los nombres de su momento.
- Migración `20261229000400`; prueba `103_nombres_de_roles.sql`.
