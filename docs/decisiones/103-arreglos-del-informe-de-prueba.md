# ADR 103 – Arreglos del informe de prueba del panel (fallas)

**Fecha:** 2026-12-16 · **Estado:** aceptada (pedido del dueño: "Repara todo lo del informe").

## Contexto
La prueba del panel como usuario del 15/12 (bitácora §10) dejó una lista de fallas, cosas incómodas y faltantes.
Esta decisión junta los arreglos de las **fallas**; lo incómodo y lo que falta se hace en partes siguientes.

## Decisión
- **Eliminar sin querer:** las listas desplegables solo tienen lápiz (F2). Eliminar se hace desde la tabla o la
  ficha, y la ventana pide **escribir el nombre** para habilitar **Sí, eliminar**. No se puede eliminar el propio
  usuario, la empresa en uso ni la única empresa.
- **Una sola lista de personas:** Usuarios y Todo el personal eran la misma lista. Queda **Personal**
  (`/admin/personal`), con chip **Dados de baja** e invitaciones pendientes; `/admin/usuarios` redirige allá. La
  ficha de cada persona sigue en `/admin/usuarios/[id]`. Estado "No entró" y "Sin mail" en vez de textos largos.
- **Tablas:** buscador arriba; lo inactivo queda oculto y en gris con **Ver inactivos (n)** (equipos, stock,
  locales, herramientas, formularios, documentos "No en uso", planes "Pausado"); en el celular, tarjetas.
- **Campo de archivo** propio ("Elegir archivo" y vista previa) en lugar del control del navegador.
- **Depósitos** en el menú Materiales; aviso con enlace cuando no hay depósitos y cuando el control de stock está
  apagado; aviso al querer mover un artículo inactivo.
- **Errores:** título corto en castellano para cada error conocido; el mensaje técnico queda abajo, en gris.
- **Nombres que confundían:** "Área" de pedido pasa a **Sector**; "Área" de técnicos a **Especialidad**;
  "Urgencia" a **Prioridad**; OT finalizada se ve como **Para validar** (también en la app).
- **Tablero:** cada número abre la lista filtrada (`/admin/ordenes?abiertas=1`, `?vencidas=1`, `?estado=…`).
- **Números** con dígitos proporcionales (dejan de parecer de máquina de escribir).
- **Planilla de turnos:** ninguna ficha elegida de entrada (aviso "Primero elegí arriba qué turno poner."), barra
  "Cambiaste el turno de…" con **Deshacer**, columna de hoy marcada y columnas más angostas.
- **Solicitudes:** quien pidió no aprueba su propia solicitud si hay otra persona que pueda aprobarla (la base lo
  controla: `privado.otro_aprueba_solicitud`, `public.puedo_aprobar_solicitud`). Rechazar y cancelar se explican y
  se confirman. No se suben archivos a solicitudes, OTs ni tickets cerrados.
- **Historial:** traía 300 cambios (tope del servidor); ahora trae hasta 1.000 por tandas y avisa si hay más.

## Consecuencias
- Migración `20261216000100_solicitud_aprueba_otro.sql`; prueba `supabase/tests/database/057_solicitud_aprueba_otro.sql`.
- La app de técnicos recibe el texto nuevo por EAS Update.
- Queda para otras partes: unir Sitios y Depósitos, borrar de verdad lo que no tiene uso (planes sin OT, equipos y
  artículos sin movimientos, formularios en borrador, archivos), y la lista de cosas incómodas y faltantes.
