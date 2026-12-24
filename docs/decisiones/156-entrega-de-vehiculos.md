# ADR 156 – Entrega de vehículos entre técnicos

**Fecha:** 2026-12-24 · **Estado:** aceptada · **Relacionada:** ADR 155 (vehículos por día; esta la cambia), 154 (cuadrillas).

## Contexto
Pedido del dueño (24/12): que cada técnico tome o entregue un vehículo desde la app, con un control corto (limpieza,
combustible, aceite, agua, ruedas y kilómetros), que el anterior se entere de cómo lo recibieron, y que en el panel se vea el
último estado, quién lo usó cada día, las multas y las cosas que hay que hacerle (service, lavado). Si el vehículo cambia de
mano, lo pendiente va con el vehículo.

## Decisión
- **Un responsable por vehículo**, desde que lo recibe hasta que lo recibe otro o queda libre. No vence a la noche: reemplaza
  el uso por día de ADR 155 (`vehiculo_usos` y `asignar_vehiculo` se eliminaron; lo ya anotado pasó a la historia, sin control). Cada técnico tiene uno por vez.
- **Cambia de mano cuando el que recibe completa el control.** Si Juan se lo entrega a Luis, sigue siendo de Juan hasta que
  Luis lo recibe. Si Luis lo toma directo (libre o de otro), cambia en el momento y al anterior le llega el aviso.
- **El anterior contesta** "Está bien" o "No fue así"; las dos versiones quedan en la historia. Si algo vino mal, se avisa a
  quien administra vehículos.
- **Los kilómetros no bajan** ni saltan más de 20.000 de una vez: así se detecta un número mal escrito.
- **Pendientes** (`vehiculo_eventos`): a mano o por regla (`vehiculo_reglas`: cada N km, al llegar a N km o cada N meses, con
  aviso previo). Son del vehículo, no de la persona: al cambiar de mano se avisa al nuevo. Las reglas se revisan al cargar
  kilómetros y una vez por día (`gior-vehiculos`).
- **Multas** (`vehiculo_multas`): con el día y la hora, el sistema propone quién lo tenía. Le llega a esa persona, que contesta
  "Enterado" o "No era yo". Es informativo: no se descuenta ni se acepta nada con ese botón.
- **La cuadrilla usa el vehículo de sus integrantes**: no hay que elegirlo aparte.
- **Permisos:** los mismos de ADR 155. `vehiculos.administrar` ve y maneja todo; quien gestiona cuadrillas puede dárselo a un
  técnico a cargo; el técnico solo maneja el suyo. El Encargado de local no ve nada de esto.

## Consecuencias
- Todo pasa por funciones de la base; nadie escribe directo en las tablas.
- Dárselo a alguien desde el panel también espera a que lo reciba: hasta entonces dice "falta que lo reciba".
- Sin señal, la app muestra lo último guardado, pero para tomar o entregar hace falta conexión.
