# ADR 062 – Trabajo sin señal en la app de técnicos

**Fecha:** 2026-12-06 · **Estado:** aceptada (paso 3 de la app, bitácora §10)

## Contexto
Los técnicos trabajan en sótanos, cámaras y cocinas sin señal. Hasta ahora, sin conexión la app no mostraba nada y
no dejaba iniciar, pausar, finalizar ni completar formularios.

## Decisión
- **Lo último que bajó queda en el celular** (`src/lib/almacen.ts`, sobre el `localStorage` de expo-sqlite): Mis OTs,
  el detalle de cada OT, sus formularios y la configuración de seguimiento. Sin señal se muestra eso con el aviso
  "Sin señal: ves lo último que bajó (hh:mm)." Al tocar **Salir** se borra.
- **Cola de lo hecho sin señal** (`src/lib/cola.ts`, lógica en `src/utils/cola.ts`), por usuario: cambios de estado
  (con la posición y la hora del celular) y respuestas de formularios (borrador o envío). Se manda en orden al abrir la
  app, al volver a ella y cada 30 s. Mientras haya algo pendiente, lo nuevo también va a la cola para no desordenar.
  De un mismo formulario vale lo último. La pantalla muestra al instante el estado nuevo y "Sin enviar".
- **Fotos, archivos y firmas sin señal** se copian a la carpeta del celular (`pendientes/`) con id `local:…` y se
  suben al mandar la respuesta; lo subido queda anotado para no repetirlo si se corta en el medio.
- **En la base**: `public.sincronizar_estado_ot(operacion, ot, estado, motivo, lat, lng, precisión, simulada, hora)`.
  Es idempotente con `public.operaciones` (mandar dos veces no aplica dos veces). No exige la versión de la OT (el
  técnico no vio los cambios de otros) pero sí las reglas de siempre (permiso, asignación, transición, motivo). Si ya
  no se puede, devuelve `rechazada` con el motivo y la cola sigue; el técnico lo ve en rojo y toca **Entendido**.
  La hora del celular debe estar entre 7 días atrás y 10 minutos adelante.
- `ot_historial` suma `hora_dispositivo` y `sin_conexion`; con hora del celular, `iniciada_en` y `finalizada_en` de la
  OT usan esa hora (no la de llegada). El panel muestra en el Historial la insignia "Sin señal" y "hecho en el celular
  el …". La lógica del sello se juntó en `privado.cambiar_estado_con_sello()`; `cambiar_estado_ot_app()` sigue igual.
- Las respuestas guardadas sin señal se mandan con la versión que tenga la base en ese momento; si ya estaba enviada,
  no se hace nada.
- Las posiciones del seguimiento tomadas sin señal se guardan (hasta 300) y se mandan después con su hora
  (`registrar_ubicacion` las marca `sin_conexion`).

## Consecuencias
- (+) El técnico trabaja igual sin señal y nada se pierde ni se aplica dos veces.
- (+) Gestión ve qué se hizo sin señal y a qué hora real.
- (−) Lo guardado puede estar viejo: si otro cambió la OT, la acción puede rechazarse al llegar (queda a la vista).
- (−) Para entrar la primera vez hace falta señal (el ingreso es en línea).
- Pendiente (siguiente paso): check-in/check-out en el local y seguimiento en segundo plano (con el APK).
- Pruebas: `supabase/tests/database/039_app_sin_conexion.sql`, `apps/mobile/src/utils/cola.test.ts` y el Historial
  en `apps/web/e2e/ordenes.spec.ts`. Migración `20261206001300_app_sin_conexion.sql`.
