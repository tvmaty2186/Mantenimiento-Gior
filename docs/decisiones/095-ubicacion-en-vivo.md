# ADR 095 – Ubicación en vivo: pedirle la ubicación al celular del técnico

**Fecha:** 2026-12-15 · **Estado:** aceptada (pedido del dueño: "Dale hace todo", punto 2: un botón en el panel que
le pide la ubicación al celular del técnico en ese momento).

## Contexto
El seguimiento (ADR 027, 060 y 090) manda la posición cada 2 minutos si el técnico se movió, y cada 30 si está quieto.
Para saber dónde está alguien ahora había que esperar. ADR 027 dejaba pendiente la "consulta de ubicación a pedido
(push silencioso)".

## Decisión
- **Base:** tabla `public.pedidos_ubicacion` (empresa, técnico, quién pidió, cuándo, si se mandó el aviso o no tiene
  celular, cuándo respondió y la posición). No se borra; la respuesta se carga una sola vez. Auditoría. La ven quien
  tiene `tecnicos.consultar_ubicacion` y el propio técnico. Migración `20261215000300_pedidos_ubicacion.sql`.
- `public.pedir_ubicacion(empresa, usuario)`: pide `tecnicos.consultar_ubicacion`, técnico activo y **horario de
  seguimiento** (fuera de horario no se pide, Ley 25.326). Si ya hay un pedido sin respuesta de hace menos de 2 minutos,
  lo reusa. Manda un push **silencioso** (solo datos, `ubicacion.pedido`, prioridad alta) a sus celulares.
- `public.responder_pedidos_ubicacion(empresa, lat, lng, …)`: el celular contesta los pedidos suyos sin responder de los
  últimos 30 minutos y guarda la posición en el seguimiento como `consulta` (se guarda aunque no se haya movido).
- **App:** el push no se muestra. La app contesta sola: con la app abierta, al recibirlo; cerrada, por la tarea de
  avisos en segundo plano; y además cada vez que manda su posición de seguimiento (cada 2 minutos), así que aunque el
  push no la despierte responde en ese plazo.
- **Panel:** en **Seguimiento GPS**, sección **Ubicación en vivo**: elegir técnico y **Pedir ubicación**; la tabla de
  pedidos de hoy muestra la respuesta y **Dónde está**, y la página se refresca sola cada 10 s mientras espera.
  Sin respuesta en 10 minutos queda **Sin respuesta**.

## Consecuencias
- (+) Saber dónde está un técnico en el momento, sin esperar al próximo envío.
- (−) Android puede demorar o no despertar la app cerrada con un push silencioso; en ese caso responde con el próximo
  envío del seguimiento (hasta 2 minutos). La tarea de avisos en segundo plano puede necesitar un APK nuevo.
- Pruebas: `supabase/tests/database/052_pedidos_ubicacion.sql`, `e2e/seguimiento.spec.ts`.
