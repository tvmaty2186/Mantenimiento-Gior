# Solicitudes

**Para qué sirve:** pedir ropa de trabajo, EPP, herramientas, repuestos, insumos o compras, y seguir el pedido
hasta que se entrega. El jefe de área aprueba, el pañol prepara y compras consigue lo que falta.
**Quién la ve:** permiso `solicitudes.ver` o `solicitudes.crear` (el técnico ve solo las suyas) · **Cómo se llega:** Materiales › Solicitudes (`/admin/solicitudes`)

## Qué hay en la pantalla
| Elemento (texto exacto) | Tipo | Qué hace | Cuándo no aparece / está deshabilitado |
|---|---|---|---|
| Tipos y sectores | Botón | Abre **Tipos de pedido y sectores** | Sin permiso `configuracion.administrar` |
| Nueva solicitud | Botón | Abre el formulario para pedir | Sin permiso `solicitudes.crear` |
| Tabla: Número, Qué tipo de pedido, Área, Qué se pide, Para quién, Estado, Urgente, Local, Fecha | Tabla | Pedidos. El número abre la ficha | — |
| Estado "Nueva" | Insignia azul | Espera que la aprueben | — |
| Estado "En el pañol" | Insignia amarilla | Hay stock: el pañol la tiene que preparar | — |
| Estado "En compras" | Insignia amarilla | Falta stock: compras lo consigue | — |
| Estado "Para retirar" | Insignia azul | El pañol armó la entrega: el técnico la retira y la firma en su app | — |
| Estado "Entregada" | Insignia verde | El técnico firmó que la recibió | — |
| Estado "Rechazada" | Insignia roja | No se va a entregar (ver el comentario) | — |
| Estado "Cancelada" | Insignia gris | La canceló quien la pidió | — |

### Nueva solicitud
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
| Enviar solicitud | Botón | Envía el pedido | — |

### Ficha de la solicitud
| Elemento (texto exacto) | Tipo | Qué hace | Cuándo aparece |
|---|---|---|---|
| Qué se pide | Sección | Para quién, quién la pidió, especialidad, local y motivo, y debajo la tabla **Lo pedido** | Siempre |
| De la tarea | Dato (enlace) | La tarea del informe diario desde la que el técnico la pidió: "21/12/2026 · Ajusté la puerta…". Abre el informe del técnico de ese día (ADR 151). Demo: SOL-000009 | Solo si se pidió desde una tarea propia |
| Lo pedido (1 ítem / N ítems) | Tabla | Un renglón por cosa pedida: **Ítem** (número), **Descripción** (abajo, las observaciones si las hay), **Talle** (si alguno lo tiene), **Cantidad** y **Unidad** ("Unidad" si va suelto). En el celular el talle va debajo de la descripción y la unidad debajo de la cantidad | Siempre |
| Foto chica | Imagen en Lo pedido | La foto del artículo, al lado de la descripción | Si algún artículo pedido tiene foto |
| Entregado / En camino / Falta | Columnas de Lo pedido | Lo ya firmado o confirmado, lo que está en una entrega sin firmar, y lo pedido menos esas dos (en color cuando no es 0) | Cuando la solicitud tiene entregas |
| Reservado | Columna de Lo pedido | Lo apartado en el depósito para esta solicitud | Con control de stock, si hay algo reservado |
| En pañol | Columna de Lo pedido | Stock en pañol y depósitos (sin cajas de técnicos) de los renglones con artículo del catálogo | Con control de stock y permiso `stock.ver` |
| Acciones | Sección | Comentario y los botones (**Aprobar**, **Agregar comentario**, **Rechazar solicitud**…) justo debajo de lo pedido | Quien puede hacer algo con la solicitud |
| Entregas de esta solicitud | Lista | Cada entrega (**ENT-000005**, abre la entrega), su estado (Pendiente, Por confirmar, Entregada, Cancelada), fecha y qué salió en ella | Cuando la solicitud tiene entregas |
| Ver entrega | Botón | Abre la entrega programada | Solicitudes viejas sin lista de entregas |
| Historial | Sección que se abre | Cada cambio de estado y comentario, con fecha y persona. Está cerrado: tocá el título para abrirlo; el número dice cuántos renglones tiene. Cerrado, muestra el último comentario | Siempre |
| Cantidad a entregar | Número en cada renglón que falta, con "Falta: N" | Cuánto sale ahora de ese renglón. Viene con todo lo que falta; bajalo para entregar una parte, o poné 0 si no sale | Pañol, con la solicitud "En el pañol" |
| Cómo se entrega | Lista | **Para retirar** (la retira en un sitio) o **En mano** (se la das ahí). En los dos casos la firma en su app | Pañol, con la solicitud "En el pañol" |
| Dónde retira | Lista | Sitio donde la retira | Con "Para retirar" |
| Sale del depósito | Lista | De qué depósito sale | Con control de stock y artículos del catálogo |
| Nota, Preparar entrega | Campo y botón | Arma la entrega | Pañol, con la solicitud "En el pañol" |
| Sector, Comentario, Pasar a otro sector | Lista, texto y botón | La pasa a otro sector (el estado sigue a lo que hace el sector) | Quien la tiene o quien aprueba, "En el pañol" o "En compras" |
| Pedir por mail · Qué va en el mail | Casillas y Cantidad (unidad) | Una casilla por artículo que falta entregar, tildada, con lo que falta. Destildá lo que no pedís y cambiá la cantidad si pedís otra | Solicitud abierta con algo por entregar, para quien aprueba, compras o pañol |
| Para (mail) | Texto (opcional) | A quién va (varios, separados con coma o punto y coma). Trae lo de la última vez. Al escribir, abajo aparece la lista **Mails usados antes** con las direcciones ya usadas en esa PC que coinciden: tocá una y queda puesta con una coma para sumar otra | Sin direcciones usadas que coincidan, no aparece la lista |
| Texto para el mail | Texto (opcional) | Una línea que se agrega al mail y al PDF | — |
| Armar mail con PDF | Botón | Baja `SOL-000008.eml`: el mail con asunto, texto y el PDF adjunto. Abrilo y se abre en Outlook como mail nuevo, listo para enviar | — |
| Abrir mail sin PDF | Botón | Abre el programa de mail de la PC con el asunto y el texto (sin adjunto) | — |
| Descargar PDF | Botón | Baja `SOL-000008.pdf` con el detalle de lo elegido | — |
| Comentario | Texto | Obligatorio para rechazar, pasar a compras o comentar | Si hay acciones |
| Aprobar | Botón | Aprueba: va al pañol si hay stock de todo, si no a compras | Quien aprueba, en "Nueva" |
| Llegó: al pañol | Botón | Compras avisa que ya está | Compras, en "En compras" |
| Pasar a compras | Botón | El pañol avisa que falta stock | Pañol, en "En el pañol" |
| Agregar comentario | Botón | Deja un comentario en el historial | Mientras está abierta |
| Rechazar | Botón | Cierra la solicitud sin entregar | Quien la tiene en su bandeja |
| Cancelar solicitud | Botón | Cancela tu pedido | Quien la pidió, antes de "Para retirar" |
| Fotos y archivos | Sección | Fotos o archivos del pedido (ver Fotos y archivos) | Siempre; sube quien ve la solicitud |

### Tipos de pedido y sectores
| Elemento (texto exacto) | Tipo | Qué hace | Cuándo no aparece |
|---|---|---|---|
| Tipos de pedido | Lista | Nombre, categoría, área que lo atiende; **Sin aprobación**, **Con local**, **Inactivo** | — |
| Nuevo tipo de pedido / Editar | Botón | Nombre, Categoría, **Lo atiende**, **Necesita aprobación**, **Lleva el local**, Activo | — |
| Sectores | Lista | Nombre, **Entrega** o **Compra**, integrantes (o "Avisa a quien tenga el permiso") | — |
| Nuevo sector / Editar | Botón | Nombre, **Qué hace** (Entrega del depósito / Lo compra), **Integrantes (reciben los avisos)**, Activo | — |

## Acciones
### Pedir algo (técnico)
1. Tocá **Nueva solicitud**.
2. Elegí **Qué tipo de pedido** (ejemplo: `EPP`).
3. En el renglón elegí el **Artículo** (ejemplo: `GUA-NIT · Guantes de nitrilo`) o escribí qué es en **Descripción u observaciones** (ejemplo: `Botines de seguridad`). Con un artículo elegido, ahí podés aclarar algo (ejemplo: `Los de puño largo`). Completá la **Cantidad** (ejemplo: `2`) y el **Talle** si hace falta (ejemplo: `42`).
4. Si querés, completá **Motivo** y marcá **Es urgente**.
5. Tocá **Enviar solicitud**.
**Resultado:** "Listo. Enviamos la solicitud." y queda "Nueva". Le llega un aviso a quien aprueba.
**Captura:** `gestion/solicitudes/nueva`

### Aprobar (el jefe de área)
1. Abrí la solicitud.
2. Tocá **Aprobar**.
**Resultado:** "Listo. Se actualizó la solicitud." Queda "En el pañol" o "En compras". Con control de stock, si falta,
antes de aprobar se ve: "No alcanza el stock de algún renglón: al aprobarla va a compras." Sin control de stock no
aparece ningún aviso de stock.

**¿Quién aprueba la que pediste vos?** Otra persona que pueda aprobar ("La pediste vos: la aprueba otra persona.").
Si sos **gerente**, solo cuenta otro gerente: si no hay otro, la aprobás vos mismo con **Aprobar**
(ADR 140).
**Captura:** `gestion/solicitudes/aprobar`

### Conseguir lo que falta (compras)
1. Abrí la solicitud "En compras".
2. Para dejar constancia, escribí un **Comentario** (ejemplo: `Pedido al proveedor`) y tocá **Agregar comentario**.
3. Cuando llega, tocá **Llegó: al pañol** (antes, el pañol carga el ingreso en Stock).
**Resultado:** queda "En el pañol" y le avisa al pañol.
**Captura:** `gestion/solicitudes/compras`

### Preparar la entrega (pañol), toda o una parte
1. Abrí la solicitud "En el pañol" (o desde **Materiales › Entregas › Pedidos para entregar**, tocá **Entregar**).
2. En cada renglón, **Cantidad a entregar** viene con lo que falta. Para entregar una parte, bajala (ejemplo: de `6` a `2`); si un renglón no sale ahora, poné `0`.
3. Elegí **Cómo se entrega**: **Para retirar** (y **Dónde retira**, ejemplo: `Taller y pañol Barracas`) o **En mano**.
4. Con control de stock, elegí **Sale del depósito** (ejemplo: `Pañol central`). Si querés, una **Nota**.
5. Tocá **Preparar entrega**.
**Resultado:** "Listo. Armamos la entrega y le avisamos para que la retire." En la ficha, cada renglón muestra
**Entregado**, **En camino** y **Falta**, y la entrega nueva aparece en **Entregas de esta solicitud**. En el historial
queda, por ejemplo: "Entrega ENT-000006: Cinta aisladora: 2 u. Falta: Cinta aisladora: 4 u.".
- Si todavía falta algo, la solicitud sigue "En el pañol" y a quien la pidió le llega "Solicitud SOL-000008: entrega parcial".
- Si ya salió todo, queda "Para retirar"; cuando se firman todas las entregas, queda "Entregada".
- Para retirar: cuando se la das, abrí la entrega y tocá **Registrar entrega**; sale del depósito cuando el técnico la firma en su app. En mano: sale al registrarla y el técnico la firma en su app.
- Si el técnico avisa que no recibió una herramienta, la solicitud vuelve "En el pañol" para darle otra.
- Si una entrega se cancela o el técnico dice que no le llegó, lo de esa entrega vuelve a **Falta** (y la solicitud vuelve "En el pañol").
**Captura:** `gestion/solicitudes/entrega-parcial`

### Entregar una herramienta con código (pañol)
Para solicitudes de tipo herramienta "En el pañol". Hace falta poder administrar herramientas.
1. Abrí la solicitud y bajá a **Prestar o asignar**.
2. Elegí la **Herramienta** (solo aparecen las disponibles, ejemplo: `DET-01 · Detector de fugas de gas`).
3. Elegí **Préstamo** (con **Devolver antes de**) o **Asignación**.
4. Tocá **Entregar herramienta**. Quien la recibe la firma en su app.
**Resultado:** "Listo. Le avisamos al técnico para que la confirme y firme en su app." Aparece en **Herramientas entregadas** y en **A mi
cargo** de la app. Con todas las pedidas entregadas, la solicitud queda "Entregada"; si falta alguna, el historial dice
"Falta 1." y sigue en el pañol.

### Pasar a otro sector
1. Abrí la solicitud "En el pañol" o "En compras".
2. En **Pasar a otro sector**, elegí el **Sector** (ejemplo: `Compras`) y, si querés, un **Comentario**.
3. Tocá **Pasar a otro sector**.
**Resultado:** "Listo. Se actualizó la solicitud." En el historial queda "Pasó a Compras." y avisa a los integrantes.

### Pedir por mail lo de la solicitud (todo o una parte)
1. Abrí la solicitud y bajá a **Pasar a otro sector** › **Pedir por mail**.
2. En **Qué va en el mail**, destildá lo que no pedís (ejemplo: dejá solo `Cinta aisladora`) y corregí la **Cantidad** si hace falta.
3. Escribí **Para (mail)** (ejemplo: `compras@empresa.com`): si ya lo usaste, escribí unas letras (ejemplo: `comp`) y tocalo en **Mails usados antes**. Si querés, un **Texto para el mail**.
4. Tocá **Armar mail con PDF**. El navegador baja `SOL-000008.eml`: abrilo (en la barra de descargas) y Outlook muestra
   el mail nuevo con el asunto "Solicitud SOL-000008 · Insumo · Palermo Soho", el detalle y el PDF adjunto. Tocá **Enviar** en Outlook.
5. Si tu programa de mail no es Outlook, tocá **Abrir mail sin PDF** (abre el mail con el texto) y **Descargar PDF** para adjuntarlo a mano.
Si no tildaste nada: "Elegí al menos un artículo para el mail.". Con cantidad 0 o vacía: "Las cantidades tienen que ser mayores a 0.".
**Resultado:** el mail sale desde tu programa de mail; la solicitud no cambia (para que la vea otro sector en el sistema, usá **Pasar a otro sector**).
**Captura:** `gestion/solicitudes/pedir-por-mail`

### Configurar tipos y áreas (administración)
1. En Solicitudes tocá **Tipos y sectores**.
2. **Nuevo sector**: nombre (ejemplo: `Suministro`), **Qué hace** y marcá los **Integrantes**. **Guardar**.
3. **Nuevo tipo de pedido**: nombre (ejemplo: `Lámparas`), **Categoría**, **Lo atiende**, y destildá **Necesita aprobación** si va directo. **Guardar**.
**Resultado:** "Área guardada." / "Tipo de pedido guardado." El tipo aparece al pedir.
**Captura:** `gestion/solicitudes/preparar`

### Rechazar o cancelar
- **Rechazar:** escribí el **Comentario** con el motivo y tocá **Rechazar**.
- **Cancelar solicitud:** quien la pidió la cancela mientras no esté "Para retirar".
**Captura:** `gestion/solicitudes/rechazar`

## Estados y reglas
- Al aprobar va al área del tipo. Con control de stock, si no alcanza lo libre, va a compras.
- Un tipo sin aprobación pasa directo a su área ("Este tipo de pedido no necesita aprobación.").
- Con control de stock, al llegar a un área de entrega se reserva lo que haya libre. El stock libre ya descuenta lo
  reservado. Se libera al pasar a compras, rechazar, cancelar o entregar.
- Avisos del área: a sus integrantes; sin integrantes, a quien tenga el permiso.
- Si se cancela la entrega programada, la solicitud vuelve "En el pañol".
- Nadie cambia el estado a mano: todo pasa por los botones y queda en el historial.
- Avisos: "Hay una solicitud para aprobar", "… para preparar", "… para comprar" y "Cambia el estado de mi solicitud" (ver Mis avisos).

## Errores y mensajes
| Mensaje (texto exacto) | Por qué aparece | Qué hacer |
|---|---|---|
| Elegí qué tipo de pedido es. | Falta el tipo | Elegilo |
| Cargá al menos un renglón. | No hay renglones | Completá uno |
| Elegí un artículo o escribí qué es. | Renglón sin artículo ni descripción | Completalo: el cartel se borra apenas corregís el renglón |
| Poné una cantidad mayor que cero. | Cantidad vacía o cero | Corregila |
| Escribí un comentario. | Rechazar, pasar a compras o comentar sin texto | Escribí el motivo |
| Elegí dónde retira. | Preparar entrega sin sitio | Elegí el sitio |
| Elegí de qué depósito sale. | Con control de stock, sin depósito | Elegí el depósito |
| De Cinta aisladora falta entregar 6. | La cantidad a entregar es mayor que lo que falta | Bajala |
| Poné un número (0 si no sale). | La cantidad a entregar no es un número | Corregila |
| Poné cuánto sale de al menos un renglón. | Todas las cantidades en 0 | Poné cuánto sale |
| No queda nada para entregar: poné cuánto sale de cada renglón. | Ya está todo entregado o en camino | — |
| Elegí la herramienta. | Entregar herramienta sin elegirla | Elegila |
| No hay herramientas disponibles para entregar. | Todas están prestadas, asignadas o en reparación | Esperá una devolución o usá Preparar entrega |
| Este tipo de pedido lleva el local. | El tipo pide local | Elegí el local |
| La solicitud ya está en esa área. | Pasar a la misma área | Elegí otra |
| Ya hay un área con ese nombre. / Ya hay un tipo de pedido con ese nombre. | Nombre repetido | Cambialo |
| No podés hacer esto con la solicitud en este momento. | Otra persona la cambió o no te toca | Recargá la página |

## Datos demo
- `tecnico@demo.gior`: SOL-000001 (Nueva), SOL-000004 (Para retirar), SOL-000006 (Rechazada), SOL-000007 (Cancelada).
- `tecnico2@demo.gior`: SOL-000002 (En el pañol), SOL-000003 (En compras, urgente), SOL-000005 (Entregada).
- `coordinador@demo.gior` aprueba; `admin@demo.gior` hace de pañol y compras y configura **Tipos y sectores**.
- SOL-000002 tiene **Reservado** 2 u de Desengrasante.
- SOL-000008 (de `tecnico@demo.gior`, Palermo Soho, "En el pañol"): **entregada en parte**. Salieron 4 de 10 Cinta
  aisladora y los 4 Precintos x100 en ENT-000005 (firmada); faltan 6 Cinta aisladora.

## + Nuevo … en las listas

En "Para quién", "Local" y "Artículo", al final de la lista está **+ Nuevo …** para crear lo que falta sin salir: ver [Inicio › Crear lo que falta desde una lista](inicio.md#crear-lo-que-falta-desde-una-lista-nuevo-). Lo nuevo queda elegido.
