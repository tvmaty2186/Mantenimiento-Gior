# Proveedores

**Para qué sirve:** tener a mano a quién llamar cuando nuestros técnicos no lo pueden resolver, y decidir cuáles puede asignar el supervisor regional (ADR 164).
**Quién la ve:** permiso `proveedores.administrar` (Administrador y Coordinador) · **Cómo se llega:** Personal › **Proveedores** (`/admin/proveedores`)

Ayuda: "A quién llamar cuando nuestros técnicos no lo pueden resolver. Se asignan desde cada OT."

## Qué hay en la pantalla
| Elemento (texto exacto) | Tipo | Qué hace |
|---|---|---|
| **Agregar proveedor** | Botón | Ventana con **Nombre**, **Especialidades** (una o varias), **Teléfono**, **Notas (opcional)** y **Lo puede asignar el supervisor regional** |
| Tarjeta de cada proveedor | Tarjeta | Nombre, especialidades, teléfono y notas |
| **Habilitado para el supervisor** / **Solo coordinación** / **Inactivo** | Insignia | Quién lo puede asignar, o que ya no se usa |
| **Llamar** · **WhatsApp** | Botones | Llama o abre la conversación. No están si está inactivo |
| **Editar** | Botón | Cambia los datos, lo habilita o destilda **Activo** |

## Acciones
### Agregar un proveedor
1. Tocá **Agregar proveedor**.
2. Completá **Nombre** (`Destapes del Sur`), **Especialidades** y **Teléfono**.
3. Si el supervisor regional lo puede contratar, tildá **Lo puede asignar el supervisor regional**.
4. Tocá **Guardar proveedor**.
**Resultado:** aparece su tarjeta y ya se puede elegir en las OT.
**Captura:** `gestion/proveedores/agregar`

### Que el supervisor regional solo pueda contratar destapaciones
1. En cada proveedor de destapaciones, tocá **Editar** y tildá **Lo puede asignar el supervisor regional**.
2. En los demás, dejalo sin tildar: dicen **Solo coordinación**.
**Resultado:** en sus OT, el supervisor regional ve únicamente los habilitados.
**Captura:** `gestion/proveedores/habilitar`

## Mensajes posibles
| Mensaje | Cuándo |
|---|---|
| Ya hay un proveedor con ese nombre. | Nombre repetido |
| Elegí al menos una especialidad. | Sin especialidad |
| Escribí el teléfono, con código de área. | Teléfono vacío o muy corto |

## Datos demo
Destapes del Sur (habilitado para el supervisor), Frío Norte Service (solo coordinación) y Rubén Paz Gasista (inactivo).
Para asignarlos a una OT, ver [Asignar técnicos o un proveedor](asignar-tecnicos.md).
