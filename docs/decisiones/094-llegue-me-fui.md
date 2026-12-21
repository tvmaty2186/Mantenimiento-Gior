# ADR 094 – Llegué / me fui: entrada y salida del local en la app

**Fecha:** 2026-12-15 · **Estado:** reemplazada en parte por ADR 145 (las llegadas y salidas ahora las detecta el GPS) (pedido del dueño: "Dale hace todo" sobre la lista de faltantes; primer
punto: el técnico marca entrada y salida del local, aparte de la OT).

## Contexto
El control de visitas (ADR 071) solo usaba iniciar, pausar y finalizar de las OT. Un técnico que va a un local sin
OT, o que entra antes de iniciar, no dejaba rastro de cuándo llegó ni cuándo se fue.

## Decisión
- **Base:** tabla `public.visitas_local` (solo INSERT, `privado.impedir_cambios` y auditoría): local, técnico,
  `llegada` o `salida`, posición, precisión, metros al local, hora del celular (`registrada_en`) y de la base
  (`recibida_en`) y si se marcó sin señal. Migración `20261215000200_visitas_local.sql`.
- Se marca solo con `public.marcar_visita(p_id, p_local, p_tipo, lat, lng, …)`: pide `ordenes.ejecutar` en ese local,
  local activo y posición válida; no acepta una llegada con otra abierta ni una salida sin llegada en ese local; el id
  lo pone la app y repetirlo no duplica (cola sin señal, ADR 062). También guarda la posición en el seguimiento.
- La ven el técnico (las suyas), quien tiene `tecnicos.consultar_ubicacion` y quien audita visitas del local.
- **App:** en Mis OTs, **Llegué a un local** abre la lista de locales ordenada por cercanía (con buscador; los que
  están a menos de 200 m arriba). Con una llegada abierta, arriba se ve "Estás en (local) (hh:mm)" y **Me fui**. Sin
  señal se guarda en la cola y se manda sola.
- **Panel:** en **Control de visitas**, sección **Llegadas y salidas**: por técnico (visitas, lejos del local y horas
  marcadas) y cada visita con llegó, se fue (o **En el local**), horas y metros al llegar y al irse.
- No se cierra sola una llegada olvidada: queda "En el local" hasta que marque **Me fui**, para no inventar horas.

## Consecuencias
- (+) Presencia en el local aunque no haya OT. Sirve para controlar horas y visitas sin OT.
- (−) Depende de que el técnico marque. Una llegada olvidada no suma horas.
- Pruebas: `supabase/tests/database/051_visitas_local.sql`, `apps/web/src/lib/visitas.test.ts`,
  `apps/mobile/src/utils/visitas.test.ts`, `e2e/visitas.spec.ts`.
