# ADR 036 – Herramientas con código, asignaciones y préstamos

**Fecha:** 2026-12-05 · **Estado:** aceptada (RF-STK-07, 08, 08a–08f)
**Cambio (ADR 158):** todo lo que recibe el técnico, también herramientas y retiros, lo firma en su app.

## Contexto
El pañol entrega herramientas caras (taladros, pinzas, manómetros) que tienen que volver. Hasta ahora solo se podían
anotar como texto en una entrega programada (ADR 027), sin saber quién las tiene, hasta cuándo ni cómo volvieron.

## Decisión
- Tabla `herramientas`: código único por empresa (va en el QR, se guarda en mayúsculas), nombre, marca, nº de serie,
  modalidad permitida (`asignacion` / `prestamo` / `ambas`), plazo del préstamo en días y estado
  (`disponible`, `asignada`, `prestada`, `en_reparacion`, `baja`, `extraviada`). El estado no se escribe directo: solo
  con las funciones. No depende del catálogo de artículos (cada herramienta es una unidad, no un saldo).
- `asignaciones_herramienta`: quién la tiene, modalidad, motivo, desde, devolución prevista (solo préstamo), cuándo
  volvió, quién la recibió y cómo (`ok` / `danada` / `incompleta` / `no_devuelta`). Una sola abierta por herramienta
  (índice único parcial). Se escribe solo con las funciones.
- `herramienta_movimientos` (evidencia inmutable): entrega, devolución, extensión y cambio de estado, con nombre y
  firma (trazos o "firmo escribiendo mi nombre"), hora del servidor y huella SHA-256 del contenido.
- Funciones: `entregar_herramienta` (firma obligatoria; préstamo con fecha, por defecto el plazo de la herramienta),
  `devolver_herramienta` (ok → disponible; dañada o incompleta → en reparación; no devuelta → extraviada, sin firma;
  nota obligatoria si no volvió bien), `extender_prestamo` (fecha posterior, reinicia los avisos) y
  `cambiar_estado_herramienta` (solo si nadie la tiene; motivo obligatorio salvo para volver a disponible).
  Todas piden `herramientas.administrar`.
- Quién ve: `herramientas.ver` con alcance empresa o `herramientas.administrar` ven todo; el técnico (alcance propio)
  ve las herramientas que tiene o tuvo y sus propios movimientos.
- Avisos (ADR 030): `herramienta.entregada`, `herramienta.por_vencer` (24 h antes) y `herramienta.vencida` al técnico;
  `herramienta.vencida_panol` a quien administra herramientas. `privado.avisar_prestamos()` corre cada hora con pg_cron.
- Pantalla "Qué tiene cada técnico": herramientas abiertas (primero los préstamos vencidos) y la ropa y EPP de las
  entregas firmadas (RF-STK-08e/f).

## Pendiente
Etiqueta QR imprimible y escaneo desde la app, comprobante PDF, ~~entrega de herramientas desde una solicitud~~ (hecho, ADR 097),
vencimiento y reposición de EPP, y aviso al desactivar a un técnico con cosas a cargo.
