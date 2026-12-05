# ADR 019 – Respuestas de formularios en las OT

**Estado:** Aceptada · **Fecha:** 2026-12-05

## Contexto
Las OT ya llevan formularios fijados en su versión publicada (ADR 013 y 014), pero las respuestas no se
guardaban. Hacía falta cerrar el circuito: el técnico completa, administración revisa.

## Decisión
- Tabla `respuestas_formulario`: **una respuesta por formulario de la OT** (`ot_formulario_id` única),
  con la versión fijada, `valores` (objeto JSON, hasta 256 KB), `no_conforme` y `campos_no_conformes`,
  estado `borrador → enviada`, quién y cuándo la envió, y `version` optimista.
- Se guarda **solo** con `public.guardar_respuesta_formulario()`: técnico asignado, con `ordenes.ejecutar`
  y la OT **en curso**. Sin permisos de INSERT/UPDATE/DELETE directos. RLS de lectura: `ordenes.ver` sobre la OT.
- **Validación de valores en el servidor** con `validarRespuesta()` de `@gior/shared` (la misma que usa la
  vista previa y usará la app). La base controla quién, cuándo, el tamaño y la forma. Riesgo aceptado: una
  llamada directa a la función podría guardar valores mal formados; solo la puede hacer un técnico asignado
  y queda en auditoría.
- Una respuesta **enviada no se modifica**. Si la OT se **devuelve**, sus respuestas vuelven a borrador
  (trigger, queda en auditoría) para que el técnico corrija.
- **No se puede finalizar** una OT con formularios sin enviar (trigger sobre `ordenes_trabajo`).
- `describirValor()` en `@gior/shared` arma el texto de cada respuesta ("Sí", "6,5 °C",
  "Burletes: Mal") para panel, reportes y app.
- Panel: en la ficha de la OT, cada formulario muestra Sin empezar / Borrador / Enviado y "Con fallas".
  El técnico asignado lo completa ahí mismo hasta que exista la app; fotos, archivos, firma y GPS se cargan
  desde la app (en modo demo se simulan).

## Consecuencias
- La prueba pgTAP 009 ahora envía el formulario antes de finalizar (cambio de regla, no de cobertura).
- Pendiente con la app: sello de ubicación al enviar y adjuntos en Storage.
