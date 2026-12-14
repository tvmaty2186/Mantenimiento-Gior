# ADR 086 – "+ Nuevo …" en todas las listas de cosas que se pueden crear

**Fecha:** 2026-12-14 · **Estado:** aceptada (pedido del dueño: "en las listas que no tengan el campo necesario debe
estar la opción de agregarlo directamente desde la lista, por ejemplo materiales, dónde se guarda").

## Contexto
El ADR 058 definió el "+ Crear …" al final de las listas, pero se había puesto solo en algunas (especialidades,
equipos, sitios de retiro). En el resto (dónde se guarda una herramienta, artículos de un movimiento, depósitos,
locales, roles, personas) había que salir de la planilla, crear el dato en su pantalla y volver a empezar.

## Decisión
- Toda lista desplegable de algo que se puede crear lleva al final **"+ Nuevo …"**, solo si el usuario tiene el
  permiso de crearlo. Abre una **ventana encima** con los datos mínimos; al crear, lo nuevo **queda elegido** y lo
  ya cargado en la planilla no se pierde.

| Lista | Botón | Datos de la ventana | Permiso |
|---|---|---|---|
| Depósito (dónde se guarda, sale del depósito, destino) | Nuevo depósito | Nombre, tipo | `articulos.administrar` |
| Artículo (movimientos, entregas, solicitudes) | Nuevo artículo | Código, nombre, categoría, unidad | `articulos.administrar` |
| Local (equipos, traslados, solicitudes, documentos, tickets, perfiles, usuarios) | Nuevo local | Nombre, marca, dirección | `locales.crear` |
| Especialidad / área (equipos, formularios, OT, turnos, tickets) | Nueva especialidad | Nombre | `configuracion.administrar` |
| Rol (usuarios) | Nuevo rol | Nombre, descripción | `roles.administrar` |
| Persona (técnico de entregas, herramientas, OT, turnos, solicitudes, depósito móvil) | Invitar a una persona | Email, nombre, rol | `usuarios.invitar` |

- **Formulario** (plan preventivo nuevo y OT nueva): **+ Nuevo formulario** abre la planilla completa del
  formulario (necesita preguntas); al publicarlo, **Volver a la planilla** vuelve con lo cargado y el formulario elegido
  (parámetro `formularioNuevo`).
- La persona invitada no queda elegida: aparece en las listas cuando entra por primera vez (se avisa en la ventana).
- Las listas de valores fijos (estado, tipo, prioridad, categoría) no llevan "+ Nuevo".
- **Código:** `componentes/crear/` – acciones en `app/admin/crear-rapido/acciones.ts`, permisos del usuario en el
  cliente con `PermisosCliente` (en el layout del panel), `useCrear` (ventana en un portal, fuera del formulario)
  y `DesplegableConAlta` / `ElegirConAlta` (una línea por lista). Los `Selector` de cosas creables pasaron a
  `Desplegable` (con buscador).

## Consecuencias
- Pruebas: `e2e/crear-desde-lista.spec.ts` (depósito desde una herramienta, artículo desde un movimiento).
- Manual: fichas de cada pantalla con lista y `NOVEDADES.md`.
