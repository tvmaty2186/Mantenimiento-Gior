# Comprobantes en PDF: entregas, herramientas y tickets

**Para qué sirve:** tener en PDF (o en papel) lo que recibió un técnico, con su firma; cada préstamo o devolución de
herramienta; y cada ticket con sus fotos y la conversación.
**Quién la ve:** quien ve la entrega o el ticket · **Cómo se llega:** ficha de la entrega › **Comprobante en PDF**
(`/admin/entregas/(id)/comprobante`); ficha del ticket › **Ticket en PDF** (`/admin/tickets/(id)/pdf`)

## Qué hay en la pantalla
### Comprobante de entrega
| Elemento (texto exacto) | Tipo | Qué hace | Cuándo no aparece |
|---|---|---|---|
| Comprobante en PDF | Botón (ficha de la entrega) | Abre el comprobante | Si la entrega todavía no se recibió |
| Volver | Botón | Vuelve a la pantalla anterior (la ficha) | No sale en el papel |
| Imprimir | Botón | Abre la impresión; elegí "Guardar como PDF" | No sale en el papel |
| Ayuda: "Imprimilo o guardalo como PDF. La huella SHA-256 sirve para probar que no se cambió." | Texto | — | No sale en el papel |
| Comprobante de entrega | Título | Con el logo y el nombre de la empresa, y "Emitido el" | — |
| Técnico, Retira en, Fecha, Entregada por, Recibió, Nota | Datos | — | Nota: si no tiene |
| Qué se entrega | Tabla | Cantidad, Artículo y Categoría | — |
| Recepción | Sección | Firma (o "firmó en papel") y SHA-256 | — |

### Comprobante de herramienta (préstamo, asignación o devolución)
| Elemento (texto exacto) | Tipo | Qué hace | Cuándo no aparece |
|---|---|---|---|
| Comprobante en PDF | Enlace en cada entrega o devolución firmada del Historial de la herramienta | Abre el comprobante de ese movimiento | En cambios de estado, de lugar y extensiones |
| Entrega de herramienta / Devolución de herramienta | Título | Con logo, nombre de la empresa y "Emitido el" | — |
| Código y nombre, Marca, Número de serie, Técnico, Fecha, Registrado por, Devolver antes de, Nota | Datos | — | Los vacíos no aparecen |
| Firma | Sección | Firma (o "firmó en papel" con el nombre) y SHA-256 | — |

### Ticket en PDF
| Elemento (texto exacto) | Tipo | Qué hace | Cuándo no aparece |
|---|---|---|---|
| Ticket en PDF | Botón (ficha del ticket) | Abre el ticket para imprimir | — |
| Volver, Imprimir y la ayuda "Imprimilo o guardalo como PDF para mandarlo o archivarlo." | Botones y texto | Como arriba | No salen en el papel |
| Datos del ticket | Título | Con logo, nombre de la empresa y "Emitido el" | — |
| Número y título, estado y urgencia | Texto e insignias | — | — |
| Local, Equipo, Especialidad, Creado por, Orden de trabajo, Resuelto, Motivo | Datos | — | Los vacíos no aparecen (o "—") |
| Descripción, Fotos y archivos, Conversación, Conformidad | Secciones | — | Si no hay nada |

## Acciones
### Guardar el comprobante de una entrega
1. Abrí la entrega (Pañol › Entregas).
2. Tocá **Comprobante en PDF**.
3. Tocá **Imprimir** y elegí **Guardar como PDF**.
**Resultado:** un PDF con los artículos, la firma y la huella.
**Captura:** `gestion/comprobantes/entrega`

### Guardar el comprobante de un préstamo o devolución
1. Abrí la herramienta (Pañol › Herramientas).
2. Tocá **Historial** para abrirlo y, en la entrega o devolución, tocá **Comprobante en PDF**.
3. Tocá **Imprimir** y elegí **Guardar como PDF**.
**Captura:** `gestion/comprobantes/herramienta`

### Guardar un ticket en PDF
1. Abrí el ticket.
2. Tocá **Ticket en PDF**.
3. Tocá **Imprimir** y elegí **Guardar como PDF**.
**Captura:** `gestion/comprobantes/ticket`

## Reglas
- El comprobante solo existe cuando la entrega ya se recibió.
- La hora es la del servidor, no la del celular.
