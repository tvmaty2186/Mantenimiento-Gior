# Vehículos

**Para qué sirve:** la lista de vehículos de la empresa. Quién lleva cada uno se elige cada día (ADR 155).
**Quién la ve:** permiso `vehiculos.administrar` (Administrador y Coordinador) · **Cómo se llega:** Personal › **Vehículos**, o el botón **Vehículos** de Cuadrillas en vivo (`/admin/vehiculos`)

Ayuda: "Los vehículos rotan: quién lleva cada uno se elige cada día en Cuadrillas."

## Qué hay en la pantalla
| Elemento (texto exacto) | Tipo | Qué hace |
|---|---|---|
| **Nombre** | Campo obligatorio | Como le dicen: `Kangoo 1` |
| **Patente** | Campo opcional | Se guarda en mayúsculas y sin espacios: `AB123CD`. Error: "Revisá la patente: AB123CD o ABC123." |
| **Marca y modelo** | Campo opcional | `Renault Kangoo` |
| **Agregar vehículo** | Botón | Lo suma a la lista: "Vehículo guardado." |
| Lista | Renglones | Cada vehículo con "Lo tiene Cuadrilla 1", **Libre** o **Inactivo** |
| **Editar** | Botón | Cambia los datos o destilda **Activo**; se guarda con **Guardar vehículo** |

## Acciones
### Cargar un vehículo
1. Escribí el nombre y la patente.
2. Tocá **Agregar vehículo**.
**Captura:** `gestion/vehiculos/agregar`

### Dejar de usar un vehículo
1. Tocá **Editar**, destildá **Activo** y **Guardar vehículo**.
**Resultado:** ya no se ofrece para elegir. Su historia queda.
**Captura:** `gestion/vehiculos/inactivo`

## Datos demo
Kangoo 1 (la tiene la Cuadrilla 1), Partner 2 (libre) y Kangoo 3 (inactiva).
