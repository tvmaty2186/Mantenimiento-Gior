# ADR 012 – Ubicación de locales calculada por el servidor y QR de equipos aleatorio

**Estado:** Aceptada · **Fecha:** 2026-12-05

## Contexto
La ubicación de cada local se usa para auditar visitas, checklists y firmas (doc 05 §6). Si el cliente pudiera
escribir el estado ("validada") o quién la cargó, un técnico podría fabricar una ubicación válida. Los equipos llevan
una etiqueta QR pegada: si el QR fuera el código visible (EQ-000001) o el id interno, sería adivinable.

## Decisión
- Los campos `ubicacion_*` de `locales` los completa **solo** el trigger `privado.gestionar_ubicacion_local`:
  - quién y cuándo cargó las coordenadas, y de dónde (`panel` o `tecnico`);
  - cargada desde el panel por alguien con `locales.validar_ubicacion` → **validada**; si no → **provisoria**;
  - validar una provisoria exige el mismo permiso; cualquier otro cambio de estado desde el cliente se rechaza.
  - La captura desde la app (Fase 3) pondrá el origen `tecnico` mediante una función propia, con la precisión del GPS.
- El QR de cada equipo es un token aleatorio de 32 caracteres que genera la base y no se puede editar. Ampliado por el [ADR 015](015-etiquetas-qr-asignables.md): también se puede asignar una etiqueta ya impresa.
  La etiqueta apunta a `<url pública>/e/<token>`: si la persona no puede ver ese equipo, no se revela que existe.
- Mientras no haya clave de mapas, el panel acepta coordenadas a mano o "Usar mi ubicación" (GPS del navegador) y
  ofrece un enlace a OpenStreetMap para revisarlas. El mapa interactivo con pin arrastrable llega con la clave.
- Cambiar el local de un equipo es un **traslado**: exige `equipos.trasladar` y queda en `equipo_traslados` (inmutable).

## Consecuencias
- (+) La ubicación validada es confiable para controlar presencia; queda claro qué falta revisar (provisorias).
- (+) Las etiquetas no se pueden adivinar ni falsificar copiando el código visible.
- (−) Reimprimir etiquetas si alguna vez se regenera el token (no previsto).
