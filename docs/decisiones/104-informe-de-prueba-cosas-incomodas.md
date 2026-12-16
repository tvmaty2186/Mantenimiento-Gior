# ADR 104 – Arreglos del informe de prueba del panel (cosas incómodas, parte 2)

**Fecha:** 2026-12-16 · **Estado:** aceptada (pedido del dueño: "Repara todo lo del informe"; sigue al ADR 103).

## Contexto
Después de las fallas (ADR 103) quedaban las cosas incómodas y faltantes del informe del 15/12. Este ADR junta el
primer lote: textos que no decían qué pasaba, botones con nombres confusos y datos que faltaban a la vista.

## Decisión
- **Tickets y OT:** al cambiar el estado aparece "El ticket quedó: X." / "La OT quedó: X."; el botón de confirmar
  dice lo que hace (**Rechazar ticket**, **Unir tickets**, **Reabrir**, **Cancelar OT**, **Devolver OT**) y el de
  volver dice **Volver**.
- **Sugerir técnicos:** el motivo dice "No tiene Gas" en vez de "Sin especialidad Gas".
- **Turnos:** Técnicos y Agenda muestran el nombre de la ficha (con hora solo si el turno es del mismo día) y
  "Sin turno" cuando no tiene. En Técnicos el botón es **Invitar**.
- **Altas:** los botones dicen **Crear sitio**, **Crear entrega**, **Crear herramienta** (antes repetían el título).
- **Herramientas:** dar de baja pide marcar "Sí, la doy de baja" y el botón se pone rojo.
- **Auditorías:** un programa nuevo no viene activo de entrada.
- **Solicitudes:** el error de "Tipo" se va al elegir uno; la lista de tipos dice "Pide aprobación: Sí/No" y
  "Lo atiende: (sector)".
- **Reportes:** "Sin preventivas cargadas" en vez de un guion; los textos no numéricos se ven más chicos. Reportes
  aparece en Inicio.
- **Tablero:** las secciones vacías ocupan menos lugar.
- **Despacho:** en Manual, "Pasar tickets solos a OT" se ve apagada con la ayuda "Se usa solo en modo Automático."
- **Legajo e invitar:** por WhatsApp el teléfono es obligatorio; el mail y el rol propios dicen "Lo cambia el
  administrador."
- **Mi empresa:** el control de stock tiene **Ir a Importar**.

Segundo lote:
- **Barra de arriba** en un renglón: en pantallas medianas se ocultan los nombres y **Salir** queda como ícono.
- **OT sin técnico:** la sección de asignar va arriba, antes de **Cancelar OT**.
- **Textos de ejemplo** de los campos en gris más claro, para que no parezcan cargados.
- **Locales:** la columna Código solo aparece si algún local tiene código.
- **Artículos:** sin código el error dice "Falta el código.".
- **Entregas:** elegir un artículo trae su categoría.
- **Herramientas:** historial vacío dice "Todavía no hay movimientos.".
- **Plan pausado:** no muestra la próxima fecha.
- **Seguimiento:** "Hoy 17:59" o "15/12 17:59" en vez de la hora sola; "Cargando mapa…" mientras baja.
- **Mi legajo:** sección **Cambiar contraseña** (pide la actual, la nueva y repetirla). En Supabase confirma la actual
  con un ingreso y después la cambia; en la demo no cambia.
- **Avisos:** vacío dice "Lo que hacés vos no te lo avisamos."; Usuarios dice "por mail o WhatsApp".

## Consecuencias
- Sin migraciones. La app de técnicos recibe los textos nuevos por EAS Update.
- Siguen pendientes (próximas partes): unir Sitios y Depósitos, borrar de verdad lo que no tiene uso, y el resto de
  la lista del informe (barra de arriba, formularios de OT desde un ticket, materiales, historial legible, avisos,
  cambiar contraseña, entre otros; ver bitácora §10).
