# Pedidos y entregas

**Para qué sirve:** todo lo que piden los técnicos y todo lo que se les da (ropa, EPP, herramientas, repuestos, insumos), en
una sola pantalla. Cada pedido se resuelve desde su tarjeta: hay, **Entregar**; no hay, **Más** › **Mandar a compras**. Nadie tiene que
autorizar nada. El técnico firma en su app y el pedido se cierra solo (ADR 169).
**Quién la ve:** permiso `solicitudes.ver`, `solicitudes.crear`, `entregas.ver` o `entregas.registrar` (el técnico ve solo lo suyo) · **Cómo se llega:** Materiales › Pedidos y entregas (`/admin/solicitudes`)

## Qué hay en la pantalla
| Elemento (texto exacto) | Tipo | Qué hace | Cuándo no aparece |
|---|---|---|---|
| Entregar algo | Botón | Para darle algo a un técnico que no lo pidió: ver [Entregar algo](entregas.md) | Sin permiso `entregas.registrar` |
| Nuevo pedido | Botón | Abre el formulario para pedir | Sin permiso `solicitudes.crear` |
| Tipos y sectores | Botón | Abre **Tipos de pedido y sectores** | Sin permiso `configuracion.administrar` |
| Por resolver (N) | Pestaña | Lo que hay que entregar o mandar a comprar | — |
| En compras (N) | Pestaña | Lo que hay que conseguir | — |
| Falta firmar (N) | Pestaña | Lo que ya se dio, o está listo para retirar, y el técnico todavía no firmó. También lo que se entregó sin pedido | — |
| Cerrados | Pestaña | Tabla con lo entregado, rechazado o cancelado, con Buscar | — |
| Buscar por persona, artículo o local | Texto | Deja solo las tarjetas que coinciden | Con menos de 5 pedidos |

Al entrar se abre la primera pestaña que tiene algo.

### La tarjeta de un pedido
Van agrupadas en **Urgentes** (tarjeta roja, siempre arriba), **Hoy**, **Ayer**, **Esta semana** y **Antes**.

| Elemento (texto exacto) | Tipo | Qué hace | Cuándo aparece |
|---|---|---|---|
| Círculo con dibujo | Color | Rojo urgente, azul por resolver o en compras, amarillo falta firmar (ADR 182) | Siempre |
| Nombre, y abajo local y tipo | Título (enlace) | Para quién es. Tocarlo abre el pedido | Siempre |
| `2 caja Guantes de nitrilo` | Renglones | Lo que falta darle, con talle, observaciones y foto si tiene | Siempre |
| Hay N / Figuran N / Sin stock | Insignia | Lo que dice el sistema en los depósitos: alcanza (verde), no alcanza (amarillo), no hay nada (**Sin stock**, en rojo – ADR 187). Es solo un dato: **se puede entregar igual** | Con control de stock y artículo del catálogo |
| Ya entregado: N | Texto | Lo que ya se le dio de ese renglón | Si se entregó una parte |
| Entregar (con la cantidad si es un solo artículo, ej. "Entregar 2 caja") | Botón | Entrega todo lo que falta, en mano, en un toque. El depósito se elige solo. Con un solo artículo dice cuánto entrega (ADR 183) | Permiso `entregas.registrar` |
| Elegir herramienta | Botón | Abre el pedido en **Prestar o asignar** | Pedidos de herramienta, con permiso para administrarlas |
| Más | Botón que abre un menú (ADR 187) | Lo que no es lo principal: **Entregar una parte** y **Avisar para retirar** (abren la ventana Entregar a … con esa opción ya elegida), **Llegó**, **Mandar a compras** y **Rechazar** (en rojo). Se maneja con las flechas; Escape o tocar afuera lo cierran. Si queda una sola opción (el técnico que cancela lo suyo), aparece como botón | — |
| Entregar una parte / Avisar para retirar | Opción de **Más** | Abre la ventana para dar una parte, avisar que lo retire o elegir el depósito. Antes era el botón **Parte o retiro** | Permiso `entregas.registrar` |
| Mandar a compras | Opción de **Más** | Lo pasa a **En compras** | En Por resolver |
| Llegó | Botón | Lo vuelve a **Por resolver** | En compras, permiso `solicitudes.gestionar_area` |
| Rechazar / Cancelar pedido | Opción de **Más** (o botón, si es la única) | Lo cierra sin entregar (abre una ventana) | Quien lo resuelve / quien lo pidió, antes de que esté listo |
| Entregado: falta que lo firme / Listo para retirar en … | Cartel amarillo | Lo que ya salió y espera la firma | Con algo sin firmar |
| Deshacer | Botón | Anula esa entrega: vuelve el stock y el pedido vuelve a Por resolver | Permiso `entregas.registrar`, mientras no firmó |
| Confirmar y firmar | Botón | Lleva a firmar | Si es para vos |
| Ver detalle · SOL-000008 | Enlace | Abre el pedido | Siempre |

### Ventana Entregar a … (Más › Entregar una parte / Avisar para retirar)
| Elemento (texto exacto) | Tipo | Qué hace |
|---|---|---|
| Se lo doy ahora y firma en su app / Le aviso para que pase a retirarlo | Opciones | Cómo se entrega. Viene la primera |
| Cuánto sale ahora | Número por renglón | Viene con todo lo que falta; bajalo para dar una parte, o `0` si ese no sale |
| Lo que no sale ahora, pasarlo a compras | Casilla | Aparece al bajar una cantidad: lo que falta queda **En compras** |
| Dónde retira | Lista | Viene en "Donde está el depósito del que sale". Solo para retirar |
| Sale del depósito | Lista | Viene en "Del que tenga (se elige solo)". Solo con control de stock y más de un depósito |
| Nota | Texto (opcional) | La ve el técnico |
| Entregar / Avisar que está listo | Botón | Lo registra |

### Nuevo pedido
| Elemento (texto exacto) | Tipo | Qué hace | Cuándo no aparece |
|---|---|---|---|
| Qué tipo de pedido | Lista | Los tipos activos de la empresa (de entrada: Ropa de trabajo, EPP, Herramienta, Repuesto, Insumo, Compra y Servicio externo) | — |
| Para quién | Lista desplegable con Buscar | Para quién es el pedido (de entrada, vos) | Si solo podés pedir para vos |
| Local | Lista desplegable con Buscar | Local donde se usa; la ✕ al lado del campo (o tocarlo otra vez) lo quita. Es opcional salvo que el tipo **lleve el local** | Sin permiso para ver locales |
| Artículo N, Descripción u observaciones, Cantidad, Talle | Campos por renglón (con artículo elegido, la cantidad muestra su unidad: "Cantidad (caja)") | Un artículo del catálogo (lista desplegable con Buscar: se puede escribir el código o el nombre) o texto libre. **Descripción u observaciones** está siempre habilitada: sin artículo, dice qué se pide; con artículo, es una aclaración opcional (hasta 120 letras). Con control de stock y permiso para verlo, cada artículo de la lista dice debajo "En stock: 120 par" (suma de todos los depósitos) | — |
| Foto del artículo | Imagen | Chica en la lista al elegir el artículo, y más grande arriba del renglón una vez elegido | Si el artículo no tiene foto |
| Quitar N | Botón | Saca el renglón | Si queda uno solo |
| Agregar renglón | Botón | Suma otro renglón (hasta 30) | — |
| Motivo | Texto (opcional) | Por qué lo pedís | — |
| Es urgente | Casilla | Marca el pedido como urgente | — |
| Enviar pedido | Botón | Envía el pedido | — |

### Ficha del pedido
Arriba están los mismos botones de la tarjeta. Debajo:

| Elemento (texto exacto) | Tipo | Qué hace | Cuándo aparece |
|---|---|---|---|
| Qué se pide | Sección | Para quién, quién lo pidió, sector, local y motivo, y la tabla **Lo pedido** | Siempre |
| De la tarea | Dato (enlace) | La tarea del informe diario desde la que se pidió (ADR 151). Demo: SOL-000009 | Si se pidió desde una tarea |
| Lo pedido (1 ítem / N ítems) | Tabla | **Ítem**, foto, **Descripción** (con observaciones), **Talle**, **Cantidad** y **Unidad** | Siempre |
| Entregado / En camino / Falta | Columnas | Lo firmado, lo que espera la firma y lo que falta | Si ya salió algo |
| Reservado / Stock | Columnas | Lo apartado para este pedido y lo que hay en los depósitos | Con control de stock |
| Prestar o asignar | Sección | Elegir la herramienta con código y entregarla | Pedidos de herramienta |
| Pedir por mail lo que falta (hay stock) | Sección plegada | Cuando hay stock en pañol para todo lo que falta, **Pedir por mail** viene cerrada, en gris: lo normal es entregar. Tocala para abrirla | Si falta stock de algo, aparece abierta |
| Pedir por mail · Qué va en el mail | Casillas y Cantidad (unidad) | Una casilla por artículo que falta entregar, tildada, con lo que falta. Destildá lo que no pedís y cambiá la cantidad si pedís otra | Pedido abierto con algo por entregar, para compras o pañol |
| Para (mail) | Texto (opcional) | A quién va (varios, separados con coma o punto y coma). Trae lo de la última vez. Al escribir, abajo aparece la lista **Mails usados antes** con las direcciones ya usadas en esa PC que coinciden: tocá una y queda puesta con una coma para sumar otra | Sin direcciones usadas que coincidan, no aparece la lista |
| Texto para el mail | Texto (opcional) | Una línea que se agrega al mail y al PDF | — |
| Armar mail con PDF | Botón | Baja `SOL-000008.eml`: el mail con asunto, texto y el PDF adjunto. Abrilo y se abre en Outlook como mail nuevo, listo para enviar | — |
| Abrir mail sin PDF | Botón | Abre el programa de mail de la PC con el asunto y el texto (sin adjunto) | — |
| Descargar PDF | Botón | Baja `SOL-000008.pdf` con el detalle de lo elegido | — |
| Entregas de este pedido | Lista | Cada entrega (ENT-000005), su estado, fecha y qué salió. Si es tuya, **Confirmar y firmar** | Si ya salió algo |
| Comentario, Agregar comentario | Texto y botón | Deja un comentario en el historial | Mientras está abierto |
| Historial | Sección que se abre | Cada cambio, con fecha y persona. Cerrado, muestra el último comentario | Siempre |
| Fotos y archivos | Sección | Fotos o archivos del pedido (ver Fotos y archivos) | Siempre |

### Tipos de pedido y sectores
| Elemento (texto exacto) | Tipo | Qué hace |
|---|---|---|
| Tipos de pedido | Lista | Nombre, categoría y sector que lo atiende; **Lleva el local**, **Inactivo** |
| Nuevo tipo de pedido / Editar | Botón | Nombre, Categoría, **Lo atiende**, **Lleva el local**, Activo |
| Sectores | Lista | Nombre, **Entrega** o **Compra**, integrantes (o "Avisa a quien tenga el permiso") |
| Nuevo sector / Editar | Botón | Nombre, **Qué hace** (Entrega del depósito / Lo compra), **Integrantes (reciben los avisos)**, Activo |

## Acciones
### Pedir algo (técnico)
1. Tocá **Nuevo pedido** (o **Pedir materiales** en la app).
2. Elegí **Qué tipo de pedido** (ejemplo: `EPP`).
3. En el renglón elegí el **Artículo** (ejemplo: `GUA-NIT · Guantes de nitrilo`) o escribí qué es en **Descripción u observaciones** (ejemplo: `Botines de seguridad`). Con un artículo elegido, ahí podés aclarar algo (ejemplo: `Los de puño largo`). Completá la **Cantidad** (ejemplo: `2`) y el **Talle** si hace falta (ejemplo: `42`).
4. Si querés, completá **Motivo** y marcá **Es urgente**.
5. Tocá **Enviar pedido**.
**Resultado:** "Listo. Enviamos el pedido." Queda **Por resolver** y al pañol le llega "Tomás Técnico necesita: 2 caja Guantes de nitrilo".
**Captura:** `gestion/pedidos/nuevo`

### Entregar un pedido en un toque (pañol)
1. En **Por resolver**, buscá la tarjeta.
2. Tocá **Entregar**.
**Resultado:** "Listo. Tomás Técnico ya lo tiene en su app para firmar." El pedido pasa a **Falta firmar** y, cuando firma, a
**Cerrados**. Con control de stock se descuenta en el momento. Se puede entregar aunque diga **Sin stock**: el artículo
queda en negativo y en Stock dice **Falta ingreso** hasta que se carga la compra.
Si te equivocaste, tocá **Deshacer** en el mismo cartel.
**Captura:** `gestion/pedidos/entregar`

### Dar una parte, o avisar que lo pase a buscar (pañol)
1. En la tarjeta, tocá **Más** y elegí **Entregar una parte** (o **Avisar para retirar**, que deja elegida esa forma).
2. Para una parte, bajá **Cuánto sale ahora** (ejemplo: de `6` a `2`). Si lo demás hay que comprarlo, tildá **Lo que no sale ahora, pasarlo a compras**.
3. Para que lo retire, elegí **Le aviso para que pase a retirarlo**.
4. Tocá **Entregar** o **Avisar que está listo**.
**Resultado:** "Listo. Le avisamos a Tomás Técnico que pase a retirarlo." Cuando lo tiene, firma en su app: el pañol no registra
nada más. Lo que falta sigue en la tarjeta.
**Captura:** `gestion/pedidos/otra-forma`

### Mandar a comprar, y cuando llega
1. En la tarjeta, tocá **Más** › **Mandar a compras**. Pasa a la pestaña **En compras** y le avisa a ese sector.
2. Cuando llega, tocá **Entregar** ahí mismo (o **Llegó**, si solo hacés compras: vuelve a **Por resolver** y le avisa al pañol).
**Captura:** `gestion/pedidos/compras`

### Entregar una herramienta con código (pañol)
1. En la tarjeta, tocá **Elegir herramienta**.
2. En **Prestar o asignar**, elegí la **Herramienta** (solo las disponibles, ejemplo: `DET-01 · Detector de fugas de gas`).
3. Elegí **Préstamo** (con **Devolver antes de**) o **Asignación** y tocá **Entregar herramienta**.
**Resultado:** "Listo. Le avisamos al técnico para que la confirme y firme en su app." Con todas las pedidas entregadas, el
pedido se cierra; si falta alguna, el historial dice "Falta 1.".

### Rechazar o cancelar
1. En la tarjeta, tocá **Más** › **Rechazar**.
2. Elegí **Rechazar: no se va a dar** (el **Motivo** es obligatorio) o **Cancelar: ya no hace falta**.
3. Tocá **Rechazar pedido** (o **Cancelar pedido**, si elegiste cancelar). **No, dejar como está** cierra la ventana.
**Resultado:** le llega el aviso a quien lo pidió. Quien lo pidió puede tocar **Cancelar pedido** mientras no esté listo para retirar.
**Captura:** `gestion/pedidos/rechazar`

### Pedir por mail lo de un pedido (todo o una parte)
1. Abrí el pedido y bajá a **Pedir por mail** (si dice **Pedir por mail lo que falta (hay stock)**, tocalo para abrirlo).
2. En **Qué va en el mail**, destildá lo que no pedís (ejemplo: dejá solo `Cinta aisladora`) y corregí la **Cantidad** si hace falta.
3. Escribí **Para (mail)** (ejemplo: `compras@empresa.com`): si ya lo usaste, escribí unas letras (ejemplo: `comp`) y tocalo en **Mails usados antes**. Si querés, un **Texto para el mail**.
4. Tocá **Armar mail con PDF**. El navegador baja `SOL-000008.eml`: abrilo (en la barra de descargas) y Outlook muestra
   el mail nuevo con el asunto "Pedido SOL-000008 · Insumo · Palermo Soho", el detalle y el PDF adjunto. Tocá **Enviar** en Outlook.
5. Si tu programa de mail no es Outlook, tocá **Abrir mail sin PDF** (abre el mail con el texto) y **Descargar PDF** para adjuntarlo a mano.
Si no tildaste nada: "Elegí al menos un artículo para el mail.". Con cantidad 0 o vacía: "Las cantidades tienen que ser mayores a 0.".
**Resultado:** el mail sale desde tu programa de mail; el pedido no cambia (para mandarlo a comprar en el sistema, tocá **Más** › **Mandar a compras**).
**Captura:** `gestion/solicitudes/pedir-por-mail`

### Configurar tipos y sectores
1. En Pedidos y entregas tocá **Tipos y sectores**.
2. **Nuevo sector**: nombre (ejemplo: `Suministro`), **Qué hace** y marcá los **Integrantes**. **Guardar**.
3. **Nuevo tipo de pedido**: nombre (ejemplo: `Lámparas`), **Categoría** y **Lo atiende**. **Guardar**.
**Resultado:** "Sector guardado." / "Tipo de pedido guardado." El tipo aparece al pedir.
**Captura:** `gestion/pedidos/tipos-y-sectores`

## Estados y reglas
- **Por resolver** → **En compras** (si hay que comprar) → **Para retirar** (todo salió, falta la firma) → **Entregada**. O **Rechazada** / **Cancelada**.
- Ningún pedido espera autorización: entra directo en el sector que atiende ese tipo.
- El stock no frena nada: ni al pedir ni al entregar.
- El depósito, si no lo elegís, es el que alcanza para más renglones; si empatan, el que tiene más, y después el central.
- Con control de stock, lo que hay se reserva para el pedido y se libera al entregar, pasar a compras, rechazar o cancelar.
- Si el técnico dice que no lo recibió, o tocás **Deshacer**, vuelve el stock y el pedido vuelve a Por resolver.
- Avisos: "Hay un pedido para entregar", "Hay un pedido para comprar" y "Hay novedades de mi pedido" (ver Mis avisos).

## Errores y mensajes
| Mensaje (texto exacto) | Por qué aparece | Qué hacer |
|---|---|---|
| Elegí qué tipo de pedido es. | Falta el tipo | Elegilo |
| Elegí un artículo o escribí qué es. | Renglón sin artículo ni descripción | Completalo |
| Poné una cantidad mayor que cero. | Cantidad vacía o cero | Corregila |
| Este tipo de pedido lleva el local. | El tipo pide local | Elegí el local |
| Contá por qué lo rechazás. | Rechazar sin motivo | Escribilo |
| Escribí un comentario. | Agregar comentario sin texto | Escribilo |
| De Cinta aisladora falta entregar 6. | Pusiste más de lo que falta | Bajala |
| Poné cuánto sale de al menos un renglón. | Todas las cantidades en 0 | Poné cuánto sale |
| Este pedido ya no se puede entregar. | Otra persona ya lo cerró | Recargá la página |
| Elegí la herramienta. / No hay herramientas disponibles para entregar. | Falta elegirla, o están todas ocupadas | Elegila, o usá **Más** › **Entregar una parte** |
| El registro fue modificado por otra persona. Volvé a cargarlo. | Otra persona lo tocó al mismo tiempo | Recargá la página |

## Datos demo
- `admin@demo.gior` resuelve todo. **Por resolver**: SOL-000001, 000002, 000008 (faltan 6 de 10 Cinta aisladora) y 000009.
- **En compras**: SOL-000003 (urgente). **Falta firmar**: SOL-000004 (para retirar) y ENT-000004 (Linterna recargable, sin pedido).
- `tecnico@demo.gior` y `tecnico2@demo.gior` ven solo lo suyo.

## + Nuevo … en las listas

En "Para quién", "Local" y "Artículo", al final de la lista está **+ Nuevo …** para crear lo que falta sin salir: ver [Inicio › Crear lo que falta desde una lista](inicio.md#crear-lo-que-falta-desde-una-lista-nuevo-). Lo nuevo queda elegido.
