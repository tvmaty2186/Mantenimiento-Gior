# ADR 098 – Fotos, archivos y firma de formularios: todo en Storage, también desde el panel

**Fecha:** 2026-12-15 · **Estado:** aceptada (pedido del dueño: "Dale hace todo", punto 5).

## Revisión
Se revisó cada lugar donde se carga una foto o un archivo:
- **App, formularios de la OT** (ADR 055): foto, archivo y firma (PNG) se suben al bucket privado `archivos`
  como archivo de la OT y la respuesta guarda solo `{adjunto_id}`. Sin señal (ADR 062) quedan en el celular y se
  suben antes de mandar la respuesta. El disparador `validar_adjuntos_respuesta` rechaza adjuntos que no sean de la OT.
- **App, auditorías de herramientas** (ADR 063), **panel, auditorías**, **Mi local** (fotos del problema), **fotos y
  archivos** de tickets, OTs, documentos y solicitudes: todos pasan por `subirArchivo` → bucket `archivos` + tabla
  `archivos` con su SHA-256.
- **Foto del legajo**: bucket `fotos-perfil`; **logos**: bucket `marca`.
- En producción (15/12) no había respuestas ni archivos todavía, así que no hay nada guardado fuera de Storage.
- Las firmas de entregas, herramientas y conformidades se guardan como trazos (ADR 023), no como imagen: es a
  propósito.

## Lo que faltaba
1. Completar un formulario **desde el panel** no dejaba cargar fotos, archivos ni firma ("Se completa desde la app
   del técnico"): un formulario con foto o firma obligatoria no se podía enviar desde la computadora.
2. Al ver las respuestas, las fotos aparecían como "2 fotos", sin poder verlas.

## Decisión
- `VistaFormulario` recibe `subirAdjunto`. En **Completar formulario** del panel: **Agregar foto** / **Subir archivo**
  (respeta cantidad máxima y tipos de la pregunta) y la firma se dibuja, se pasa a PNG y se sube con **Usar esta
  firma**. La acción `subirAdjuntoFormulario` detecta el tipo por el contenido, controla 4 MB y los tipos de la
  pregunta, y sube como archivo de la OT (mismo camino y mismas reglas que la app).
- `RespuestasFormulario` muestra las fotos y la firma en miniatura y los archivos como enlace; se abren con
  `/admin/archivos/[id]` (URL firmada de 60 segundos).
- Ubicación y QR siguen siendo solo de la app (necesitan GPS y cámara del celular).

## Consecuencias
- Sin migración: usa la tabla, el bucket y las políticas que ya estaban.
