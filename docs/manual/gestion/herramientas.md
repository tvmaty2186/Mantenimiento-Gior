# Herramientas

**Para qué sirve:** llevar cada herramienta con su código (va en el QR) y el lugar donde se guarda (pañol, depósito o
taller), saber quién la tiene, prestarla con fecha de devolución o dejarla a cargo de un técnico, y registrar cómo
vuelve. Darla de alta y entregarla son dos pasos distintos. Todo con la firma del técnico.
**Quién la ve:** permiso `herramientas.ver` o `herramientas.administrar` (el técnico ve solo las que tiene o tuvo) ·
**Cómo se llega:** Materiales › Herramientas (`/admin/herramientas`)

## Qué hay en la pantalla
| Elemento (texto exacto) | Tipo | Qué hace | Cuándo no aparece / está deshabilitado |
|---|---|---|---|
| Auditorías | Botón | Abre Auditorías de herramientas (ya no está en Inicio, ADR 059) | — |
| Qué tiene cada uno | Botón | Abre "Qué tiene cada técnico" | — |
| Nueva herramienta | Botón | Abre el alta | Sin permiso `herramientas.administrar` |
| Tabla: Código, Nombre, Estado, Dónde está, Devolver antes del, Marca, Número de serie, Dónde se guarda | Tabla | Herramientas. "Dónde está" muestra el técnico que la tiene o, si nadie la tiene, su lugar. El código abre la ficha. Si alguna tiene foto, al lado del nombre va la foto chica | — |
| Estado "Disponible" | Insignia verde | En el pañol, se puede entregar | — |
| Estado "Asignada" | Insignia azul | A cargo de un técnico, sin fecha de devolución | — |
| Estado "Prestada" | Insignia azul | Prestada con fecha de devolución | — |
| Estado "Préstamo vencido" | Insignia roja | Pasó la fecha y no la devolvió | — |
| Estado "En reparación" | Insignia amarilla | Volvió dañada o incompleta, o se mandó a reparar | — |
| Estado "De baja" | Insignia gris | Ya no se usa | — |
| Estado "Extraviada" | Insignia roja | No se devolvió o no aparece | — |

### Nueva herramienta / Datos de la herramienta
| Elemento (texto exacto) | Tipo | Qué hace | Cuándo no aparece |
|---|---|---|---|
| Código | Texto | Código único (va en la etiqueta QR). Se guarda en mayúsculas | — |
| Nombre de la herramienta | Texto | Nombre | — |
| Marca | Texto (opcional) | Marca | — |
| Número de serie | Texto (opcional) | Número de serie | — |
| Dónde se guarda | Lista desplegable con Buscar | Pañol, depósito o taller donde queda cuando nadie la tiene (se cargan en Stock › Depósitos) | Al editar: se cambia con "Cambiar de lugar" |
| Notas | Texto (opcional) | Datos extra (ejemplo: calibración) | — |
| Foto | Foto (opcional) | Se achica sola y se ve antes de guardar. Ayuda: "Se actualiza sola con la última foto de la auditoría. También la podés subir vos." | Al editar: se cambia arriba, en la ficha |
| Crear herramienta / Guardar | Botón | Guarda | — |

### Ficha de la herramienta
Las acciones van en pestañas (ADR 184): **Prestar o asignar**, **Extender préstamo**, **Devolución**, **Cambiar de lugar**, **Cambiar estado**; se ven solo las que corresponden al estado. Tocá la pestaña y completá.
| Elemento (texto exacto) | Tipo | Qué hace | Cuándo aparece |
|---|---|---|---|
| Foto | Sección | La última foto de la herramienta: "De la auditoría del 24/12/2026" o "Cargada el …" (vale la más nueva). Tocala para verla grande. **Subir foto** / **Cambiar foto** la guardan apenas la elegís. **Quitar foto** pide confirmar (**Quitar**): si la habías cargado vos, vuelve la de la auditoría; la de la auditoría no se borra, solo deja de mostrarse | Si tiene foto; los botones y el recuadro sin foto, solo con `herramientas.administrar` |
| Dónde está | Sección | Si alguien la tiene: Técnico, Asignación o préstamo, Desde, Devolver antes del, Motivo. Si no: su lugar. Abajo, Dónde se guarda y los datos | Siempre |
| Historial | Sección que se abre | Está cerrado: tocá el título para abrirlo; el número dice cuántos renglones tiene. Cerrado, avisa **Falta la firma**. Entregas, **Recibida y firmada**, **No la recibió**, devoluciones (**Falta la firma** hasta que el técnico firma), **Devolución firmada**, **No está de acuerdo con la devolución**, préstamos extendidos, cambios de estado y de lugar, con firma y huella SHA-256. Vacío: "Todavía no hay movimientos." | Siempre |
| Comprobante en PDF | Enlace (en el Historial) | Abre el comprobante de esa entrega o devolución firmada, para imprimir o guardar como PDF (ver comprobantes.md) | En movimientos sin firma |
| Prestar o asignar: Técnico (lista desplegable con Buscar), Asignación o préstamo, Devolver antes del, Motivo, Entregar herramienta | Campos y botón | Entrega la herramienta. Al técnico le llega a su app: confirma que la recibió y firma ahí | Pañol, con la herramienta "Disponible" |
| **Por confirmar** | Insignia amarilla con reloj | Se la diste y todavía no la firmó en su app ("Esperando que el técnico confirme y firme en su app.") | Hasta que firma |
| Devolución: Cómo volvió, Notas, Registrar devolución | Campos y botón | Registra la devolución. Al técnico le llega a su app para firmarla. Si nunca firmó que la recibió, no hace falta ("Todavía no firmó que la recibió: no hace falta su firma.") | Pañol, si alguien la tiene |
| Extender préstamo: Nueva fecha de devolución, Motivo, Extender préstamo | Campos y botón | Corre la fecha de devolución | Pañol, si está prestada |
| **(Técnico) la quiere tener hasta el (día)**, con **Darle más días** y **No se puede** | Recuadro amarillo arriba | El técnico pidió más días desde su app. Darle más días corre la fecha; No se puede abre **Por qué no** (opcional) y **Avisarle que no** | Pañol, si hay un pedido sin contestar |
| **Pide más días** | Insignia amarilla (también en la lista y en Qué tiene cada técnico) | Hay un pedido sin contestar: abrí la herramienta | Hasta que le contestás |
| Cambiar de lugar: Nuevo lugar (lista desplegable con Buscar), Motivo, Cambiar de lugar | Campos y botón | Pasa la herramienta a otro pañol, depósito o taller | Pañol, si nadie la tiene |
| Cambiar estado: Nuevo estado, Motivo, Cambiar estado | Campos y botón | Pasa a Disponible, En reparación, De baja o Extraviada | Pañol, si nadie la tiene |
| Datos de la herramienta | Formulario | Editar código, nombre, marca, serie y notas | Pañol |

### Qué tiene cada técnico (`/admin/herramientas/a-cargo`)
| Elemento (texto exacto) | Tipo | Qué hace | Cuándo aparece |
|---|---|---|---|
| Un recuadro por técnico | Sección | Su nombre y "Préstamo vencido" si tiene alguno | Si tiene algo a cargo |
| Herramientas a cargo | Lista | Código (abre la ficha), nombre, Asignación o Préstamo, fecha de devolución y estado | — |
| Ropa y EPP recibidos | Lista | Cantidad, artículo, categoría y fecha de las entregas firmadas; **Reponer el …** si el artículo tiene plazo | — |
| Hay que reponer / Reponer pronto | Insignia | Ya pasó el día de reposición / faltan 15 días o menos (solo la última entrega de cada artículo) | — |

## Acciones
### Dar de alta una herramienta (pañol)
1. Tocá **Nueva herramienta**.
2. Completá **Código** (ejemplo: `TAL-02`), **Nombre de la herramienta** (ejemplo: `Taladro percutor`), y si querés **Marca** y **Número de serie**.
3. Elegí **Dónde se guarda** (ejemplo: `Pañol central`).
4. Tocá **Crear herramienta**.
**Resultado:** "Listo. Se guardó la herramienta." Queda "Disponible" en su lugar. Todavía no la tiene nadie: para dársela a un técnico, ver "Prestar o asignar".
**Captura:** `gestion/herramientas/nueva`

### Entregar varias herramientas en el mostrador (pañol, ADR 184)
Materiales › **Entregar** (`/admin/herramientas/entregar`), o el botón **Entregar** arriba en Herramientas.
1. **1. Técnico:** elegí al técnico (la lista tiene **Buscar**).
2. **2. Herramientas:** en **Código o QR** escribí el código y tocá Enter, o usá el lector o la cámara (ayuda: "Escribí el código y tocá Enter, o usá el lector o la cámara."). El código se encuentra igual sin ceros ni guiones (`tal1` = `TAL-01`). Si no la encontrás por código, usá **O buscala por nombre**.
   - Mensajes: "Se agregó TAL-02.", "No encontramos "…". Revisá el código.", "TAL-01 no está disponible: Prestada." y "TAL-02 ya está en la lista.". Cada una se saca con su ✕.
3. **3. Cómo se entrega:** **Asignación o préstamo**; si es préstamo, **Devolver antes del** y, si querés, el **Motivo**.
4. **4. Firma:** si el técnico está en el mostrador, deja elegido **Firma acá** y que firme en el recuadro ("Que el técnico firme en el recuadro."). Si no, elegí que firme en su app.
5. Tocá **Entregar (N)**.
**Resultado con firma acá:** "Se entregaron 2 herramientas a Tomás Técnico, con su firma." En el historial de cada una dice **Recibida y firmada** y "Firmó en el mostrador".
**Resultado en la app:** "Se entregaron 2 herramientas a Tomás Técnico. Falta que firme en su app." Se hace todo junto: si una no se puede, no se entrega ninguna.
Después: **Entregar otras** (vacía la pantalla) o **Entregar artículos** (stock).
**Captura:** `gestion/herramientas/mostrador`

### Prestar o asignar (pañol)
1. Abrí la herramienta "Disponible".
2. En **Prestar o asignar**, elegí el **Técnico** y **Asignación o préstamo**.
3. Si es préstamo, revisá **Devolver antes del** (viene con 7 días). Si querés, escribí el **Motivo** (ejemplo: `Obra Palermo`).
4. Tocá **Entregar herramienta**. Acá no firma nadie.
**Resultado:** "Listo. Le avisamos al técnico para que la confirme y firme en su app." Queda "Prestada" o "Asignada" y **Por confirmar**.
Cuando firma, el historial dice **Recibida y firmada**, con la firma y el comprobante, y te llega el aviso. Si avisa que no la
recibió, vuelve a estar "Disponible" y te llega qué pasó.
**Captura:** `gestion/herramientas/entregar`

### Extender un préstamo (pañol)
1. Abrí la herramienta prestada.
2. En **Extender préstamo**, elegí la **Nueva fecha de devolución** y, si querés, el **Motivo**.
3. Tocá **Extender préstamo**.
**Resultado:** "Listo. Se extendió el préstamo." Queda en el historial y le avisa al técnico.
**Captura:** `gestion/herramientas/extender`

### Contestar un pedido de más días (pañol, ADR 195)
Te llega el aviso "Pide más días: (herramienta)", con quién, hasta qué día y para qué. En la lista dice **Pide más días**.
1. Abrí la herramienta desde el aviso o la lista.
2. Tocá **Darle más días**. Si no se puede, tocá **No se puede**, escribí **Por qué no** si querés (ejemplo: `La necesita otro técnico`) y tocá **Avisarle que no**.
**Resultado:** "Listo. Se extendió el préstamo." o "Listo. Le avisamos al técnico que la tiene que devolver en la fecha." Al técnico
le llega la respuesta. Si preferís otra fecha, usá **Extender préstamo**: también cierra el pedido.
**Captura:** `gestion/herramientas/pide-mas-dias`

### Recibir la devolución (pañol)
1. Abrí la herramienta.
2. En la pestaña **Devolución**, elegí **Cómo volvió**: Volvió bien, Dañada, Incompleta o No la devolvió. No viene nada elegido: si tocás Registrar sin elegir, dice "Elegí cómo volvió.".
   Si el técnico está acá, tildá **El técnico está acá: firma ahora** y que firme en el recuadro: "Listo. Se registró la devolución con la firma del técnico.".
3. Si no volvió bien, contá qué pasó en **Notas** (ejemplo: `Se trabó el mecanismo`).
4. Tocá **Registrar devolución**. Acá no firma nadie.
**Resultado:** "Listo. Le avisamos al técnico para que firme la devolución en su app." No hay que esperar la firma: vuelve a su
lugar en el momento. Bien → Disponible; Dañada o Incompleta → En reparación; No la devolvió → Extraviada.
En el **Historial** dice **Falta la firma** (se ve también cerrado) hasta que el técnico firma; ahí aparece **Devolución firmada**, con su firma y el
comprobante. Si no está de acuerdo, queda anotado lo que contó y te llega el aviso.
Si no la devolvió, o nunca había firmado que la recibió, no firma: "Listo. Se registró la devolución.".
**Captura:** `gestion/herramientas/devolver`

### Deshacer una devolución mal cargada (pañol, ADR 184)
Después de registrar una devolución aparece "Se registró la devolución: Dañada." con el botón **Deshacer devolución** (ayuda:
"Si te equivocaste, deshacela y registrala de nuevo. Se puede en las 24 h, antes de que el técnico la firme.").
1. Tocá **Deshacer devolución**.
**Resultado:** "Se deshizo la devolución. Vuelve a estar a cargo de Tomás Técnico." En el historial queda **Devolución deshecha** (no se borra nada). Registrala de nuevo como corresponde.
No aparece si ya pasaron 24 h, si el técnico ya la firmó o si la herramienta tuvo otro movimiento después.
**Captura:** `gestion/herramientas/deshacer-devolucion`

### Cambiar de lugar (pañol)
1. Abrí una herramienta que nadie tenga.
2. En **Cambiar de lugar**, elegí el **Nuevo lugar** (ejemplo: `Taller Barracas`) y, si querés, el **Motivo**.
3. Tocá **Cambiar de lugar**.
**Resultado:** "Listo. Se cambió el lugar." Queda en el historial como "Cambio de lugar".
**Captura:** `gestion/herramientas/lugar`

### Imprimir etiquetas (pañol)
1. En **Herramientas** tocá **Imprimir etiquetas** (todas menos las dadas de baja), o en la ficha de una herramienta
   tocá **Imprimir etiqueta QR** (solo esa).
2. En **Etiquetas de herramientas** tocá **Imprimir** y pegá cada etiqueta en su herramienta.
Ayuda: "Imprimí en A4 y pegá cada etiqueta en su herramienta. Al escanearla, se abre su ficha."

### Reparar, dar de baja o marcar extraviada (pañol)
1. Abrí una herramienta que nadie tenga.
2. En **Cambiar estado**, elegí el **Nuevo estado** y escribí el **Motivo** (no hace falta para volver a Disponible).
3. Si elegiste **De baja**, marcá **Sí, la doy de baja** (sin eso el botón no se habilita).
4. Tocá **Cambiar estado**.
**Resultado:** "Listo. Se cambió el estado."
**Captura:** `gestion/herramientas/estado`

### Revisar qué tiene cada técnico
1. Tocá **Qué tiene cada uno**.
**Resultado:** un recuadro por técnico con sus herramientas (primero los préstamos vencidos) y la ropa y EPP que recibió. Sirve antes de dar de baja a alguien.
**Captura:** `gestion/herramientas/a-cargo`

## Estados y reglas
- Una herramienta la tiene una sola persona a la vez. Para entregarla tiene que estar "Disponible".
- Nadie cambia el estado a mano: solo con los botones, y todo queda en el historial (no se borra).
- Avisos (ver Mis avisos): al técnico "Me dan una herramienta y tengo que confirmarla", "Un préstamo mío está por vencer" (24 h antes) y "Un préstamo mío venció"; al pañol "Un técnico no devolvió un préstamo". Se revisan cada hora.

## Errores y mensajes
| Mensaje (texto exacto) | Por qué aparece | Qué hacer |
|---|---|---|
| Escribí el nombre. | Falta el nombre | Completalo |
| Hasta 30 letras, números, punto, guion o guion bajo. | Código vacío o con otros signos | Corregilo |
| Ya hay una herramienta con ese código. | Código repetido | Usá otro |
| Elegí dónde se guarda. | Alta sin lugar | Elegí el pañol, depósito o taller |
| Elegí otro lugar. | Cambiar al mismo lugar | Elegí otro |
| Primero cargá un pañol, depósito o taller en Stock › Depósitos. | No hay lugares cargados | Cargá uno en Stock |
| Elegí a quién se la das. | Falta el técnico | Elegilo |
| Tiene que ser una fecha futura. | Fecha de devolución pasada | Elegí otra |
| Contá qué le pasó. | Dañada, incompleta o no devuelta sin nota | Escribí la nota |
| Contá el motivo. | Cambiar estado sin motivo | Escribilo |
| Primero registrá la devolución. | Cambiar el estado de algo que alguien tiene | Registrá la devolución |

## Datos demo
- Lugares: Pañol central y Taller Barracas.
- TAL-01 Taladro percutor: prestado a Tomás Técnico (vence en 2 días).
- PIN-01 Pinza amperométrica: prestada a Tamara Técnica, **préstamo vencido**.
- MAN-01 Juego de manómetros: asignado a Tomás Técnico.
- DET-01 Detector de fugas de gas: disponible (con un préstamo ya devuelto en el historial).
- SOL-01 Soldadora inverter: en reparación · ESC-01 Escalera telescópica: extraviada · AMO-01 Amoladora: de baja.
- `admin@demo.gior` hace de pañol; `tecnico@demo.gior` ve TAL-01 y MAN-01; `tecnico2@demo.gior` ve PIN-01 y DET-01.

## + Nuevo … en las listas

En "Dónde se guarda" (Nueva herramienta y Mover) y "Técnico" (Entregar), al final de la lista está **+ Nuevo …** para crear lo que falta sin salir: ver [Inicio › Crear lo que falta desde una lista](inicio.md#crear-lo-que-falta-desde-una-lista-nuevo-). Lo nuevo queda elegido.
