# ADR 139 – Ficha de la solicitud clara, sin stock si no se usa, y el administrador aprueba la suya

**Fecha:** 2026-12-19 · **Estado:** aceptada · **Cambia:** ADR 103 (quién aprueba la solicitud propia).

Pedidos del dueño (19/12, con captura de SOL-000003): "no encuentro el botón para aprobar"; "por ahora no vamos a
usar stock e inventario… que no me esté recordando que tengo o no tengo stock"; "la lista de materiales pedidos…
una tabla clara, con número de ítem, cantidad, unidad".

## Qué pasaba
- ADR 103 impedía aprobar la propia solicitud si **cualquier otra** persona podía aprobarla. En Gior los
  coordinadores aprueban, así que el administrador no podía aprobar lo que él mismo pedía y no veía **Aprobar**.
- El aviso "No alcanza el stock de algún renglón…" y la columna "En pañol" dependían solo del permiso `stock.ver`,
  sin mirar si la empresa usa control de stock.
- Los renglones eran una lista con insignias, difícil de leer de un vistazo, y las Acciones quedaban abajo de todo.

## Decisión
- **Quién cuenta como "otro":** si quien pidió es administrador (`roles.administrar`), solo otro administrador.
  Si no hay otro administrador, la aprueba él mismo. Para el resto sigue ADR 103 (nadie aprueba la suya si hay otro
  que pueda). Cambia solo `privado.otro_aprueba_solicitud` (migración `20261219001900`), que usan
  `puedo_aprobar_solicitud` y `cambiar_estado_solicitud`; el modo demo replica la regla.
- **Sin control de stock** (`empresas.usa_stock` falso) la ficha y la nueva solicitud no muestran nada de stock:
  ni el aviso, ni "En pañol", ni "Reservado", ni "En stock" en la lista de artículos.
- **Tabla Lo pedido** (`TablaItemsSolicitud`): tabla simple (no la grilla de datos), con Ítem, Descripción, Talle,
  Cantidad (grande) y Unidad; con entregas suma Entregado, En camino y Falta. En el celular el talle y la unidad van
  debajo para que entre sin desplazar. Va dentro de **Qué se pide**, con la cantidad de ítems al lado del título,
  y **Acciones** queda justo debajo.

## Consecuencias
- Las solicitudes del administrador en Gior (SOL-000002 y SOL-000003) se pueden aprobar desde su ficha.
- Prueba pgTAP 081; las e2e de solicitudes y entregas parciales leen la tabla nueva.
