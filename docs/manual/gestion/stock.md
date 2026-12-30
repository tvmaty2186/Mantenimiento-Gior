# Stock › Registrar movimiento

**Para qué sirve:** anotar lo que entra, sale, pasa a otro depósito o se corrige por recuento.
**Quién la ve:** permiso `stock.mover` (el ajuste por recuento pide `stock.ajustar`) ·
**Cómo se llega:** Materiales › Stock › **Registrar movimiento** (`/admin/stock/movimiento`)

## Qué hay en la pantalla
| Elemento (texto exacto) | Tipo | Qué hace | Cuándo no aparece / está deshabilitado |
|---|---|---|---|
| Tipo de movimiento | Lista | Ingreso (entra al depósito), Egreso (sale del depósito), Transferencia a otro depósito o Ajuste por recuento | "Ajuste por recuento" sin `stock.ajustar` |
| Artículo | Lista desplegable con Buscar | Qué artículo se mueve | — |
| Depósito | Lista desplegable con Buscar | De qué depósito. Si hay uno solo, ya viene elegido | — |
| Depósito de destino | Lista desplegable con Buscar | Adónde va. No muestra el depósito de origen | Solo con "Transferencia a otro depósito" |
| Cantidad (unidad) / Cantidad contada | Número | Cuánto se mueve; en el ajuste, lo que contaste | — |
| Para un recuento: poné lo que contaste y se registra la diferencia. | Ayuda | Explica el ajuste | Solo con "Ajuste por recuento" |
| Motivo | Texto | Por qué. Obligatorio en el ajuste | — |
| Registrar | Botón | Guarda el movimiento | — |

## Acciones
### Cargar varios artículos juntos (ADR 184)
1. Elegí el **Tipo de movimiento** (ejemplo: Ingreso) y el **Depósito**; valen para todos los renglones ("Un renglón por artículo. Tipo, depósito y motivo valen para todos.").
2. En **Artículo** elegí el primero y escribí la **Cantidad**. Abajo dice cuánto hay en ese depósito y cuánto va a quedar; si no alcanza, avisa.
3. Tocá **Agregar renglón** para el siguiente (**Artículo 2**, **Cantidad 2**…). Cada renglón se saca con **Quitar renglón N** (✕).
4. Tocá **Registrar (N)**.
**Resultado:** "Se registró el movimiento de 2 artículos." con **Ver stock** y **Registrar otro**. Se guarda todo junto: si un renglón falla, no se guarda ninguno.
Con un solo renglón funciona como antes y lleva a la ficha del artículo.
**Captura:** `gestion/stock/varios-renglones`

### Pasar un artículo a la camioneta de un técnico
1. Tocá **Registrar movimiento**.
2. En **Tipo de movimiento** elegí `Transferencia a otro depósito`.
3. Tocá **Artículo**, escribí parte del nombre o del código y elegilo (ejemplo: `Térmica 16 A (TER-16)`).
4. Elegí el **Depósito** (ejemplo: `Pañol central`) y el **Depósito de destino** (ejemplo: `Camioneta de Tomás`).
5. Completá la **Cantidad** y tocá **Registrar**.

### Cargar un repuesto usado en una OT
1. Abrí la OT y, en **Repuestos usados**, tocá **Registrar repuesto** (también podés elegir `Egreso` en **Registrar movimiento**).
2. El **Tipo de movimiento** ya viene en `Egreso (sale del depósito)` y **Para la OT** con la OT elegida.
3. Elegí el **Artículo** (ejemplo: `Burlete de cámara (BUR-01)`), el **Depósito** y la **Cantidad**.
4. Tocá **Registrar**: volvés a la OT con el mensaje "Listo, el repuesto quedó cargado a la OT.".

**Para la OT** es optativo y solo aparece en los egresos. Ayuda: "Si el repuesto se usó en un trabajo, elegí la OT. Así queda en la ficha y en los reportes."
En la ficha del artículo, cada movimiento cargado a una OT muestra su número (ejemplo: `OT-000003`) con enlace.

### Foto del artículo
Es opcional: sirve de referencia para reconocerlo al pedirlo.
1. Al crear el artículo, en **Foto (opcional)** elegí la imagen: se achica sola y se ve antes de guardar.
2. En un artículo que ya existe, abrí su ficha: arriba, en **Foto**, tocá **Subir foto** (o **Cambiar foto**). Se guarda apenas la elegís: "Listo, la foto quedó guardada.".
3. Para sacarla, tocá **Quitar foto** y confirmá con **Quitar**.

La foto se ve en la tabla de Stock (chica, al lado del nombre), al elegir el artículo en una solicitud, en **Lo pedido** y en la app
del técnico al pedir. Solo imágenes de hasta 4 MB: "Tiene que ser una foto (JPG, PNG o Webp).". La carga quien tiene
`articulos.administrar`.

### Unidad del artículo
Al crear o editar un artículo, **Unidad** es una lista: Unidad (u), Par, Juego, Caja, Paquete, Bolsa, Rollo, Metro (m),
Metro cuadrado (m²), Litro (l), Mililitro (ml), Kilo (kg) y Gramo (g). Si un artículo ya tenía otra unidad escrita a mano, sigue
apareciendo al final de la lista.

### Cargar muchos artículos desde Excel
1. Entrá en Configuración › **Importar**.
2. En **Qué querés importar** elegí **Artículos de stock**. Ayuda: "El código no se repite. Categorías: Repuesto, Insumo, Herramienta, EPP, Ropa de trabajo u Otro."
3. Abrí **Qué columnas lleva** para ver cada columna, si es obligatoria, un ejemplo y qué se puede poner.
4. Tocá **Descargar plantilla**: trae la hoja **Datos** solo con los títulos (sin filas de ejemplo) y la hoja **Cómo completar** con lo mismo ("Completá la hoja Datos desde la fila 2, sin cambiar los títulos. Las columnas con * son obligatorias."). Completala y subila.
5. Tocá **Revisar archivo** (sin archivo: "Elegí un archivo para revisarlo."). Arriba dice cuántas están **listas para importar**, cuántas **con problemas** y cuántas **ya existen: se saltean**. Cada fila con problemas dice qué tiene (ejemplo: "Código: falta.").
6. Tocá **Importar (N)**: entran las buenas y las que ya existen se saltean. "Se importaron 2 artículos." y, si quedaron, "Quedó 1 fila sin importar: corregila y subila de nuevo.".
7. **Bajar las que fallan** baja un Excel solo con esas filas y una columna **Problema**: corregilas y subilo de nuevo (ADR 184).

**Locales:** la plantilla trae **Nombre**, Código, Dirección, Teléfono, Horario, Latitud, Longitud, Radio (m), **Marca**,
**Localidad**, **Razón social** y **CUIT**. También se acepta una planilla con las columnas *Marca, Local, Localidad,
Dirección, Sociedad, CUIT*: si trae Marca, el local se llama "Marca Local" (ejemplo: `Kentucky Caseros`), salvo que el
nombre ya empiece con la marca. Mensajes: "CUIT: no es válido (son 11 números y el último es el verificador).",
"CUIT: el mismo CUIT figura en la fila N con otra razón social." y "CUIT: "…" tiene otro CUIT en la fila N.".

**Equipos:** la columna **Tipo** tiene que ser un tipo de la lista [Tipos de equipo](tipos-equipo.md) (ADR 111); si no:
"Tipo "…" no está en la lista de tipos de equipo (Configuración › Tipos de equipo).".

**Herramientas:** la plantilla trae **Código**, **Nombre**, Marca, Número de serie, **Dónde se guarda** (el nombre del
depósito o pañol, tal como está cargado) y Notas. Ayuda: "El código no se repite. En "Dónde se guarda" poné el nombre
del depósito o pañol." Termina con "Se importaron N herramientas.". Hace falta **Administrar herramientas**.

**Personal:** la plantilla trae **Nombre**, Apellido, Mail, Teléfono, **Rol** y Locales (nombres o códigos separados por
coma, solo para roles que usan locales). **Mail y Teléfono pueden quedar vacíos** (ADR 110): la persona se crea con su
nombre de usuario y en la revisión la fila dice "Sin mail ni teléfono". Sin mail ni teléfono, el nombre y apellido no
se pueden repetir en la planilla. Si el rol no existe: "Rol "…" no existe. Usá: …". Ayuda: "Quedan como invitaciones
sin mandar. Mail y teléfono pueden quedar vacíos: el enlace va después por WhatsApp." **No se manda nada al
importar.** Después, en **Personal**, abrí a cada persona y tocá **Enlace por WhatsApp** (elegís el contacto en
WhatsApp). Hace falta **Invitar usuarios**.

El código se guarda en mayúsculas. Sin categoría queda **Repuesto**; sin unidad, `u`; sin mínimo, 0. Se importan las filas buenas (ADR 184).
Hace falta el permiso **Administrar artículos**. Los saldos no se importan: se cargan con **Registrar movimiento** (ingreso).

## Sin control de stock (ADR 083)
Si en **Mi empresa** no está tildado **Llevo el control de stock**, el menú dice **Artículos** y la pantalla muestra
solo la lista (código, nombre, categoría, unidad) con la ayuda "Lo que se entrega a los técnicos. Las cantidades no se
controlan: se activa en Mi empresa › Control de stock.". No hay alertas, movimientos ni depósitos.

## Datos demo
- Depósitos: Pañol central, Camioneta de Tomás. Artículo: Térmica 16 A (TER-16).

## + Nuevo … en las listas

En "Artículo", "Depósito" y "Destino" (Registrar movimiento) y "Técnico a cargo" (depósito móvil), al final de la lista está **+ Nuevo …** para crear lo que falta sin salir: ver [Inicio › Crear lo que falta desde una lista](inicio.md#crear-lo-que-falta-desde-una-lista-nuevo-). Lo nuevo queda elegido.

**Importar › Locales:** los locales que traen Dirección (y Localidad) pero no Latitud ni Longitud se ubican solos en el mapa; quedan con ubicación provisoria hasta validarla en el local.

## Depósitos y sitios (una sola lista)
**Cómo se llega:** Materiales › Depósitos (`/admin/stock/depositos`). Ayuda: "Una sola lista: cada sitio de tipo
Depósito o Pañol aparece acá con su stock."

| Elemento (texto exacto) | Tipo | Qué hace | Cuándo no aparece / está deshabilitado |
|---|---|---|---|
| Cada depósito: nombre, tipo, técnico (móvil), sitio y "N artículos con stock" | Lista | El nombre abre su ficha | — |
| Dónde queda (sitio) | Lista | El sitio donde está ("Sin lugar" si no tiene). Ayuda: "El sitio donde está, para verlo en el mapa. Sitios de tipo Depósito o Pañol ya traen el suyo." | En el depósito móvil del técnico |

- Al crear en **Sitios** un sitio de tipo **Depósito** o **Pañol**, se crea solo su depósito con el mismo nombre (o se
  enlaza uno que ya se llamaba igual). En la lista de Sitios aparece el enlace **Depósito de stock**.
- Renombrar o dar de baja el sitio hace lo mismo con su depósito.
