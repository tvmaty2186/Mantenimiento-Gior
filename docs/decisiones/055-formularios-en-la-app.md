# ADR 055 – Formularios en la app de técnicos (fotos, firma, GPS y QR)

**Fecha:** 2026-12-06 · **Estado:** aceptada. Sigue el ADR 054 (primera entrega de la app) y el ADR 013 (formularios).

## Contexto
En la primera entrega los formularios de la OT se completaban en el panel. Los tipos "Foto", "Firma", "Ubicación GPS"
y "Escanear QR" decían "Se completa desde la app del técnico" y no había forma de completarlos.

## Decisión
- **Mismo motor**: la app dibuja el formulario desde su definición y usa `evaluarCondiciones`, `esNoConforme` y
  `validarRespuesta` de `@gior/shared` (las mismas reglas que el panel y el servidor). Guarda con la misma función
  `guardar_respuesta_formulario` (borrador o enviar; técnico asignado, OT en curso y versión los controla la base).
- **Todos los tipos de campo** en el celular: textos, número y medición (con coma decimal y aviso "Fuera de rango"),
  escala, fecha/hora (selector del celular), opciones, sí/no, checklist (Bien / Mal / No aplica) y además:
  - **Foto**: cámara y/o galería según la pregunta; se achica a 1600 px JPEG antes de subir.
  - **Archivo**: selector de documentos, solo los tipos que permite la pregunta y la base (PDF, fotos, Word, Excel; 4 MB).
  - **Firma**: con el dedo; se guarda como imagen PNG.
  - **Ubicación GPS**: posición del momento con su precisión.
  - **Escanear QR**: lee la etiqueta del equipo (`…/e/<código>`) y guarda el código.
- **Dónde quedan**: fotos, firmas y archivos se suben como archivos de la OT (bucket privado `archivos`, entidad
  `orden`, ADR 043): primero a Storage, después el registro con su huella SHA-256. La respuesta guarda solo
  `{adjunto_id}`.
- **Control nuevo en la base** (migración `20261206000900_adjuntos_respuestas.sql`): un disparador en
  `respuestas_formulario` rechaza cualquier `adjunto_id` que no sea un archivo de **esa** OT y empresa
  ("Hay una foto, firma o archivo que no es de esta OT. Volvé a cargarlo."). Prueba pgTAP `035_adjuntos_respuestas.sql`.
- **Detalle de la OT**: cada formulario muestra su estado (Sin empezar / Borrador / Enviado) y el botón **Completar**
  (OT en curso y sin enviar) o **Ver respuestas**.
- Permisos del celular con textos en castellano (cámara, fotos, ubicación) en `app.json`.

## Consecuencias
- (+) El técnico ya puede hacer toda la OT desde el celular, incluido finalizarla.
- (−) Todavía sin conexión no se puede (las fotos se suben al momento). Queda para la entrega de trabajo sin señal.
- En la web de prueba de la app (`expo start --web`) la cámara, la firma y el GPS dependen del navegador; se prueban
  en el celular con Expo Go.
