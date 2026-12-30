# Entregar algo

**Para qué sirve:** darle a un técnico algo que no pidió (artículos, EPP, ropa, insumos, repuestos o cosas sueltas,
como una herramienta). **En mano:** se lo diste ahora; al técnico le llega "Juan Pérez te entregó: …", confirma y firma
en la app. **Lo retira en un pañol:** le llega el aviso y, al tenerlo, firma en su app.
**Quién la ve:** permiso `entregas.registrar` · **Cómo se llega:** Materiales › Pedidos y entregas › **Entregar algo** (`/admin/entregas/nueva`)

Si es para un pedido, no hace falta esta pantalla: tocá **Entregar** en su tarjeta (ver [Pedidos y entregas](solicitudes.md)). Si
hay pedidos por resolver, arriba aparece "Hay 4 pedidos por resolver. Si es para uno de esos, entregalo desde ahí." con **Ver pedidos**.

## Qué hay en la pantalla
| Elemento (texto exacto) | Tipo | Qué hace | Cuándo no aparece / está deshabilitado |
|---|---|---|---|
| Cómo se entrega | Opciones | **En mano: firma en su app** (viene elegida) o **Lo retira en un pañol** | Solo al crear |
| Técnico | Lista desplegable con Buscar | A quién se le entrega | — |
| Sale del depósito | Lista desplegable | De qué depósito se descuenta. Es opcional: "Si no elegís, sale del que tenga." | Solo en mano, con control de stock, más de un depósito y al menos un artículo |
| Dónde retira | Lista desplegable con Buscar | Solo con **Lo retira en un pañol**. Pañol, depósito o taller donde lo retira. Si hay uno solo, ya viene elegido. Si no está, **+ Nuevo sitio** (abajo de la lista) abre la ventana "Nuevo sitio" con lo que escribiste como nombre; completá latitud, longitud y tipo y tocá **Crear**: queda elegido sin salir de la entrega | **+ Nuevo sitio** solo con permiso `configuracion.administrar` |
| Qué se entrega | Sección | Un renglón por cosa | — |
| Artículo N del stock | Lista desplegable con Buscar | Artículo del stock ("código · nombre"; se puede buscar por código). Tocar el elegido lo quita. Ayuda del primero: "Elegí un artículo del stock o escribí la descripción: uno de los dos." | — |
| Descripción u observaciones | Texto (opcional con artículo elegido) | Sin artículo, qué es. Con artículo, una aclaración (ejemplo: `Los de puño largo`): el técnico la ve antes de firmar y queda en la constancia | — |
| Categoría | Lista | Tipo de cosa | Con artículo elegido toma la del artículo y queda deshabilitada |
| Cantidad | Número | Cuánto. Con artículo elegido muestra su unidad (ejemplo: "Cantidad (caja)") | — |
| Quitar N | Botón (tacho) | Saca el renglón | No aparece si hay un solo renglón (ADR 183) |
| Agregar renglón | Botón | Suma otro renglón (hasta 50) | — |
| Nota | Texto (opcional) | Aclaraciones | — |
| Entregar ahora | Botón | Registra la entrega en mano y le avisa al técnico para que confirme y firme | Solo en mano |
| Crear entrega / Guardar | Botón | Guarda y le avisa al técnico | Solo con Lo retira en un pañol |

## Acciones
### Entregar algo en mano
1. Tocá **Entregar algo**. **Cómo se entrega** ya viene en **En mano: firma en su app**.
2. Elegí el **Técnico** (ejemplo: `Tomás Técnico`).
3. En **Artículo 1 del stock** elegí el artículo (ejemplo: `Guantes de nitrilo`) o escribí qué es en **Descripción u observaciones** (ejemplo: `Zapatos de seguridad`). Completá la **Cantidad**.
4. Tocá **Entregar ahora**. Se puede entregar aunque no figure stock.
**Resultado:** aparece "Listo. Le avisamos al técnico para que confirme y firme en su app." y la entrega queda **Por confirmar**.
Con control de stock, ya se descontó del depósito. Cuando el técnico firma, pasa a **Entregada** y te llega el aviso.
**Captura:** `gestion/entregas/en-mano`

### Ver si el técnico confirmó
1. En **Pedidos y entregas**, mirá **Falta firmar** (o **Cerrados**) y abrí la entrega.
**Resultado:** mientras no firma dice "Esperando que el técnico confirme y firme en su app."; después, **Recepción firmada** con
la firma. Si el técnico avisó que no le llegó, queda **Cancelada** con lo que contó y el stock vuelve.
**Captura:** `gestion/entregas/por-confirmar`

### Editar o cancelar una entrega pendiente (ADR 183)
1. Abrí la entrega. Con pantalla grande, **Qué se entrega** queda a la izquierda y **Editar** a la derecha.
2. Para cambiarla, tocá **Editar** (botón), corregí y guardá.
3. Para anularla, tocá **Cancelar entrega** (en rojo, al pie), escribí el motivo y confirmá.
**Resultado:** la entrega queda como la dejaste o **Cancelada** (con control de stock, vuelve al depósito).
**Captura:** `gestion/entregas/editar-cancelar`

### Confirmar desde el panel (técnico)
1. Si sos el técnico y entrás al panel, abrí el aviso o la entrega: aparece **Confirmá que lo recibiste**.
2. Firmá en el recuadro y tocá **Confirmar y firmar**. Aparece "Listo. Quedó firmado que lo recibiste.".
3. Si no te llegó, abrí **No lo recibí**, escribí **Qué pasó** y tocá **Avisar que no llegó**. Aparece
   "Listo. Le avisamos al pañol que no lo recibiste.".

### Programar una entrega para retirar
1. Tocá **Entregar algo** y elegí **Lo retira en un pañol**.
2. Tocá **Técnico**, escribí parte del nombre y elegilo (ejemplo: `Tamara Técnica`).
3. Elegí **Dónde retira** (ejemplo: `Taller y pañol Barracas`).
4. En **Artículo 1 del stock** escribí el código o el nombre (ejemplo: `gua`) y elegí `GUA-NIT · Guantes de nitrilo`. Completá la **Cantidad**.
5. Para algo que no está en el stock, tocá **Agregar renglón** y escribí qué es en **Descripción u observaciones** (ejemplo: `Taladro percutor`) y la **Categoría**.
6. Tocá **Crear entrega**. Aparece "Listo. Le avisamos al técnico.".

### Cuando lo retira
No hay que registrar nada: el técnico firma en su app al tenerlo. Ahí pasa a **Entregada**, sale del depósito y te llega el aviso.

## Mensajes
| Mensaje (texto exacto) | Cuándo | Qué hacer |
|---|---|---|
| Listo. Le avisamos al técnico. | Se guardó una entrega para retirar | — |
| Listo. Le avisamos al técnico para que confirme y firme en su app. | Se registró una entrega en mano | Esperá la firma |
| Esperando que el técnico confirme y firme en su app. | Ya se la diste y todavía no la firmó | — |
| Elegí un artículo o escribí qué es. | Un renglón con cantidad pero sin artículo ni descripción | Elegí el artículo o escribí qué es: el cartel se borra apenas corregís el renglón. Después tocá de nuevo **Entregar ahora** (o **Crear entrega**) |
| Contá qué pasó. | El técnico tocó Avisar que no llegó sin escribir | Escribí qué pasó |
| Una entrega que ya se dio no se modifica: cancelala y cargala de nuevo. | Se quiso editar algo que ya se le dio al técnico | Cancelala y cargala de nuevo |
| Esta entrega es de una solicitud: cancelala y prepará otra desde la solicitud. | Se quiso editar lo que sale en la entrega de un pedido | Cancelala y entregá de nuevo desde el pedido |

## Reglas
- Lo que ya se dio en mano no se edita: se cancela (vuelve el stock) y se carga de nuevo.
- Solo el técnico al que se le entregó puede confirmarla. La firma queda guardada y no se puede borrar.
- Con control de stock, se descuenta al tocar **Entregar ahora**; si el técnico dice que no le llegó o se cancela, vuelve.

## Datos demo
- Pañoles: Taller y pañol Barracas, Pañol central. Artículo: GUA-NIT · Guantes de nitrilo.
- Entrega 4: **Linterna recargable** en mano para Tomás Técnico, **Por confirmar** (entrá como `tecnico@demo.gior` para firmarla).
- Entrega 5: primera parte de SOL-000008 (4 Cinta aisladora y 4 Precintos x100), firmada.

## + Nuevo … en las listas

En "Técnico", "Sale del depósito" y "Artículo", al final de la lista está **+ Nuevo …** para crear lo que falta sin salir: ver [Inicio › Crear lo que falta desde una lista](inicio.md#crear-lo-que-falta-desde-una-lista-nuevo-). Lo nuevo queda elegido.
