# ADR 144 – Informe diario del técnico

**Fecha:** 2026-12-21 · **Estado:** aceptada · **Se apoya en:** ADR 094 (llegadas a locales), ADR 116/125 (jerarquía de roles).

Pedido del dueño (21/12): "Durante el día cada técnico va realizando distintas tareas, algunas programadas, como las
OT, otras más urgentes, como los tickets asignados por el coordinador. Pero él también, como autónomo, puede hacer
alguna tarea que vio necesaria… en la app falta un botón **Informe diario** donde figuren las OT asignadas, pero el
técnico debe poder agregar tareas que no necesariamente son OT: dónde la hizo y qué hizo. El administrador, en el
panel, dentro de cada técnico puede ver cada día y entrar al informe diario de cada técnico."

## Decisión
- **Lo que sale solo** (no se carga dos veces): las OT del técnico de ese día (programadas, empezadas o terminadas ese
  día, o con algo que él anotó en su historial ese día; las que vienen de un pedido del local llevan **De un pedido**)
  y sus llegadas y salidas de locales (ADR 094). El día se cuenta en hora de Argentina.
- **Lo que suma el técnico:** tabla nueva `tareas_diarias` (empresa, técnico, fecha, local **o** lugar libre, qué hizo).
  Solo carga, corrige y borra las suyas, y solo de **hoy o ayer** (para completar a la mañana lo que olvidó la noche
  anterior); después el informe queda fijo. Necesita señal (no entra en la cola sin conexión: es una nota, no una evidencia).
- **Funciones** `public.informe_diario(empresa, técnico, día)` (todo junto en un JSON) e
  `public.informe_diario_dias(empresa, técnico, desde, hasta)` (días con actividad y cuántas OT, tareas y llegadas;
  hasta 92 días), `security definer` y con el permiso `informe_diario.ver` sobre el técnico.
- **Permisos nuevos:** `informe_diario.cargar` (solo propio) e `informe_diario.ver` (empresa, locales asignados o propio).
  Técnico: los dos, propio. Administrador y Coordinador: ver de la empresa **y** cargar el propio (si no, dejarían de
  ser "superiores" al técnico y no podrían administrarlo – ADR 116/125). Administrativo y Solo lectura: ver de la
  empresa. Supervisor regional: ver de sus técnicos a cargo.
- **App:** botón **Informe diario** en Inicio ("OT y tareas del día"), con ‹ y › para cambiar de día, **OT del día**
  (tocar abre la OT), **Llegadas y salidas**, **Otras tareas** y **Agregar tarea** (local con buscador o **Otro lugar**,
  y **Qué hiciste**). Si hay una llegada abierta, el local viene elegido.
- **Panel:** en la ficha del técnico, botón **Informe diario** (`/admin/tecnicos/<id>/informe?dia=aaaa-mm-dd`):
  día anterior / siguiente / hoy, **Ir a otro día**, las tres secciones y la lista **Días con actividad** de los
  últimos 60 días (OT y tareas por día).

## Consecuencias
- Migraciones `20261221000100_catalogo_permisos.sql` y `20261221000200_informe_diario.sql`; prueba pgTAP 084
  (aislamiento entre empresas, solo propias, solo hoy y ayer, el admin no carga a nombre del técnico, quién ve qué).
- La app necesita una actualización por EAS para mostrar el botón.
- No reemplaza a la OT: si la tarea necesita repuestos, formulario o firma, se pide una OT.

## Agregado (21/12, pedido del dueño)
"¿Desde dónde ven los informes diarios los coordinadores? Sacaría el botón Nueva recorrida del Inicio y pondría
Informes diarios." Pantalla **Informes diarios** (`/admin/informes`, permiso `informe_diario.ver`): todos los
técnicos de un día con sus OT, tareas y recorrido, y **Ver informe**. En Inicio ocupa el lugar de **Nueva recorrida**
para quien ve Técnicos (en `menu.ts`, la recorrida pasa a "adentro" de Técnicos); el supervisor regional, que no ve
Técnicos, la sigue teniendo en Inicio (ADR 114). En el menú Operación están las dos.
