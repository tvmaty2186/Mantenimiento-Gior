# ADR 060 – Sello de ubicación en las acciones de la OT y seguimiento desde la app

**Fecha:** 2026-12-06 · **Estado:** aceptada (próximo paso de la bitácora §10)

## Contexto
La gestión necesita saber que el técnico estaba en el local cuando inició, pausó o terminó un trabajo, y dónde
anda en el horario laboral (ADR 047 y 056). La base ya tenía `registrar_ubicacion()` y la configuración de
seguimiento, pero la app no mandaba posiciones y las acciones de la OT no guardaban dónde se hicieron.

## Decisión
- **Sello de ubicación:** la app cambia el estado con `public.cambiar_estado_ot_app()`, que exige latitud y longitud
  (error "Hace falta tu ubicación para este paso…") y solo permite iniciar, pausar y finalizar. Llama a
  `cambiar_estado_ot()` (mismos controles de permiso, asignación, transición, motivo y versión) y además guarda la
  posición como `ubicaciones_tecnico` de origen `accion` (avisos de llegada y mapa).
- `ot_historial` suma `lat`, `lng`, `precision_m` y `distancia_local_m`. Sigue siendo **solo INSERT**: la posición
  llega al trigger `privado.sello_ubicacion_historial()` por la variable de transacción `app.sello_ubicacion`, que
  solo vale para esa OT. La distancia se calcula contra la ubicación del local (si tiene).
- El panel muestra en el Historial de la OT "Ubicación: a N m del local" o la insignia "Lejos del local (N m)" si pasa
  de 200 m (`LEJOS_DEL_LOCAL_M`), con enlace al mapa. Los cambios hechos desde el panel no llevan ubicación.
- **Seguimiento en primer plano:** con sesión, empresa y términos aceptados, la app toma la posición cada
  `intervalo_seg` (entre 30 s y 2 min), solo en el horario de la empresa (`enHorarioSeguimiento`) y si no es el
  "mismo lugar" (`mismoLugar`, ADR 056): no manda lo que la base no guardaría. No pide permiso por su cuenta; usa el
  que se dio al iniciar una OT. Errores (sin señal, sin GPS) se ignoran y se reintenta en el próximo turno.
- Si el GPS tarda más de 15 s se usa la última posición conocida de hace menos de 2 minutos. Android marca las
  posiciones simuladas (`simulada`), que se guardan pero no generan avisos.

## Consecuencias
- (+) Cada acción del técnico deja evidencia de lugar; la gestión ve en la ficha si estaba lejos del local.
- (+) El mapa de Seguimiento se llena desde la app sin gastar datos en posiciones repetidas.
- (−) Con la app cerrada o en segundo plano no se mandan posiciones: el seguimiento en segundo plano necesita
  `expo-task-manager` y el permiso "siempre", y se hará junto con el APK (EAS) y el trabajo sin señal.
- (−) El panel todavía puede iniciar una OT sin ubicación (lo usa la coordinación); solo la app la exige.
- Pruebas: `supabase/tests/database/037_sello_ubicacion_ot.sql`, `apps/mobile/src/utils/seguimiento.test.ts` y
  `e2e/ordenes.spec.ts` (historial con ubicación).
