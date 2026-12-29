# Vehículos

**Para qué sirve:** ver cómo está cada vehículo, quién lo tiene, quién lo usó cada día, qué hay que hacerle y las multas (ADR 156).
**Quién la ve:** permiso `vehiculos.administrar` (Gerente y Jefe de área) · **Cómo se llega:** Personal › **Vehículos**, o el botón **Vehículos** de Cuadrillas en vivo (`/admin/vehiculos`)

Ayuda: "Cómo está cada uno y quién lo tiene ahora."

## Qué hay en la pantalla
| Elemento (texto exacto) | Tipo | Qué hace |
|---|---|---|
| **Eventos automáticos** | Botón | Abre las reglas (service cada tantos kilómetros, matafuego cada tantos meses) |
| **Cargar multa** | Botón | Abre la ventana de la multa |
| **Agregar vehículo** | Botón | Ventana con **Nombre**, **Patente** (error: "Revisá la patente: AB123CD o ABC123.") y **Marca y modelo** |
| Tarjeta de cada vehículo | Tarjeta que se toca | Kilómetros, "Lo tiene Tomás Técnico desde hoy 08:10" o "Libre", cómo lo recibió (Limpieza, Combustible, Aceite, Agua, Ruedas: bien o mal), pendientes y multas sin pagar. Al tocarla abre su ficha |

### Ficha del vehículo
| Solapa | Qué muestra |
|---|---|
| **Quién lo usó** | **¿Quién lo tenía?**: con **Día** y **Hora**, **Buscar** dice el nombre. Abajo, **Historial de uso** (cerrado, tocá el título para abrirlo): quién, cuándo lo recibió y lo entregó, kilómetros, cómo lo recibió y qué contestó el anterior |
| **Documentación (n)** | Cédula, seguro, VTV y demás papeles, con su vencimiento. **Nuevo documento** carga otro: ver Documentos › Cargar los papeles de un vehículo. La ve en la app quien tiene el vehículo |
| **Pendientes (n)** | Lo que hay que hacerle, con **Hecho** y **Cancelar evento**. **Crear un evento a mano**: **Qué hay que hacer**, **Para cuándo**, **Detalle** y **Crear y avisar**. Abajo, **Ya hechos** (cerrado, tocá el título para abrirlo) |
| **Multas (n)** | Cada multa con quién lo llevaba y si contestó "Enterado" o "No era yo". **Editar** para marcarla pagada o corregirla |

**Editar vehículo** cambia los datos o destilda **Activo**.

## Acciones
### Cargar una multa
1. Tocá **Cargar multa**, elegí el vehículo, el **Día** y la **Hora**: **Quién lo llevaba** se completa solo.
2. Completá **Motivo** y, si los tenés, **Lugar**, **Número de acta**, **Importe** y **Vence**.
3. Tocá **Guardar multa**.
**Resultado:** a esa persona le llega el aviso en la app y contesta "Enterado" o "No era yo".
**Captura:** `gestion/vehiculos/multa`

### Pedir que laven un vehículo
1. Entrá al vehículo, solapa **Pendientes**.
2. Escribí **Qué hay que hacer** (`Lavar la unidad`) y, si querés, **Para cuándo**.
3. Tocá **Crear y avisar**.
**Resultado:** le llega a quien lo tiene. Si cambia de mano, pasa a quien lo reciba.
**Captura:** `gestion/vehiculos/evento`

### Service cada 10.000 kilómetros
1. Tocá **Eventos automáticos** y **Agregar evento**.
2. Escribí el nombre, elegí cada cuánto y con cuánto aviso, y para qué vehículos.
**Resultado:** cuando le falta poco, aparece solo en **Pendientes** y le avisa a quien lo tiene.
**Captura:** `gestion/vehiculos/automatico`

### Dejar de usar un vehículo
1. En su ficha, tocá **Editar vehículo** y destildá **Activo**.
**Resultado:** ya no se ofrece para elegir. Su historia queda.
**Captura:** `gestion/vehiculos/inactivo`

## Datos demo
Kangoo 1 (la tiene Tomás, con combustible mal, dos pendientes y una multa), Partner 2 (libre) y Kangoo 3 (inactiva).
