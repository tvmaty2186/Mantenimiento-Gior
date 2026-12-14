# Solicitudes

**Para qué sirve:** pedir ropa de trabajo, EPP, herramientas, repuestos, insumos o compras, y seguir el pedido
hasta que se entrega. Coordinación aprueba, el pañol prepara y compras consigue lo que falta.
**Quién la ve:** permiso `solicitudes.ver` o `solicitudes.crear` (el técnico ve solo las suyas) · **Cómo se llega:** Materiales › Solicitudes (`/admin/solicitudes`)

## Qué hay en la pantalla
| Elemento (texto exacto) | Tipo | Qué hace | Cuándo no aparece / está deshabilitado |
|---|---|---|---|
| Nueva solicitud | Botón | Abre el formulario para pedir | Sin permiso `solicitudes.crear` |
| Tabla: Número, Qué tipo de pedido, Qué se pide, Para quién, Estado, Urgente, Local, Fecha | Tabla | Pedidos. El número abre la ficha | — |
| Estado "Nueva" | Insignia azul | Espera que la aprueben | — |
| Estado "En el pañol" | Insignia amarilla | Hay stock: el pañol la tiene que preparar | — |
| Estado "En compras" | Insignia amarilla | Falta stock: compras lo consigue | — |
| Estado "Para retirar" | Insignia azul | El pañol armó la entrega: el técnico la retira y firma | — |
| Estado "Entregada" | Insignia verde | El técnico firmó que la recibió | — |
| Estado "Rechazada" | Insignia roja | No se va a entregar (ver el comentario) | — |
| Estado "Cancelada" | Insignia gris | La canceló quien la pidió | — |

### Nueva solicitud
| Elemento (texto exacto) | Tipo | Qué hace | Cuándo no aparece |
|---|---|---|---|
| Qué tipo de pedido | Lista | Ropa de trabajo, EPP, Herramienta, Repuesto, Insumo o Compra | — |
| Para quién | Lista desplegable con Buscar | Para quién es el pedido (de entrada, vos) | Si solo podés pedir para vos |
| Local | Lista desplegable con Buscar (opcional) | Local donde se usa; la ✕ al lado del campo (o tocarlo otra vez) lo quita | Sin permiso para ver locales |
| Artículo N, Descripción, Cantidad, Talle | Campos por renglón (con artículo elegido, la cantidad muestra su unidad: "Cantidad (caja)") | Un artículo del catálogo (lista desplegable con Buscar: se puede escribir el código o el nombre) o texto libre. Con permiso para ver el stock, cada artículo de la lista dice debajo "En stock: 120 par" (suma de todos los depósitos) | — |
| Quitar N | Botón | Saca el renglón | Si queda uno solo |
| Agregar renglón | Botón | Suma otro renglón (hasta 30) | — |
| Motivo | Texto (opcional) | Por qué lo pedís | — |
| Es urgente | Casilla | Marca el pedido como urgente | — |
| Enviar solicitud | Botón | Envía el pedido | — |

### Ficha de la solicitud
| Elemento (texto exacto) | Tipo | Qué hace | Cuándo aparece |
|---|---|---|---|
| Qué se pide | Sección | Para quién, quién la pidió, local, motivo y renglones | Siempre |
| En pañol: N | Texto en cada renglón | Stock en pañol y depósitos (sin cajas de técnicos) | Con permiso `stock.ver` |
| Ver entrega | Botón | Abre la entrega programada | Cuando el pañol armó la entrega |
| Historial | Sección | Cada cambio de estado y comentario, con fecha y persona | Siempre |
| Dónde retira, Nota, Preparar entrega | Campos y botón | Arma la entrega para que el técnico la retire | Pañol, con la solicitud "En el pañol" |
| Comentario | Texto | Obligatorio para rechazar, pasar a compras o comentar | Si hay acciones |
| Aprobar | Botón | Aprueba: va al pañol si hay stock de todo, si no a compras | Quien aprueba, en "Nueva" |
| Llegó: al pañol | Botón | Compras avisa que ya está | Compras, en "En compras" |
| Pasar a compras | Botón | El pañol avisa que falta stock | Pañol, en "En el pañol" |
| Agregar comentario | Botón | Deja un comentario en el historial | Mientras está abierta |
| Rechazar | Botón | Cierra la solicitud sin entregar | Quien la tiene en su bandeja |
| Cancelar solicitud | Botón | Cancela tu pedido | Quien la pidió, antes de "Para retirar" |

## Acciones
### Pedir algo (técnico)
1. Tocá **Nueva solicitud**.
2. Elegí **Qué tipo de pedido** (ejemplo: `EPP`).
3. En el renglón elegí el **Artículo** (ejemplo: `GUA-NIT · Guantes de nitrilo`) o escribí la **Descripción** (ejemplo: `Botines de seguridad`), la **Cantidad** (ejemplo: `2`) y el **Talle** si hace falta (ejemplo: `42`).
4. Si querés, completá **Motivo** y marcá **Es urgente**.
5. Tocá **Enviar solicitud**.
**Resultado:** "Listo. Enviamos la solicitud." y queda "Nueva". Le llega un aviso a quien aprueba.
**Captura:** `gestion/solicitudes/nueva`

### Aprobar (coordinación)
1. Abrí la solicitud.
2. Tocá **Aprobar**.
**Resultado:** "Listo. Se actualizó la solicitud." Queda "En el pañol" o "En compras". Si falta stock, antes de aprobar se ve: "No alcanza el stock de algún renglón: al aprobarla va a compras."
**Captura:** `gestion/solicitudes/aprobar`

### Conseguir lo que falta (compras)
1. Abrí la solicitud "En compras".
2. Para dejar constancia, escribí un **Comentario** (ejemplo: `Pedido al proveedor`) y tocá **Agregar comentario**.
3. Cuando llega, tocá **Llegó: al pañol** (antes, el pañol carga el ingreso en Stock).
**Resultado:** queda "En el pañol" y le avisa al pañol.
**Captura:** `gestion/solicitudes/compras`

### Preparar la entrega (pañol)
1. Abrí la solicitud "En el pañol".
2. Elegí **Dónde retira** (ejemplo: `Taller y pañol Barracas`) y, si querés, una **Nota**.
3. Tocá **Preparar entrega**.
**Resultado:** "Listo. Armamos la entrega y le avisamos para que la retire." Queda "Para retirar". Al firmar el técnico en la entrega (ver Entregas), queda "Entregada".
**Captura:** `gestion/solicitudes/preparar`

### Rechazar o cancelar
- **Rechazar:** escribí el **Comentario** con el motivo y tocá **Rechazar**.
- **Cancelar solicitud:** quien la pidió la cancela mientras no esté "Para retirar".
**Captura:** `gestion/solicitudes/rechazar`

## Estados y reglas
- Si se cancela la entrega programada, la solicitud vuelve "En el pañol".
- Nadie cambia el estado a mano: todo pasa por los botones y queda en el historial.
- Avisos: "Hay una solicitud para aprobar", "… para preparar", "… para comprar" y "Cambia el estado de mi solicitud" (ver Mis avisos).

## Errores y mensajes
| Mensaje (texto exacto) | Por qué aparece | Qué hacer |
|---|---|---|
| Elegí qué tipo de pedido es. | Falta el tipo | Elegilo |
| Cargá al menos un renglón. | No hay renglones | Completá uno |
| Elegí un artículo o escribí qué es. | Renglón sin artículo ni descripción | Completalo |
| Poné una cantidad mayor que cero. | Cantidad vacía o cero | Corregila |
| Escribí un comentario. | Rechazar, pasar a compras o comentar sin texto | Escribí el motivo |
| Elegí dónde retira. | Preparar entrega sin sitio | Elegí el sitio |
| No podés hacer esto con la solicitud en este momento. | Otra persona la cambió o no te toca | Recargá la página |

## Datos demo
- `tecnico@demo.gior`: SOL-000001 (Nueva), SOL-000004 (Para retirar), SOL-000006 (Rechazada), SOL-000007 (Cancelada).
- `tecnico2@demo.gior`: SOL-000002 (En el pañol), SOL-000003 (En compras, urgente), SOL-000005 (Entregada).
- `coordinador@demo.gior` aprueba; `admin@demo.gior` hace de pañol y compras.

## + Nuevo … en las listas

En "Para quién", "Local" y "Artículo", al final de la lista está **+ Nuevo …** para crear lo que falta sin salir: ver [Inicio › Crear lo que falta desde una lista](inicio.md#crear-lo-que-falta-desde-una-lista-nuevo-). Lo nuevo queda elegido.
