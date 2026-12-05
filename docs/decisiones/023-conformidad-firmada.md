# ADR 023 – Conformidad del encargado con firma dibujada

**Estado:** Aceptada · **Fecha:** 2026-12-05

## Contexto
RF-TCK-06 y RF-APP-09: al terminar el trabajo, el encargado del local firma que quedó bien (o que no),
como un remito sin papel. Todavía no hay Storage ni app móvil, pero la firma se puede hacer desde el panel,
que también se usa en el celular.

## Decisión
- Tabla `conformidades`, **evidencia inmutable** (ADR 006): solo se inserta con `public.firmar_conformidad()`;
  no hay políticas ni permisos de insert, update o delete, y un trigger impide cambios. Una corrección es una
  firma nueva; vale la última y las anteriores quedan a la vista.
- **Dos formas de firmar, una sola función:**
  - El encargado con su sesión (permiso `tickets.firmar_conformidad` en el local), desde su ticket, con la OT
    en curso o finalizada. Queda como `firmante_usuario_id`.
  - En el celular del técnico asignado (`ordenes.ejecutar`), con la OT en curso: el encargado escribe su nombre
    y firma. `firmante_usuario_id` queda vacío; `registrado_por` es el técnico.
- **La firma se guarda como trazos** (JSON de puntos enteros en un lienzo fijo de 600 × 200), no como imagen:
  pesa poco, no necesita Storage, se dibuja igual en web y en la app y se valida en la base
  (`privado.firma_valida`) y en `@gior/shared` (`firmaValida`) con las mismas reglas (1–60 trazos, 10–6000 puntos,
  dentro del lienzo).
- **Accesibilidad:** quien no puede dibujar marca "Firmo escribiendo mi nombre"; el nombre vale como firma
  (`firma_escrita`). La firma dibujada tiene "Borrar firma".
- Se guarda la **hora del servidor** y una **huella SHA-256** de todo el contenido; se emite el evento
  `conformidad.firmada`. Si no está conforme, el comentario es obligatorio.
- El encargado no ve las OT; `public.ot_para_conformidad()` le muestra solo número, título, estado y si puede firmar.

## Consecuencias
- Cuando esté la app (Fase 3) se agrega el sello de ubicación (`sello_ubicacion_id`) y la firma sin conexión.
- Pendiente: exigir la conformidad para finalizar según el tipo de OT (doc 07 §1), comprobante PDF y
  avisar a la coordinación cuando alguien firma "no conforme".
