# ADR 096 – Solicitudes v2: tipos y áreas configurables, reserva y descuento de stock, fotos

**Fecha:** 2026-12-15 · **Estado:** aceptada (pedido del dueño: "Dale hace todo", punto 3: solicitudes v2).

## Contexto
ADR 035 dejó pendiente: tipos y áreas configurables con reglas de derivación (RF-SOL-01/06), reserva de stock al
aprobar (RF-STK-04), descontar stock al entregar, fotos y aprobación opcional por tipo. Las categorías estaban fijas y
el pañol y compras eran "quien tenga el permiso".

## Decisión
- **Áreas** (`public.areas_solicitud`): nombre y función (`entrega` = sale del depósito, `compras` = se compra), con
  **integrantes** (`public.area_solicitud_miembros`). Los integrantes reciben los avisos de lo que llega al área; sin
  integrantes activos se avisa como antes, por permiso (`entregas.registrar` / `solicitudes.gestionar_area`). Actuar
  sigue dependiendo del permiso.
- **Tipos de pedido** (`public.tipos_solicitud`): nombre, categoría (de las de siempre), si **necesita aprobación**, si
  **lleva el local** y qué **área lo atiende**. Cada empresa arranca con Pañol y Compras y con un tipo por categoría
  (más "Servicio externo"), también las empresas nuevas.
- La solicitud guarda **tipo** y **área**. `crear_solicitud_v2` pide el tipo; si no necesita aprobación pasa directo a
  su área. La función vieja `crear_solicitud` (la usa la app) sigue andando: toma el primer tipo activo de la categoría.
- **Destino al aprobar:** el área del tipo. Si la empresa lleva control de stock (ADR 083) y no alcanza lo libre, va a
  compras. Sin control de stock va al área del tipo.
- **Reserva** (`public.stock_reservas`): al llegar a un área de entrega se aparta lo libre de cada renglón con artículo.
  `privado.stock_disponible` descuenta lo reservado. Se libera al pasar a compras, rechazar, cancelar o entregar.
- **Descuento:** el pañol elige **Para retirar** (sitio y depósito; sale del depósito cuando el técnico firma) o **En
  mano** (sale al registrarla, como ADR 083, y el técnico confirma en la app). Con control de stock pide el depósito.
- **Pasar a otra área** (`derivar_solicitud`): quien la tiene (o quien aprueba) la pasa a otra área; el estado sigue a
  la función del área y queda "Pasó a … " en el historial.
- **Fotos:** `archivos` acepta la entidad `solicitud`; sube y ve quien ve la solicitud.
- **Panel:** Solicitudes › **Tipos y áreas** (`/admin/solicitudes/configuracion`, con `configuracion.administrar`);
  en la ficha: área, **Reservado**, **Pasar a otra área**, Cómo se entrega / Sale del depósito y Fotos y archivos.
  Migración `20261215000400_solicitudes_v2.sql`.

## Consecuencias
- (+) Cada empresa arma sus tipos y áreas; el stock pedido queda apartado y se descuenta al entregar.
- (−) Si se cancela una entrega en mano, el stock vuelve pero la reserva no se rehace sola: se vuelve a controlar al
  preparar otra vez.
- La app sigue pidiendo por categoría; elegir tipo y subir fotos desde la app queda para otra versión.
- Pruebas: `supabase/tests/database/053_solicitudes_v2.sql`, `023_solicitudes.sql`, `e2e/solicitudes.spec.ts`.
