# ADR 108 – Arreglos chicos del informe: OT desde ticket, asignación, planes, unidades e historial

**Fecha:** 2026-12-16 · **Estado:** aceptada (pedido del dueño: "Repara todo lo del informe"; sigue al ADR 107).

## Contexto
El informe de prueba del panel (15/12) dejaba cinco cosas incómodas: crear la OT desde un ticket obligaba a
volver a entrar para asignar; la asignación pedía un botón más; los planes no tenían técnico; la unidad de los
artículos era texto libre; y el historial mostraba nombres internos, filas con "—" o "Otro registro", la solicitud
como "1", un filtro de tipo de 53 opciones sin buscador y no dejaba filtrar por "Sistema" ni por personas borradas.

## Decisión
- **OT desde ticket:** "Crear OT" abre un formulario corto con Técnicos (opcional) y Programada para (opcional). Se
  usan las mismas sugerencias que en Nueva OT. Asigna solo quien tiene `ordenes.asignar`.
- **Asignación:** se guarda sola medio segundo después de elegir ("Guardando la asignación…").
- **Técnico en planes:** columna `planes_mantenimiento.tecnico_id` (migración `20261216000500_plan_con_tecnico.sql`)
  validada por disparador (tiene que ser técnico de la empresa). `privado.crear_ot_plan` deja la OT **Asignada** con
  ese técnico como principal, con su historial y su aviso; así lo hacen igual el cron y "Generar OT ahora".
- **Unidades:** lista fija `UNIDADES_ARTICULO` en `@gior/shared` (u, par, juego, caja, … kg, g). Se guarda el mismo
  código corto de antes, así que no hace falta migración; una unidad vieja que no está en la lista se sigue viendo.
  Importar desde Excel sigue aceptando texto.
- **Historial:** `lib/historial.ts` nombra más tablas y campos, oculta columnas internas, muestra los valores en
  palabras ("En curso") y "Otro registro (vinculado)" en lugar de identificadores. Las filas con número dicen
  "OT-000012 · Título"; las demás, el registro con número al que pertenecen, la persona y la fecha. "Qué cambió"
  muestra "Dato: antes → después". El filtro Persona suma "Sistema (automático)" y "Personas que ya no están"; quien
  ya no está se ve como "Persona borrada" (antes decía "Sistema"). Los filtros tienen buscador y, al llegar a 1.000
  cambios, **Ver los anteriores** sigue con los días anteriores.

## Consecuencias
- Un plan con técnico genera OT que el técnico ve en la app sin que nadie las asigne.
- El historial hace unas consultas más (nombres y números de OT, tickets, solicitudes y entregas) por cada lista.
- La app de técnicos recibe los textos nuevos por EAS Update.
