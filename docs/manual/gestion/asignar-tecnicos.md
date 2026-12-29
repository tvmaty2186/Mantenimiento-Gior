# Asignar técnicos o un proveedor a una OT

**Para qué sirve:** elegir quién hace la OT, viendo primero a los que mejor corresponden.
**Quién la ve:** permiso `ordenes.asignar` (el jefe de área; coordinador regional en sus locales), con la OT sin terminar ·
**Cómo se llega:** Operación › Órdenes de trabajo › la OT › sección **Técnicos asignados** (si la OT no tiene técnico, la sección está arriba de todo, antes de **Cancelar OT**)

## Qué hay en la sección
| Elemento (texto exacto) | Tipo | Qué hace | Cuándo no aparece |
|---|---|---|---|
| Técnicos | Lista desplegable de opción múltiple | Al tocarla se abre con **Buscar**, y los técnicos en dos grupos: **Sugeridos** y **Otros** | — |
| Sugeridos | Grupo de la lista | Tienen la especialidad (área) de la OT, atienden ese local y están de turno en el momento de la OT | Si nadie cumple todo |
| Sugeridos: nadie cumple todo. Elegí de Otros. | Aviso arriba de la lista | Nadie tiene la especialidad, atiende el local y está de turno | Si hay sugeridos |
| Otros | Grupo de la lista | Los demás. Debajo del nombre, en gris, el motivo | Si todos cumplen |
| Motivos (texto gris) | Texto | "No tiene (área)", "No atiende este local", "No está de turno", "De vacaciones", "De licencia", "De franco" y "N OT abiertas" | — |
| Etiquetas con ✕ | Etiquetas | Los técnicos elegidos; la ✕ los saca | Sin elegidos |
| "… hoy está en cuadrilla con …" y **Sumar a la OT** | Aviso y botón | Suma al compañero de cuadrilla de un toque (ADR 154) | Sin `cuadrillas.gestionar` o si la OT es de otro día |
| Técnico principal | Lista | Quién es el responsable | Con un solo técnico elegido |
| Guardando la asignación… | Texto | Aparece mientras se guarda; se guarda solo al elegir | Sin cambios |

| También van, asignados por el jefe de área: … | Texto | Los que puso el jefe de área: el coordinador regional no los saca | Para el jefe de área |

### Sección Proveedor (ADR 164)
Está al lado de los técnicos, para quien tiene `proveedores.asignar`.
| Elemento (texto exacto) | Tipo | Qué hace |
|---|---|---|
| **Proveedor** | Lista desplegable | Primero los de la especialidad de la OT. El coordinador regional ve solo los habilitados |
| **Por qué va un proveedor (opcional)** | Campo | Queda en los comentarios de la OT |
| **Asignar proveedor** | Botón | La OT pasa a "Asignada", aunque no tenga técnico |
| **Llamar** · **WhatsApp** | Botones | WhatsApp abre el mensaje empezado con el local y el trabajo |
| **Trabajo terminado** | Botón | Pide **Qué hizo** y deja la OT para validar |
| **Cambiar proveedor** · **Quitar proveedor** | Botones | No están si lo eligió el jefe de área y no está habilitado para el coordinador regional |

Notas:
- El coordinador regional ve en **Técnicos** solo a sus técnicos a cargo y a él mismo (ADR 165).
- "De turno" se mira para la fecha programada de la OT (o ahora, si no tiene). Si la empresa no carga turnos, no cuenta.
- Las **OT abiertas** se muestran a todos y los menos cargados van primero, pero no sacan a nadie de Sugeridos.
- Elegir de **Otros** está permitido y no pide confirmación (ej.: el de la especialidad no está disponible).

## Acciones
### Asignar
1. Tocá **Técnicos**.
2. Tildá uno o varios (primero mirá **Sugeridos**; si hace falta, elegí de **Otros** mirando el motivo).
3. Cerrá la lista tocando afuera (o Escape). Si elegiste más de uno, elegí el **Técnico principal**.
4. No hay que tocar nada más: se guarda solo al elegir (aparece "Guardando la asignación…").
**Resultado:** "La asignación se guardó." y la OT pasa a "Asignada".
**Captura:** `gestion/ordenes/asignar-sugeridos`

### Tomar una OT que dejó el jefe de área (coordinador regional)
1. Te llega el aviso "OT nueva en Palermo Soho: …". También está en Órdenes de trabajo, en "Hay 1 OT para asignar.", con **Ver para asignar**.
2. Abrí la OT y elegí un técnico tuyo en **Técnicos**, o un **Proveedor** y tocá **Asignar proveedor**.
**Resultado:** la OT pasa a "Asignada".
**Captura:** `gestion/ordenes/asigna-supervisor`

### Mandar un proveedor y cerrar su trabajo
1. En **Proveedor**, elegilo, escribí el motivo si querés y tocá **Asignar proveedor**.
2. Avisale con **Llamar** o **WhatsApp**.
3. Cuando termine, tocá **Trabajo terminado**, escribí **Qué hizo** y confirmá.
**Resultado:** la OT queda "Para validar".
**Captura:** `gestion/ordenes/proveedor`

## Datos demo
`coordinador@demo.gior`, OT de Gas en Palermo (`/admin/ordenes/ot-1`): Tomás aparece en Otros con "No tiene Gas".

## + Nuevo … en las listas

En "Técnicos", al final de la lista está **+ Nuevo …** para crear lo que falta sin salir: ver [Inicio › Crear lo que falta desde una lista](inicio.md#crear-lo-que-falta-desde-una-lista-nuevo-). Lo nuevo queda elegido.
