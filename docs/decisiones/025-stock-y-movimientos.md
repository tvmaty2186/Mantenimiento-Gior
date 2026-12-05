# ADR 025 – Stock: artículos, depósitos y movimientos inmutables

**Estado:** Aceptada · **Fecha:** 2026-12-05

## Contexto
Fase 6 empieza por saber qué repuestos, insumos y EPP hay y dónde (pañol central, depósitos, camioneta de
cada técnico), y avisar cuando algo baja del mínimo. Las solicitudes, reservas, préstamos y entregas con firma
se construyen arriba de esto.

## Decisión
- `articulos` (código único por empresa en mayúsculas, categoría, unidad, stock mínimo) y `depositos`
  (central, secundario o **móvil del técnico**, que lleva su técnico) son catálogos editables, con
  `articulos.administrar`.
- **El saldo no se guarda: es la suma de los movimientos** (`stock_saldos`, vista con `security_invoker`, así RLS
  se aplica igual). `stock_movimientos` es **evidencia inmutable**: no se edita ni se borra; una corrección es un
  ajuste nuevo.
- Todo movimiento pasa por **`public.mover_stock()`**: ingreso, egreso, transferencia (dos movimientos con el mismo
  `grupo_id`) y **ajuste por recuento** (se carga lo contado y se guarda la diferencia; pide motivo y el permiso
  `stock.ajustar`). Toma un candado por artículo y depósito para que dos egresos juntos no dejen el saldo negativo,
  y no deja sacar más de lo que hay.
- Permisos existentes: `stock.ver`, `stock.mover`, `stock.ajustar`, `articulos.administrar`.
  El técnico todavía no ve el stock (lo verá desde sus solicitudes y su depósito móvil).
- Panel: listado estilo Excel con una columna por depósito y estado (sin stock / bajo el mínimo / con stock),
  ficha del artículo con saldo por depósito y últimos movimientos, alta de movimientos y depósitos, y exportación a Excel.

## Consecuencias
- Si la cantidad de movimientos crece mucho, se agrega una tabla de saldos mantenida por trigger o una vista
  materializada; la interfaz no cambia.
- Pendiente: reservas al aprobar solicitudes, consumo en OT, herramientas individuales y préstamos, EPP por técnico
  y entregas con firma (usando el mismo panel de firma del ADR 023).
