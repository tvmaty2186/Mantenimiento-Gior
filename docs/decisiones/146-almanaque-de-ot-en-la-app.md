# ADR 146 – Almanaque de OT en la app en lugar de Mis OT

**Fecha:** 2026-12-21 · **Estado:** aceptada · **Reemplaza en parte:** ADR 121 (botón Mis OT del Inicio).

Pedido del dueño (21/12): "Como Mis OT ya va a estar dentro del informe diario, lo reemplazaría por el almanaque,
donde puedan ver cada día las OT que tienen programadas: tocan la fecha y les abre la lista con las OT de ese día,
las que ya hicieron y las futuras."

## Decisión
- En el Inicio de la app, el botón **Mis OT** pasa a ser **Almanaque** (ícono de calendario), con la misma burbuja y
  el mismo detalle ("4 abiertas").
- Pantalla **Almanaque**: el mes (‹ ›, lunes primero) y en cada día con OT un número con cuántas tiene; verde si ya
  están todas hechas. Hoy va resaltado y de entrada está elegido. Al tocar un día, abajo aparece **OT del (día)** con
  las tarjetas de siempre (tocar abre la OT); sin OT: "Sin OT para este día.". Al final,
  **Abiertas sin fecha**, para que no se pierda ninguna.
- Qué OT van en cada día (hora argentina): las programadas para ese día, de cualquier estado menos canceladas; las
  que no tienen fecha y se terminaron ese día, en el día que se terminaron.
- Consulta `ordenesDelMes` (con la sesión del técnico, RLS) y copia guardada por mes para verla sin señal.
- Se borra la pantalla **Mis OT**; la tarjeta **Lo que sigue** del Inicio queda.

## Pruebas
`utils/almanaque.test.ts` (día argentino, agrupado, canceladas fuera, día completo, rango del mes) e `inicio.test.ts`.
