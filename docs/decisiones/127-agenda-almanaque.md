# ADR 127 – Agenda como almanaque: mes, semana y día, con estados, filtros y búsqueda

**Fecha:** 2026-12-19 · **Estado:** aceptada (pedido del dueño: "un almanaque con vista de los 30 días, seleccionable
semana o día, con el estado actualizado de cada OT, con filtros y búsqueda")

## Contexto
La agenda (`/admin/agenda`) era solo una semana con una fila por técnico activo. La revisión del 19/12 encontró:
OT invisibles (asignadas a alguien fuera de la lista de técnicos activos: inactivos, admins, "PRUEBA Técnico", ej.
OT-000003), vencidas sin marca, atrasadas de semanas anteriores fuera de vista, sin filtros, 224 "Sin turno" de ruido,
OT sin fecha que no se podían llevar a un día, nada en el celular para moverlas, el permiso `agenda.editar` sin uso y
todas las OT de la empresa cargadas cada vez. El doc 02 (RF-OT-03) y el doc 11 ya pedían día/semana/mes y colores
por estado.

## Decisión
- **Tres vistas** con la dirección `?vista=mes|semana|dia&fecha=AAAA-MM-DD` (los enlaces viejos `?semana=` siguen
  andando). **Mes**: grilla lunes a domingo con semanas completas; cada día muestra hasta 3 OT y "+N más" (abre el
  día). En el celular, puntos de color por día y, al tocarlo, sus OT abajo. **Semana**: una columna por día; en la
  compu, botón **Por técnico** con una fila por técnico que **tiene OT o turno** esos días (aunque esté inactivo o
  sea admin) y "Sin asignar". **Día**: las OT por hora con todo el detalle y **Turnos del día**.
- **Estado al día**: cada OT con color, ícono y texto de su estado (nunca solo color), y marcas **Vencida** (pasó la
  fecha límite y sigue abierta) y **Atrasada** (estaba para un día que ya pasó). Botones por estado con la cantidad,
  que filtran al tocarlos, y **Referencias**.
- **Búsqueda** (sin tildes, cada palabra en cualquier orden) por número, título, local, técnico, equipo, tipo de
  equipo y especialidad. **Filtros**: local, técnico (con "Sin asignar"), tipo de equipo, equipo, estado, prioridad,
  tipo (preventiva/correctiva), especialidad, "Solo vencidas o atrasadas" y "Ocultar validadas y canceladas".
  Se filtra en el navegador (sin recargar). Vista, filtros y "Por técnico" se guardan como preferencia
  (`agenda:preferencias`); lo buscado no.
- **Atrasadas de antes** (abiertas programadas antes de las fechas que se ven) y **Sin fecha programada** al pie, con
  los mismos filtros.
- **Mover**: arrastrar a otro día (compu) o **Cambiar día** en la tarjeta (celular y teclado), también desde Atrasadas
  y Sin fecha. Una OT sin fecha queda ese día a las 09:00. Pide `agenda.editar` u `ordenes.crear`; la base sigue
  revisando el permiso de editar la OT en su local, la versión y que no esté validada ni cancelada.
- **Datos**: `Repositorio.ordenesAgenda(empresa, desde, hasta)` trae solo las OT de esas fechas (cualquier estado),
  las abiertas atrasadas y las abiertas sin fecha, con sus equipos y tipo de equipo (tres consultas chicas).
  La lógica (rangos, filtros, búsqueda, vencida/atrasada, filas por técnico) está en `lib/agenda.ts`, sin React, para
  reusarla en la app de técnicos, la IA o una API externa.
- Sin migraciones.

## Consecuencias
- (+) Ninguna OT queda fuera de la vista; se ve el mes entero y el estado de cada OT de un vistazo.
- (+) Carga solo lo necesario.
- (−) Quien tiene `agenda.editar` pero no puede editar OT en ese local ve el botón y la base le avisa que no tiene
  permiso. Una función de base propia para mover desde la agenda queda para cuando haga falta.
- Pruebas: `lib/agenda.test.ts` y `e2e/agenda.spec.ts`; diseño en `e2e/diseno.spec.ts` (Agenda mes, semana y día).
