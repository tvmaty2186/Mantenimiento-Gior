# ADR 141 – Entregas muestra todas las solicitudes activas y el técnico manda fotos al pedir

**Fecha:** 2026-12-19 · **Estado:** aceptada · **Completa:** ADR 129 (entregas parciales) y ADR 069 (pedir desde la app).

Pedidos del dueño (19/12): "voy a Entregas para entregar las cosas que tengo con solicitud y solo me aparece la
pintura… desde ahí mismo me iba a mostrar todo, iba a poder ir inclusive a aprobarla", y "el técnico hace la
solicitud y a él no le dejás cargar la foto… la foto la tiene que cargar el que pide; en todo caso, a los dos".

## Decisión
- **Pedidos para entregar** (`public.solicitudes_para_entregar`) incluye también las solicitudes **Nueva**, con
  todos sus renglones (de catálogo o texto libre) y `puedo_aprobar` (la regla de `puedo_aprobar_solicitud`). La fila
  "Nueva" tiene **Aprobar** (lleva a Acciones de la solicitud) o dice "Espera aprobación"; una vez aprobada, **Entregar**.
- **Fotos del técnico:** en la app, **Pedir materiales** suma hasta 4 fotos (cámara o galería, se achican antes de
  subir). Se suben a `archivos` con entidad `solicitud` después de crearla (la política ya permitía subir a quien ve la
  solicitud); si una falla, el pedido igual queda hecho y se avisa. En el panel siguen **Fotos y archivos** para quien
  gestiona: pueden cargar fotos los dos.

## Consecuencias
- Prueba pgTAP 083; e2e de Entregas con una solicitud Nueva. App por EAS.
