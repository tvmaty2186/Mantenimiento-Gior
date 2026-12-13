# ADR 081 – Etiquetas QR de herramientas

**Fecha:** 2026-12-13 · **Estado:** aceptada (pendiente: "herramientas: etiqueta QR imprimible", RF-STK-07)

## Contexto
Cada herramienta tiene un código propio (por ejemplo `TAL-01`), pero no había forma de imprimirle una etiqueta.
En el pañol y en las auditorías hace falta identificarla rápido y abrir su ficha (quién la tiene, desde cuándo).

## Decisión
- Pantalla `/admin/herramientas/etiquetas`: una etiqueta por herramienta (QR, código y nombre), 4 por fila al
  imprimir en A4. Sin `?id=` trae todas menos las dadas de baja; con `?id=` solo esa.
- El QR abre la ficha de la herramienta en el panel (`/admin/herramientas/<id>`), con la misma dirección base que las
  etiquetas de equipos (`GIOR_URL_PUBLICA`). Ver la ficha pide sesión y permiso, como siempre.
- Botones: **Imprimir etiquetas** en Herramientas y **Imprimir etiqueta QR** en la ficha de cada herramienta.
- Sin migraciones: el QR sale del id, que no cambia.

## Consecuencias
- (+) El pañol puede etiquetar todas las herramientas de una vez y reimprimir una sola si se rompe.
- (−) La app de técnicos todavía no lee estos QR para elegir una herramienta en una auditoría: se busca por código.
- Pruebas: `e2e/etiquetas.spec.ts` ("las herramientas tienen su hoja de etiquetas, y cada ficha la suya") y la
  pantalla en `e2e/diseno.spec.ts`.
