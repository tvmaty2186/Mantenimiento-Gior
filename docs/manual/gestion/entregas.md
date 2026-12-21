# Entregas a técnicos › Nueva entrega

**Para qué sirve:** registrar lo que se le da a un técnico (artículos, EPP, ropa, insumos, repuestos o cosas sueltas,
como una herramienta). **En mano:** se lo diste ahora; al técnico le llega "Juan Pérez te entregó: …", confirma y firma
en la app. **Lo retira en un pañol:** al llegar, el GPS avisa y firma la recepción ahí.
**Quién la ve:** permiso `entregas.registrar` · **Cómo se llega:** Materiales › Entregas › **Nueva entrega** (`/admin/entregas/nueva`)

## Pedidos para entregar (lista de Entregas)
En **Materiales › Entregas** (`/admin/entregas`), arriba de la lista de entregas, está **Pedidos para entregar**: las
solicitudes activas — "Nueva" (esperando aprobación), "En el pañol" o "Para retirar" — con todo lo pedido y lo que falta
de cada una (ADR 141). Ayuda: "Solicitudes activas con todo lo pedido. Aprobá las nuevas y tocá Entregar para darlo
todo o una parte." Solo con permiso `entregas.registrar` y si hay alguna.

| Elemento (texto exacto) | Tipo | Qué hace | Cuándo no aparece |
|---|---|---|---|
| Número | Columna (enlace) | **SOL-000008**: abre la solicitud | — |
| Estado | Columna | Nueva, En el pañol o Para retirar | — |
| Para quién, Local | Columnas | A quién va y de qué local es | — |
| Falta | Columna | Lo que todavía no se preparó (ejemplo: `6 u Cinta aisladora`) | — |
| En camino | Columna | Lo que está en entregas sin firmar | — |
| Entregado | Columna | Lo ya firmado o confirmado | — |
| Pedido | Columna | Todo lo que se pidió | — |
| Aprobar | Botón en las filas "Nueva" | Abre la solicitud en **Acciones**, donde tocás **Aprobar**; después aparece **Entregar** | Si no la podés aprobar: dice "Espera aprobación" |
| Entregar | Botón en cada fila aprobada | Abre la solicitud en **Preparar entrega** para darlo todo o una parte | Si ya no falta nada (todo en camino) |

### Entregar todo o una parte de un pedido
1. En **Pedidos para entregar**, tocá **Entregar** en la fila (ejemplo: `SOL-000008`).
2. En la solicitud, en cada renglón, **Cantidad a entregar** viene con lo que falta: dejala para entregar todo o bajala para entregar una parte.
3. Elegí **Cómo se entrega** y tocá **Preparar entrega** (ver [Solicitudes › Preparar la entrega](solicitudes.md#preparar-la-entrega-pañol-toda-o-una-parte)).
**Resultado:** el pedido sigue en la lista con lo que falta hasta que sale todo.
**Captura:** `gestion/entregas/pedidos-para-entregar`

## Solicitudes activas en Nueva entrega
Al tocar **Nueva entrega**, si hay solicitudes activas, arriba aparece la misma tabla **Pedidos para entregar** con la
ayuda "Si es para una de estas solicitudes, tocá Entregar en su fila. Si no, cargala abajo." (ADR 142). Tocá
**Entregar** (o **Aprobar** si es "Nueva") en la fila de la solicitud. Para algo que nadie pidió, usá el formulario de
abajo, titulado **Entregar algo sin solicitud**. La lista **Artículo N** del formulario es el catálogo de artículos,
no las solicitudes.
**Captura:** `gestion/entregas/nueva-con-solicitudes`

## Qué hay en la pantalla
| Elemento (texto exacto) | Tipo | Qué hace | Cuándo no aparece / está deshabilitado |
|---|---|---|---|
| Cómo se entrega | Opciones | **En mano: confirma con su firma** (viene elegida) o **Lo retira en un pañol** | Solo al crear |
| Técnico | Lista desplegable con Buscar | A quién se le entrega | — |
| Sale del depósito | Lista desplegable | De qué depósito se descuenta | Solo en mano, con control de stock y al menos un artículo |
| Dónde retira | Lista desplegable con Buscar | Solo con **Lo retira en un pañol**. Pañol, depósito o taller donde lo retira. Si hay uno solo, ya viene elegido. Si no está, **+ Nuevo sitio** (abajo de la lista) abre la ventana "Nuevo sitio" con lo que escribiste como nombre; completá latitud, longitud y tipo y tocá **Crear**: queda elegido sin salir de la entrega | **+ Nuevo sitio** solo con permiso `configuracion.administrar` |
| Qué se entrega | Sección | Un renglón por cosa | — |
| Artículo N | Lista desplegable con Buscar (opcional) | Artículo del stock ("código · nombre"; se puede buscar por código). Tocar el elegido lo quita | — |
| Descripción | Texto | Qué es, si no es un artículo del stock | Deshabilitada con artículo elegido |
| Categoría | Lista | Tipo de cosa | Con artículo elegido toma la del artículo y queda deshabilitada |
| Cantidad | Número | Cuánto. Con artículo elegido muestra su unidad (ejemplo: "Cantidad (caja)") | — |
| Quitar N | Botón (tacho) | Saca el renglón | Deshabilitado si hay un solo renglón |
| Agregar renglón | Botón | Suma otro renglón (hasta 50) | — |
| Nota | Texto (opcional) | Aclaraciones | — |
| Entregar ahora | Botón | Registra la entrega en mano y le avisa al técnico para que confirme y firme | Solo en mano |
| Crear entrega / Guardar | Botón | Guarda y le avisa al técnico | Solo con Lo retira en un pañol |

## Acciones
### Entregar algo en mano
1. Tocá **Nueva entrega**. **Cómo se entrega** ya viene en **En mano: confirma con su firma**.
2. Elegí el **Técnico** (ejemplo: `Tomás Técnico`).
3. En **Artículo 1** elegí el artículo (ejemplo: `Guantes de nitrilo`) o escribí la **Descripción** (ejemplo: `Zapatos de seguridad`). Completá la **Cantidad**.
4. Si la empresa lleva el control de stock, elegí **Sale del depósito**.
5. Tocá **Entregar ahora**.
**Resultado:** aparece "Listo. Le avisamos al técnico para que confirme y firme." y la entrega queda **Por confirmar**.
Con control de stock, ya se descontó del depósito. Cuando el técnico firma, pasa a **Entregada** y te llega el aviso.
**Captura:** `gestion/entregas/en-mano`

### Ver si el técnico confirmó
1. Abrí la entrega desde **Entregas**.
**Resultado:** mientras no firma dice "Esperando que el técnico confirme y firme."; después, **Recepción firmada** con
la firma. Si el técnico avisó que no le llegó, queda **Cancelada** con lo que contó y el stock vuelve.
**Captura:** `gestion/entregas/por-confirmar`

### Confirmar desde el panel (técnico)
1. Si sos el técnico y entrás al panel, abrí el aviso o la entrega: aparece **Confirmá que lo recibiste**.
2. Firmá en el recuadro y tocá **Confirmar y firmar**. Aparece "Listo. Quedó firmado que lo recibiste.".
3. Si no te llegó, abrí **No lo recibí**, escribí **Qué pasó** y tocá **Avisar que no llegó**. Aparece
   "Listo. Le avisamos al pañol que no lo recibiste.".

### Programar una entrega para retirar
1. Tocá **Nueva entrega** y elegí **Lo retira en un pañol**.
2. Tocá **Técnico**, escribí parte del nombre y elegilo (ejemplo: `Tamara Técnica`).
3. Elegí **Dónde retira** (ejemplo: `Taller y pañol Barracas`).
4. En **Artículo 1** escribí el código o el nombre (ejemplo: `gua`) y elegí `GUA-NIT · Guantes de nitrilo`. Completá la **Cantidad**.
5. Para algo que no está en el stock, tocá **Agregar renglón** y escribí la **Descripción** (ejemplo: `Taladro percutor`) y la **Categoría**.
6. Tocá **Nueva entrega**. Aparece "Listo. Le avisamos al técnico.".

## Mensajes
| Mensaje (texto exacto) | Cuándo | Qué hacer |
|---|---|---|
| Listo. Le avisamos al técnico. | Se guardó una entrega para retirar | — |
| Listo. Le avisamos al técnico para que confirme y firme. | Se registró una entrega en mano | Esperá la firma |
| Esperando que el técnico confirme y firme. | La entrega en mano todavía no se firmó | — |
| Elegí de qué depósito sale. | Con control de stock, falta el depósito | Elegilo |
| Elegí un artículo o escribí qué es. | Un renglón con cantidad pero sin artículo ni descripción | Elegí el artículo o escribí qué es: el cartel se borra apenas corregís el renglón. Después tocá de nuevo **Entregar ahora** (o **Crear entrega**) |
| Contá qué pasó. | El técnico tocó Avisar que no llegó sin escribir | Escribí qué pasó |
| Una entrega en mano no se modifica: cancelala y cargala de nuevo. | Se quiso editar una entrega en mano | Cancelala y cargala de nuevo |
| Esta entrega es de una solicitud: cancelala y prepará otra desde la solicitud. | Se quiso editar lo que sale en una entrega armada desde una solicitud | Cancelala y prepará otra desde la solicitud |

## Reglas
- Una entrega en mano no se edita: se cancela (vuelve el stock) y se carga de nuevo.
- Solo el técnico al que se le entregó puede confirmarla. La firma queda guardada y no se puede borrar.
- Con control de stock, se descuenta al tocar **Entregar ahora**; si el técnico dice que no le llegó o se cancela, vuelve.

## Datos demo
- Pañoles: Taller y pañol Barracas, Pañol central. Artículo: GUA-NIT · Guantes de nitrilo.
- Entrega 4: **Linterna recargable** en mano para Tomás Técnico, **Por confirmar** (entrá como `tecnico@demo.gior` para firmarla).
- Entrega 5: primera parte de SOL-000008 (4 Cinta aisladora y 4 Precintos x100), firmada. En **Pedidos para entregar**
  aparecen SOL-000002 y SOL-000008 (le faltan 6 Cinta aisladora).

## + Nuevo … en las listas

En "Técnico", "Sale del depósito" y "Artículo", al final de la lista está **+ Nuevo …** para crear lo que falta sin salir: ver [Inicio › Crear lo que falta desde una lista](inicio.md#crear-lo-que-falta-desde-una-lista-nuevo-). Lo nuevo queda elegido.
