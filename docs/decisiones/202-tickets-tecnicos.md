# ADR 202 – Tickets técnicos: el técnico reporta un problema que no puede resolver

**Fecha:** 2026-12-31 · **Estado:** aceptada (pedido del dueño)

## Contexto
Un técnico llega a un local, encuentra algo que no puede resolver en el momento y tiene que avisarle al coordinador para
que mande a otro, contrate un proveedor o consiga un repuesto. Hasta ahora lo hacía por fuera del sistema. El dueño pidió
un módulo como el del portal, que levante un ticket, y que los tickets se separen en **de los locales** y **técnicos**.

## Decisión
- **Es un ticket más**, no un módulo aparte: misma tabla, misma lista, misma ficha. `tickets.tipo` dice de dónde viene
  (`local` o `tecnico`), `hace_falta` qué dice el técnico que hace falta y `reportado_en_ot_id` la OT en la que estaba.
  Los tres los pone la base; el cliente no los puede escribir. Los tickets que salen de una recorrida (ADR 114) son técnicos.
- **App:** **Reportar un problema** en el Informe diario (sección **Problemas que encontré**, con el estado de cada uno) y
  dentro de la OT. Formulario corto: local, equipo, qué pasa, qué hace falta, prioridad y fotos. Avisa si el equipo ya tiene
  un ticket abierto. Anda sin señal; repetir el envío no crea dos (`operaciones`, ADR 192).
- **Panel:** etiqueta de color y filtro **Origen: Todos / De los locales / Técnicos** en la misma lista. En la ficha,
  **¿Qué hace falta?**, quién lo encontró y en qué OT. En el informe diario del técnico, **Problemas que encontró**.
- **Coordinador regional:** recibe el aviso y además **gestiona los tickets de sus locales, de los dos tipos, y crea la OT**
  (`tickets.gestionar` y `ordenes.crear` en sus locales). Suma `formularios.ver` (solo ver) porque la OT lleva formularios.
- **Encargado del local:** ve los técnicos **solo para mirar** (sabe que ya está avisado). No los firma, no los cierra, no
  escribe ni sube fotos. Los cierra quien gestiona.
- **El técnico que reportó** ve el estado y las fotos de lo suyo y recibe los avisos, sin permisos de tickets.

## Alternativas descartadas
- Una pantalla o una tabla aparte: el coordinador tendría dos bandejas y habría que duplicar OT, avisos y reportes.
- Pedirle la firma al encargado: el problema no lo pidió el local.

## Consecuencias
- Tratar distinto a los dos tipos (tiempos, reportes, reglas) queda para más adelante: el dato ya está separado.
- El técnico lee las respuestas en Avisos; todavía no puede contestar un mensaje del ticket desde la app.
- Migración `20261231005000_tickets_tecnicos.sql`, prueba pgTAP `116_tickets_tecnicos.sql`, recorrido `problema` de la app.
