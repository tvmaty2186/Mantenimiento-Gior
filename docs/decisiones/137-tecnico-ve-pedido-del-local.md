# ADR 137 – El técnico ve en la app lo que mandó el local

**Fecha:** 2026-12-19 · **Estado:** aceptada · **Completa:** ADR 131 (reporte guiado) y ADR 135 (videos del reporte).

El dueño aceptó (19/12) que el técnico vea en la app las fotos y videos del reporte del local, para llegar sabiendo qué
pasa, si hay peligro y a quién llamar.

## Decisión
- En el **Detalle de la OT** de la app, si la OT nació de un pedido del portal, aparece **Lo que mandó el local**:
  peligro (resaltado en rojo), qué pasa, lo que escribió el local, horario para ir, contacto con **Llamar**, las fotos
  (miniaturas; al tocar se abren grandes) y **Ver video N** por cada video (se abre en el reproductor del celular, con
  un enlace firmado de 10 minutos; las fotos, de 1 minuto).
- **Acceso justo:** el técnico sigue sin `tickets.ver`. La función `public.pedido_de_ot(ot)` (security definer)
  devuelve el pedido solo si la persona puede ver esa OT (`privado.puede_en_ot('ordenes.ver', ot)`).
  `privado.puede_ver_entidad` suma, para tickets, `privado.ve_ot_del_ticket`: quien ve la OT ve los archivos del
  ticket que la originó (fila de `archivos` y objeto de Storage). No puede listar tickets ni ver otros.
- Sin conexión la sección no aparece y la OT sigue andando igual (no se guarda para usar sin señal: los videos pesan).
- Solo JavaScript en la app: se publica con una actualización EAS, sin APK nueva.

## Consecuencias
- Migración `20261219001700_pedido_de_ot_app.sql`; prueba pgTAP 079 (el técnico asignado ve contacto, peligro y el
  video; otro técnico no ve nada; nadie gana acceso general a tickets).
- App: `src/lib/pedido.ts`, `src/utils/pedido.ts` (con prueba), `src/components/pedido-local.tsx`.
