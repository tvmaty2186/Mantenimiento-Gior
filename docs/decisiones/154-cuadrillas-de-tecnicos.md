# ADR 154 – Cuadrillas de técnicos

**Fecha:** 2026-12-24 · **Estado:** aceptada · **Relacionada:** ADR 144, 150 y 151 (informe diario), ADR 132 (técnicos a cargo).

## Contexto
Los técnicos trabajan muchas veces de a dos o tres y los grupos cambian todos los días. Cada uno cargaba la misma tarea
en su informe diario, y el coordinador no veía quién andaba con quién. Pedido del dueño (22/12): que las armen los
coordinadores o los propios técnicos, con confirmación del compañero.

## Decisión
- **La cuadrilla es de un día** (`cuadrillas`, `cuadrilla_integrantes`): tiene número y color del día (iguales en la
  tabla de Técnicos, en Cuadrillas y en la app) y termina sola con el día, o antes si queda uno solo o la terminan.
- **Quién:** permiso nuevo `cuadrillas.gestionar`. Administrador y Coordinador (empresa) y Supervisor regional (sus
  técnicos a cargo) arman, mueven, sacan y terminan, hasta 31 días antes. El **Técnico** (propio) solo arma la suya, la
  de hoy, y necesita que el compañero confirme; nunca mueve a otros. El **Encargado de local no participa ni las ve**.
- **Confirmación:** a quien suman le llega un aviso y lo confirma en la app. Quien elige a alguien que ya está en una
  cuadrilla pide sumarse, y le confirma cualquiera de los que están. Al confirmar sale de la que tenía ese día.
- **Una sola tarea, no copias** (`tarea_participantes`): lo que carga uno sale en el informe de los que están
  confirmados, con "Cargada por…". Si uno la corrige, cambia para todos; la borra solo quien la cargó; los demás pueden
  tocar **No estuve en esta**. Los materiales de la tarea se cuentan una sola vez, en el informe de quien la cargó. Quien
  confirma más tarde recibe lo cargado desde que lo sumaron.
- Los cambios pasan solo por funciones (`armar_cuadrilla`, `sumar_a_cuadrilla`, `responder_cuadrilla`,
  `salir_de_cuadrilla`, `terminar_cuadrilla`, `salir_de_tarea`); las tablas no aceptan escrituras directas.
- **Panel:** adentro de Técnicos (submenú **Cuadrillas**) y desde la tabla, con clic derecho o los tres puntos. El
  supervisor regional, que no ve Técnicos, tiene **Cuadrillas** en el menú Personal.
- **App:** la misma tarjeta en Inicio y en Informe diario. Mientras está a la vista se actualiza cada 30 segundos.

## Consecuencias
- Hace falta señal para armar, confirmar o salir; sin señal se ve lo último guardado.
- Las OT no cambian de técnico por la cuadrilla: Nueva OT y Técnicos asignados ofrecen sumar al compañero de un toque.
- Los días pasados quedan guardados, con la hora en que entró y salió cada uno.
