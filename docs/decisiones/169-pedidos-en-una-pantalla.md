# ADR 169 – Pedidos y entregas en una sola pantalla, sin autorizaciones

**Fecha:** 2026-12-29 · **Estado:** aceptada · Cambia las ADR 035, 083, 096, 129, 140, 141, 142 y 159

## Contexto
El dueño: "la gestión de solicitudes y entregas no me gusta, el procedimiento es trabado y poco ágil". Un pedido pasaba por dos
pantallas y cinco pasos (aprobar, preparar, elegir sitio y depósito, registrar, firmar). Además: "también puedo entregar sin que
figure en stock, porque a veces no se llegó a actualizar" y "no gestionamos nosotros las autorizaciones: todo figura como aprobado
por defecto y si hace falta rechazo o cancelo".

## Decisión
- **Una pantalla**, `/admin/solicitudes` ("Pedidos y entregas"): tarjetas en Por resolver, En compras y Falta firmar, y una tabla con lo
  cerrado. La alimenta `public.pedidos()`, que junta los pedidos y las entregas sin pedido. `/admin/entregas` redirige ahí.
- **Sin autorización:** `tipos_solicitud.requiere_aprobacion` pasa a `false` en todos y desaparece de la configuración. El estado `nueva` y
  el permiso `solicitudes.aprobar` siguen en la base por si alguna empresa lo necesita.
- **El stock informa, no frena:** la falta de stock ya no manda a compras ni impide entregar. El saldo puede quedar negativo; en Stock se
  ve **Falta ingreso** hasta cargar la compra.
- **Entregar en un toque:** todo lo que falta, en mano. Si nadie lo elige, `privado.deposito_para()` toma el depósito que alcanza para más
  renglones (luego el que tiene más, luego el central) y el lugar de retiro es el de ese depósito.
- **En compras también se entrega;** lo que falta sigue ahí (`privado.recalcular_solicitud`).
- **Lo que se retira lo cierra el técnico:** firma en su app al tenerlo, sin que el pañol toque **Registrar entrega**.
- **Deshacer** cancela la entrega mientras no esté firmada: vuelve el stock y el pedido.
- Los avisos dicen quién necesita qué, y a quien recibe le llega uno solo por entrega.
- Los botones salen de una sola función (`accionesDePedido`), igual en la tarjeta y en la ficha. La base vuelve a controlar permisos.

## Consecuencias
- Firma, historial, auditoría y movimientos de stock quedan igual que antes.
- Los números no cambian: SOL- para pedidos y ENT- para entregas. En la base, las tablas siguen llamándose `solicitudes` y `entregas_programadas`.
- Un depósito puede figurar en negativo: es la señal de que falta cargar un ingreso.
