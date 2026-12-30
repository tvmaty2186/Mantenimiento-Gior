# Cuadrillas en vivo

**Para qué sirve:** ver dónde está cada cuadrilla ahora, en qué vehículo anda, y mover técnicos ahí mismo (ADR 155).
**Quién la ve:** permisos `cuadrillas.ver_en_vivo` y `cuadrillas.gestionar` (Gerente y Jefe de área: todos los técnicos; Coordinador regional: sus técnicos a cargo) ·
**Cómo se llega:** Inicio › **Cuadrillas en vivo**, Personal › **Cuadrillas en vivo**, o Técnicos › **En vivo** (`/admin/tecnicos/en-vivo`)

## Qué hay en la pantalla
| Elemento (texto exacto) | Tipo | Qué hace | Cuándo no aparece |
|---|---|---|---|
| "Hoy, jueves, 24/12/2026 · Se actualiza solo" | Texto | La pantalla se renueva cada 30 segundos, salvo mientras arrastrás o elegís algo | — |
| "N en locales" (verde), "N en viaje" (naranja), "N sin señal" (gris) | Contadores | Cuántos técnicos hay en cada estado | — |
| "3 de 4 vehículos en uso" | Contador | Vehículos que tiene alguien hoy, sobre los activos | Sin vehículos cargados |
| **Vehículos** | Botón | Abre la lista de vehículos (ver `vehiculos.md`) | Sin permiso `vehiculos.administrar` |
| **Armar cuadrilla** | Botón | Abre la misma ventana que en `cuadrillas.md` | — |
| **Dibujo** / **Mapa** | Botones | Cambian la vista. En el mapa cada técnico es un círculo del color de su cuadrilla | — |
| **Técnicos** | Lista (a la izquierda; en el celular, abajo) | Cada uno con el borde del color de su cuadrilla y dónde está. Tocarlo abre su ficha | — |
| **Nombre**, **Estado**, **Cuadrilla** (arriba de la lista) | Botones con menú | El mismo menú que las tablas: ordenar, buscar y elegir qué se ve. El botón queda pintado si está filtrando. Por **Estado**, A → Z va de "En un local" a "Sin ubicación hoy". El orden queda guardado en ese navegador; los filtros se borran al salir | Sin técnicos |
| "Mostrando 3 de 20" y **Borrar filtros** | Texto y botón | Cuántos quedaron con los filtros; el botón los saca todos. Solo filtra la lista: el dibujo y el mapa siguen mostrando a todos | Sin filtros |
| Local con cartel | Dibujo | Nombre del lugar y "Desde 09:12" (hora en que llegó el primero), "Está acá" (sin llegada marcada), "En camino" o "Sin nadie" | Lugares sin nadie, sin OT en marcha y sin pedidos |
| Técnico en la puerta | Dibujo que se toca | Abre su ficha. Se dibujan hasta 4; del resto dice "+2" | — |
| Vehículo | Dibujo con su nombre | El que tiene alguno de la cuadrilla. Si no tiene, la barra dice "Sin vehículo"; si está con los otros, "El vehículo va con los otros" | Más de 3 técnicos: va escrito abajo |
| Barra de color | Texto | "Cuadrilla 3 · Juan y Lucía", la OT en que están y ⋮ | — |
| ⋮ de la barra | Menú | **Elegir vehículo** / **Cambiar vehículo**, **Sumar a alguien** y **Terminar**. Si anda solo, el menú del técnico | Si no los tenés a cargo |
| La calle | Franja del medio | Los que están en viaje o detenidos: cuadrilla, vehículo, "Van a Kentucky Once" y hace cuánto se supo. Sin nadie: "No hay nadie en viaje." | — |
| "1 ticket sin asignar" | Aviso en el local | Tickets de ese local que todavía no tienen OT ni técnico (antes decía "pedido", ADR 183) | Sin tickets |
| "Y 3 más con tickets sin asignar." **Tickets** | Texto y enlace | Otros locales con tickets que no se dibujan. **Tickets** abre la pestaña Pendientes | Sin más tickets |
| **Cuadrillas sin señal** | Barras | Las que no mandan ubicación hace más de 35 minutos. Se gestionan igual | Todas con señal |

### Estados de cada técnico
"(nombre del lugar)" con punto verde · "En viaje · hace 2 min" y "Detenido hace 18 min" con punto naranja · "Sin señal hace 40 min" y "Sin ubicación hoy" con punto gris.

### Ficha del técnico
Se abre al tocarlo. Arriba, sus especialidades y el turno de hoy. Cuatro recuadros: **Cuadrilla de hoy**, **Dónde está**, **Haciendo** (o **Tiene para hoy**) y **Vehículo** (con quién lo tiene).

| Solapa / botón | Qué muestra o hace | Cuándo no aparece |
|---|---|---|
| **Hoy** | OT, tareas y llegadas del día | — |
| **Herramientas** | Las que tiene a cargo; "Préstamo vencido" si se pasó | Sin permiso `herramientas.ver` |
| **Ropa** y **EPP** | Lo que recibió y cuándo; "Reponer" si toca; en EPP, "Todavía no recibió: …" | Sin permiso `entregas.ver` |
| **Historial** | Los últimos 14 días con trabajo; cada fecha abre su informe diario | — |
| **Cambiar de cuadrilla** / **Armar cuadrilla** | Abre el menú para moverlo | Si no está a tu cargo |
| **Cambiar vehículo** / **Elegir vehículo** | Abre la ventana del vehículo | Si no está a tu cargo |
| **Sacar de la cuadrilla** | Lo saca y lo avisa | Si anda solo |
| **Pedir ubicación** | Le pide la ubicación al teléfono | — |
| **Ver ficha completa** | Abre su ficha de Técnicos | Sin permiso `tecnicos.ver` |

### Ventana del vehículo
Se elige el vehículo y a quién se le da (ADR 156). Queda como "falta que lo reciba" hasta que esa persona completa el control en la app; mientras tanto lo sigue teniendo el anterior. También se puede dejar libre.

## Acciones
### Mover a un técnico arrastrándolo
1. En la computadora, agarrá al técnico (de la lista o de la puerta del local).
2. Soltalo sobre otra cuadrilla: la barra dice "Mover a Cuadrilla 2". Sobre uno que anda solo dice "Armar con Carlos". Para sacarlo, soltalo en la lista **Técnicos**.
**Resultado:** se guarda en el momento y les llega el aviso. Cambia la cuadrilla, **no la OT**.
**Captura:** `gestion/cuadrillas-en-vivo/arrastrar`

### Moverlo desde el celular
1. Tocá ⋮ al lado de su nombre y elegí la cuadrilla en **Mover a**.
**Captura:** `gestion/cuadrillas-en-vivo/celular`

### Darle un vehículo a una cuadrilla
1. Tocá ⋮ en la barra de la cuadrilla y **Elegir vehículo**.
2. Elegí el vehículo y quién lo va a llevar.
3. Guardá.
**Resultado:** a esa persona le llega el aviso para recibirlo. Queda a su nombre cuando completa el control.
**Captura:** `gestion/cuadrillas-en-vivo/vehiculo`

## Datos demo
Hoy: Tomás en Belgrano con la Kangoo 1 y Tamara en Recoleta, los dos en la Cuadrilla 1. Para grabar con mucha gente (15 técnicos, 6 cuadrillas, 5 vehículos y viajes), arrancar la demo con `GIOR_DEMO_GENTE=1`.

## Cuadrilla separada (ADR 183)
Si los integrantes de una cuadrilla están en lugares distintos, su barra dice **"Cuadrilla N (separados)"** con un
triángulo de alerta, en cada lugar donde aparece.
