# ADR 192 – Un pedido de materiales de la app entra una sola vez

**Fecha:** 2026-12-31 · **Estado:** aceptada

## Contexto
Si la señal se cortaba después de que la base creaba el pedido y antes de que llegara la respuesta, la app creía que no
había salido, lo guardaba en la cola y lo mandaba otra vez: el pañol veía dos pedidos iguales (anotado en el ADR 180).
También pasaba al tocar **Enviar** o **Volver a mandar** después de una falla del servidor.

## Decisión
- Cada pedido lleva un número propio (`operacion`) **desde el primer intento con señal**, y lo conserva en la cola y en
  **Volver a mandar**. Las otras acciones de la cola cambian de número al reintentarse porque la base recuerda su
  rechazo; los rechazos de pedidos no se anotan.
- Función nueva `public.pedir_materiales()` (migración `20261231002000`): anota el número en `public.operaciones`
  (ADR 062) y crea el pedido en la misma transacción. Si el número ya está, contesta con el pedido que creó. Si llegan
  dos a la vez, el segundo espera al primero. El número de otra persona se rechaza.
- En la pantalla, enviar otra vez **lo mismo** repite el número; si se cambió algo, es otro pedido.

## Consecuencias
- `crear_solicitud()` y `crear_solicitud_de_tarea()` no cambian: las usa la app que todavía no se actualizó.
- Dos pedidos iguales hechos a propósito, cada uno desde su pantalla, siguen entrando los dos.
- Si se corta la respuesta y la persona **cambia** el pedido antes de enviarlo de nuevo, entran los dos: se prefiere no
  perder el cambio.
- Pruebas: pgTAP 113 y unitarias de la cola y del intento.
