# ADR 155 – Cuadrillas en vivo y vehículos

**Fecha:** 2026-12-24 · **Estado:** aceptada (los vehículos por día los reemplaza ADR 156) · **Relacionada:** ADR 154 (cuadrillas), 047 y 152 (seguimiento), 132 (técnicos a cargo).

## Contexto
Pedido del dueño (24/12): una pantalla para ver en tiempo real dónde está cada técnico (en un local o en viaje), moverlo de
cuadrilla ahí mismo y saber si la cuadrilla tiene vehículo. Los vehículos rotan: no son de una persona. Hasta ahora había
solo un texto libre "Vehículo a cargo" en el legajo.

## Decisión
- **Pantalla `Cuadrillas en vivo`** (`/admin/tecnicos/en-vivo`), en dos vistas: **Dibujo** (los lugares con su cartel, los
  técnicos en la puerta con el chaleco del color de su cuadrilla y la calle con los que viajan) y **Mapa**. Se actualiza sola
  cada 30 segundos, salvo mientras se arrastra o se elige algo. No muestra todos los locales: solo donde hay alguien, donde
  va alguien o donde hay pedidos sin asignar (hasta 6; del resto, la cantidad).
- **Qué hace cada uno sale de lo que ya se guarda** (posiciones, llegadas y salidas, OT y cuadrillas); no se pide nada nuevo
  al técnico. Las reglas están en `packages/shared/src/en-vivo.ts`: sin posición en 35 minutos es **sin señal**; fuera de un
  lugar es **en viaje**, o **detenido** si no se mueve.
- **Mover cambia la cuadrilla, no la OT.** Los técnicos asignados a una OT se siguen cambiando en la OT.
- **Vehículos:** lista de la empresa (`vehiculos`) y uso por día (`vehiculo_usos`), de una cuadrilla o de un técnico que anda
  solo, con quién maneja. Un vehículo lo tiene uno solo a la vez. Queda la historia de quién llevó cada uno y a qué hora.
  Al terminar la cuadrilla se libera; quien ya tenía uno y entra a una cuadrilla sin vehículo, lo aporta.
- **Quién elige:** quien gestiona cuadrillas puede dárselo a otro aunque esté tomado. El técnico, desde la app, dice en cuál
  salió, pero no le saca el vehículo a otro: ve quién lo tiene y se lo pide al coordinador.
- **Permisos nuevos:** `cuadrillas.ver_en_vivo` (Administrador y Coordinador, empresa; Supervisor regional, solo sus técnicos
  a cargo) y `vehiculos.administrar` (Administrador y Coordinador). El **Encargado de local no participa ni ve nada**.
- **Los dibujos son iguales para todos** (solo cambia el tono del pelo, al azar por persona): no se deduce cómo es nadie.

## Consecuencias
- La ubicación depende del teléfono: quien no tiene la app o la señal aparece "Sin señal" o "Sin ubicación hoy", y su
  cuadrilla en **Cuadrillas sin señal**, desde donde también se la gestiona.
- Las solapas de la ficha dependen de los permisos: **Herramientas** pide `herramientas.ver`; **Ropa** y **EPP**, `entregas.ver`.
- El texto "Vehículo a cargo" del legajo queda como estaba; el vehículo del día es el de esta lista.
