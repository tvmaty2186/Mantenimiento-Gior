# ADR 116 – Jerarquía de roles: cada uno gestiona a los de rol menor

**Fecha:** 2026-12-18 · **Estado:** aceptada (pedido del dueño: "Los coordinadores sí pueden gestionar usuarios y
roles menores que ellos").

## Contexto
Organigrama de Gior: gerente (Administrador), jefe y coordinador (Coordinador), encargados de grupo (Supervisor
regional) y técnicos. Los coordinadores tienen que dar de alta, cambiar y dar de baja a supervisores y técnicos, pero
no a otro coordinador ni al gerente. Hasta ahora la única regla era "nadie da un rol con más permisos que los propios":
con los permisos de usuarios, un coordinador podía darle su mismo rol a cualquiera, y desactivar, cambiar el rol, los
locales, el legajo o la contraseña de un administrador (no se miraba el rol de la persona cambiada).
Además, cambiar el rol de alguien desde el panel fallaba con "permission denied": `guardar_membresia` no es
`security definer` y el rol `authenticated` no podía ejecutar `privado.validar_rol_y_locales`.

## Decisión
- `privado.rol_menor(rol, empresa)` (migración `20261219000400_jerarquia_roles.sql`): un rol es menor que el de quien
  está conectado si no tiene ningún permiso que esa persona no tenga **y** le falta al menos uno de los suyos (o lo
  tiene con menos alcance). Quien administra roles de toda la empresa (`roles.administrar`, el Administrador) y el
  superadministrador siguen como antes: pueden dar su mismo rol y gestionar a otros administradores.
- Se exige rol menor para: la lista de roles que se pueden dar (`roles_asignables`), invitar y cambiar el rol
  (`validar_rol_y_locales`), cambiar rol o activo de una membresía (disparador, sirve también para el UPDATE directo),
  cambiar sus locales (políticas de `membresia_locales`), cancelar una invitación, enlace para clave nueva o
  contraseña nueva (`email_para_reenviar`, que usa la Edge Function `invitar`) y editar el legajo de otra persona.
- `usuarios_empresa` suma `gestionable`: el panel muestra a los de tu mismo nivel o mayor **solo para ver** (aviso
  "Es de tu mismo nivel o de uno mayor: solo lo podés ver.", sin Guardar, enlace, contraseña ni tacho en la tabla).
- Se da `execute` de `privado.validar_rol_y_locales` a `authenticated` (arregla el cambio de rol desde el panel).
- Las plantillas de roles no cambian. En Gior (dato, no migración) el rol **Coordinador** suma `usuarios.invitar`,
  `usuarios.editar`, `usuarios.desactivar`, `tickets.crear`, `tickets.firmar_conformidad` y `solicitudes.crear`, para
  poder dar Supervisor regional, Técnico, Encargado de local, Pañol y Compras. Administrativo y Solo lectura siguen
  siendo del administrador (ven auditoría y roles).
- Editar los permisos de los roles (`roles.administrar`) sigue siendo solo del administrador.

## Consecuencias
- (+) Cada nivel gestiona a los de abajo sin poder tocar a sus pares ni a sus jefes.
- (−) Un rol nuevo con los mismos permisos que el del coordinador no lo puede dar: tiene que faltarle algo.
- Pruebas: `supabase/tests/database/067_jerarquia_roles.sql`, `apps/web/e2e/usuarios.spec.ts`.
