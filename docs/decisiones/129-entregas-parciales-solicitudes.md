# ADR 129 – Entregas parciales de solicitudes: lo entregado y lo que falta de cada pedido

**Fecha:** 2026-12-19 · **Estado:** aceptada (pedido del dueño: "en el menú de entrega tiene que tener alguna
vinculación con las solicitudes, para ver desde ahí las entregas pendientes y poder hacer entregas totales o
parciales, para seguir qué se entregó y qué falta de cada solicitud").

## Contexto
Una solicitud se entregaba entera en una sola entrega (`solicitudes.entrega_id`, ADR 096). Si el pañol tenía solo una
parte, no había forma de dar lo que había y dejar constancia de lo que faltaba. Desde Entregas tampoco se veían los
pedidos esperando.

## Decisión
- Tabla nueva `public.solicitud_entregas` (solo INSERT, con auditoría y RLS): qué renglón de la solicitud y cuánto
  salió en cada entrega; para retirar con stock, de qué depósito sale al firmar.
- Por renglón se calcula (`privado.cantidades_solicitud`): **entregado** (entregas firmadas o confirmadas), **en camino**
  (entregas pendientes) y **falta** (lo pedido menos las dos). Nada se guarda dos veces: todo sale de las entregas.
- `public.entregar_solicitud(solicitud, items, modo, sitio, depósito, nota, versión)`: arma una entrega con las
  cantidades elegidas (`null` = todo lo que falta) y nunca más de lo que falta. `preparar_entrega_solicitud` queda
  como antes (entrega todo) llamándola.
- El estado sigue a las cantidades (`privado.recalcular_solicitud`): falta algo → **En el pañol**; todo en camino →
  **Para retirar**; todo firmado → **Entregada**. Al firmarse o cancelarse una entrega, la solicitud se pone al día
  (`privado.solicitud_sigue_entrega`) y lo que se retiró sale del stock.
- La reserva de stock (ADR 096) cubre solo lo que todavía no salió del depósito y se renueva cuando cambia
  (motivo nuevo `ajuste`).
- Lo que salió de una solicitud no se edita desde la entrega: se cancela y se prepara otra desde la solicitud.
- Panel: en **Entregas**, la sección **Pedidos para entregar** (`public.solicitudes_para_entregar`) con Falta, En
  camino y Entregado, y el botón **Entregar** que abre la solicitud. En la solicitud, **Cantidad a entregar** por
  renglón, insignias Entregado / En camino / Falta y la lista **Entregas de esta solicitud**
  (`public.entregas_de_solicitud`).
- App de técnicos: en **Mis pedidos**, abajo de cada renglón entregado en parte, "Te dieron N · Para retirar N ·
  Falta N", con `public.cantidades_de_solicitudes` (migración `20261219001100`; el técnico no necesita ver las
  entregas). Se publica como actualización EAS, sin APK nueva.
- Entrega parcial: a quien la pidió le llega "Solicitud SOL-…: entrega parcial" con lo que sale y lo que falta.
- Las entregas que ya existían se vinculan con todo lo pedido (migración `20261219001000`).

## Consecuencias
- Una solicitud puede tener varias entregas; `entrega_id` queda apuntando a la última (la pendiente, si hay).
- Las herramientas con código siguen entregándose por su lado (ADR 097) y no aparecen en Pedidos para entregar.
- Pruebas: pgTAP `073_entregas_parciales.sql`; e2e `entregas-parciales.spec.ts`; diseño de "Solicitud entregada en
  parte".
