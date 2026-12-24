# ADR 083 – Entregas en mano con confirmación del técnico y control de stock opcional

**Fecha:** 2026-12-13 · **Estado:** aceptada (pedido del dueño)
**Cambio (ADR 159):** todo lo que recibe el técnico, también herramientas y retiros, lo firma en su app.

## Contexto
El dueño va a empezar sin cargar el inventario (lleva mucho tiempo), pero igual quiere dejar registrado qué se le
entrega a cada técnico (EPP, ropa, insumos, repuestos, herramientas sueltas). Las entregas existentes (ADR 059) eran
para **retirar en un pañol**: el técnico llega, el GPS avisa y firma ahí. Pidió otro camino: el pañolero dice "le di
los zapatos a Juan", al técnico le llega "Juan Pérez te entregó los zapatos", toca **Confirmar**, firma y queda la
constancia.

## Decisión
- **Control de stock opcional por empresa** (`empresas.usa_stock`, por defecto `false`; las empresas que ya tienen
  movimientos quedan en `true`). Se cambia en **Mi empresa › Control de stock** ("Llevo el control de stock").
  Sin control: el menú dice **Artículos**, sin alertas ni cantidades, movimientos ni depósitos; los artículos se usan
  igual para entregar.
- `entregas_programadas.modo`: `retiro` (como antes, con sitio) o `en_mano` (sin sitio). Alta con
  `public.registrar_entrega_en_mano`: si la empresa lleva stock y hay artículos, pide el depósito, valida el saldo y
  descuenta en el momento (egreso con `grupo_id` = la entrega). Al técnico le llega el aviso
  `entrega.para_confirmar`: "‹Nombre Apellido› te entregó: ‹resumen›".
- El técnico confirma con `public.confirmar_entrega(entrega, firma)` (solo él, firma por trazos de ADR 023): se
  guarda en `entrega_recepciones` (inmutable) con quién entregó y quién recibió, y a quien entregó le llega
  `entrega.recibida`. Si no le llegó: `public.rechazar_entrega(entrega, motivo)` la cancela, devuelve el stock
  (ingresos inversos, nunca se borra un movimiento) y avisa `entrega.rechazada`. Cancelarla desde el panel también
  devuelve el stock.
- Una entrega en mano no se edita: se cancela y se carga de nuevo.
- La app muestra lo pendiente con `public.entregas_para_confirmar(empresa)` (el técnico no ve artículos ni usuarios):
  desde el aviso (**Confirmar**) o en **A mi cargo › Entregas por confirmar**; la firma viaja como trazos.
  En el panel el técnico confirma en la ficha de la entrega.

## Consecuencias
- (+) Se puede registrar todo lo que se entrega desde el primer día, con constancia firmada, sin inventario.
- (+) Al activar el control de stock, cada entrega en mano descuenta sola.
- (−) Las entregas para retirar en un pañol todavía no descuentan stock. Las herramientas con código siguen su propio
  préstamo/asignación (ADR 036/069).
- Pruebas: `supabase/tests/database/046_entregas_en_mano.sql`, `apps/web/e2e/entregas-en-mano.spec.ts`,
  `apps/mobile/src/utils/entregas.test.ts`.
