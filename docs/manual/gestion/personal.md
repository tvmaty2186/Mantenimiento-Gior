# Personal

**Para qué sirve:** ver a todas las personas del grupo con su rol y los locales que tiene a cargo: técnicos,
jefes de área, encargados de suministros, administrativos, encargados de sucursal y coordinadores regionales.
**Quién la ve:** permiso `usuarios.ver` · **Cómo se llega:** Personal › Todo el personal (`/admin/personal`)

## Qué hay en la pantalla
| Elemento (texto exacto) | Tipo | Qué hace | Cuándo no aparece / está deshabilitado |
|---|---|---|---|
| Ayuda: "Todas las personas por rol: técnicos, jefes de área, suministros, administrativos, encargados y coordinadores regionales." | Texto | — | — |
| Invitar | Botón | Abre Invitar a una persona (mail, nombre, rol y locales) | Sin permiso `usuarios.invitar` |
| Todos (n) y un botón por rol con su cantidad (ej.: "Coordinador regional 1") | Filtros | Muestran solo las personas de ese rol; el elegido queda pintado | — |
| Tabla: Nombre, Email, Rol, Locales a cargo, Estado, Último ingreso | Tabla | El nombre abre la ficha de la persona (rol, locales, activar/desactivar) | — |
| Dados de baja (n) | Filtro | Muestra solo a quienes ya no pueden entrar | Si no hay nadie dado de baja |
| Invitaciones pendientes | Lista | Invitaciones que todavía no se aceptaron | Sin permiso `usuarios.invitar` o sin pendientes |

Es la única lista de personas: **Usuarios** dejó de estar en Configuración y su dirección (`/admin/usuarios`) lleva acá.
Estados: **Activo**, **No entró** (invitada, todavía no eligió contraseña), **Inactivo**. Sin mail se ve "Sin mail"; sin locales a cargo, "Todos los locales".

## Acciones
- **Ver un rol:** tocá el botón del rol (ej.: **Encargado de local**). Para volver a ver a todos, **Todos**.
- **Darle uno o varios locales a una persona** (encargado de sucursal: uno; coordinador regional: varios): tocá su
  nombre › **Locales a cargo** › elegí los locales › **Guardar cambios**.
- **Desde el local:** en la ficha del local, sección **Personal del local** (ver [Locales](locales.md)).

## Roles que trae el sistema
| Rol | Para quién |
|---|---|
| Gerente | Administración del sistema |
| Jefe de área | El jefe de área de mantenimiento: tickets, OT, agenda, técnicos |
| Técnico | Técnicos de mantenimiento (app) |
| Pañol / Suministro | Encargado de suministros: stock, herramientas y entregas |
| Compras | Recibe lo que no hay en stock |
| Administrativo | Ve toda la información, carga pedidos y exporta reportes |
| Encargado de local | Encargado de sucursal: pedidos y conformidades de su local (portal Mi local) |
| Coordinador regional | Pedidos, órdenes, preventivos y reportes de varios locales a su cargo (portal Mi local) |
| Solo lectura | Consulta sin cambiar nada |

Los nombres y permisos se cambian en Configuración › Roles y permisos ([Roles y permisos](roles.md)).
Para cargar mucha gente junta: Configuración › Importar › Personal (ver [Stock › Importar](stock.md)); quedan como invitaciones sin mandar.

## Datos demo
`supervisor@demo.gior` (Sergio Supervisor, Coordinador regional de Palermo y Belgrano) y `encargado@demo.gior`
(Elena Encargada, Encargado de local de Palermo); contraseña `demo1234`.
