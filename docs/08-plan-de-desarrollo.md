# 08 – Plan de desarrollo

El desarrollo se hace por **fases**. Cada fase termina con algo usable y probado. Las duraciones son estimaciones
orientativas y se ajustan al avanzar.

---

## Fase 0 – Fundaciones (1–2 semanas)

**Entregables**
- Monorepo (pnpm + Turborepo) con `apps/web`, `packages/shared`, `packages/db`, `supabase/`.
- Supabase local funcionando; proyecto de staging creado.
- CI en GitHub Actions: lint, typecheck, pruebas unitarias, pruebas de base de datos.
- Autenticación: inicio de sesión, invitaciones por email (sin doble verificación, ADR 033).
- Tablas: `empresas`, `usuarios`, `membresias`, `membresia_locales`, `permisos`, `roles`, `rol_permisos`, `auditoria`.
- Función `tiene_permiso` y RLS base; trigger de auditoría genérico.
- Pantalla de roles: crear/copiar/editar roles y **matriz de permisos** con alcances.
- Layout del panel con menú que se arma según permisos.
- `CLAUDE.md`, plantilla de PR, protección de rama `main`.
- Sistema de diseño base (`packages/ui`): tokens, fuente, botones, campos y grupo de botones, con Storybook
  y los controles automáticos de textos y espacios del doc 11 funcionando en CI.

**Criterios de aceptación**
- Un usuario de la empresa A no puede ver ningún dato de la empresa B (prueba automática).
- Quitar un permiso a un rol oculta el menú **y** bloquea la consulta directa a la base.
- No se puede dejar una empresa sin administrador.
- CI verde en cada PR.

## Fase 1 – Estructura (2–3 semanas)

**Avance (2026-12-05, sin cuentas todavía):** hecho locales con ubicación (coordenadas, radio, provisoria/validada,
"usar mi ubicación", enlace al mapa), áreas de gestión, equipos con código automático, traslados con historial y
etiqueta QR imprimible, todo con RLS + pgTAP y pruebas e2e. Falta: mapa interactivo (necesita clave de mapas),
invitar usuarios (necesita Supabase), subir archivos de documentos (Storage), fotos de equipos.
Documentos con vencimiento: hecho (ADR 022) con datos, enlace y aviso; el archivo se sube cuando esté Storage.
Importar locales y equipos desde Excel: hecho (plantilla, revisión fila por fila, guardado todo o nada;
Etiquetas QR de rollos ya impresos: se escanean o escriben y quedan asignadas al equipo, también al crearlo (ADR 015).
lógica en `packages/shared/src/importacion.ts`).

**Entregables**
- Empresas, locales (dirección + mapa + ajuste del punto + radio), equipos (con QR imprimible), áreas de gestión.
- Usuarios: invitar, asignar rol y locales, desactivar. Ficha de técnico.
- Documentos por empresa/local/equipo con categorías y vencimientos.
- Importación de locales y equipos desde Excel.

**Criterios de aceptación**
- Crear empresa → local con ubicación en mapa → equipo → imprimir QR, de punta a punta (prueba e2e).
- Alerta de documento por vencer.

## Fase 2 – Formularios y órdenes de trabajo (3–4 semanas)

**Avance (2026-12-05):** hecho el constructor de formularios (ADR 013): secciones, los 18 tipos de campo con su
configuración, condiciones, duplicar/reordenar/eliminar, vista previa computadora/celular con "Probar envío",
borrador, publicar con versiones congeladas y archivar; con RLS + pgTAP y pruebas e2e.
OTs correctivas (ADR 014): crear (desde la lista o la ficha del equipo), equipos y formularios, asignar técnicos,
validar / devolver / cancelar con motivo, comentarios (internos) e historial; con RLS + pgTAP y e2e.
Técnicos con especialidades y locales, turnos y guardias (grilla semanal, "de guardia ahora", repetir por días,
"mis turnos" para el técnico) y sugerencia de técnicos al asignar una OT (ADR 016).
Agenda de órdenes (`/admin/agenda`): semana por técnico con su turno, fila "Sin asignar", lista "Sin fecha
programada" y "Mi agenda" para el técnico (permiso `agenda.ver`; se programa con la fecha de la OT).
Respuestas de formularios en la OT (ADR 019): el técnico asignado guarda borradores y envía con la OT en curso;
no se finaliza la OT sin enviar; si se devuelve, vuelven a borrador. Estilo visual tipo Odoo (ADR 018).
Falta: PDF. Arrastrar y soltar en la agenda: hecho (ADR 079).

**Entregables**
- Constructor de formularios: secciones, todos los tipos de campo, configuración por campo, condicionales,
  vista previa web/celular, versionado y estados.
- OTs correctivas manuales: creación, asignación, estados, comentarios, validación.
- Agenda por técnico y general.
- Exportación de formulario completado a PDF.

**Criterios de aceptación**
- Editar un formulario publicado no altera respuestas anteriores.
- Un campo condicional aparece/desaparece según la respuesta y su validación respeta esa regla en el servidor.

## Fase 3 – App de técnicos (4–6 semanas)

**Avance (2026-12-05), del lado del servidor y el panel (ADR 027):** sitios de la gestión, seguimiento GPS en
horario laboral (configuración, registro de posiciones, mapa en vivo y recorrido del día), notificaciones y avisos de
llegada, mapa con puntos de interés (locales, oficinas, talleres, depósitos, pañoles) y "Buscar técnico cerca"
al asignar OTs y gestionar tickets. Falta la app Expo que manda las posiciones y recibe los push.

**Entregables**
- App Expo: inicio de sesión, términos y condiciones con aceptación registrada, lista de OTs, mapa.
- Push de OTs asignadas.
- Completar formularios (fotos, archivos, firma, mediciones, QR) y funcionamiento **sin conexión**.
- Ubicación obligatoria, check-in/check-out, captura de ubicación provisoria del local, sellos de ubicación.
- Conformidad firmada por el encargado.
- Panel de auditoría de visitas; validación de ubicaciones provisorias.
- Consulta de ubicación a demanda (push silencioso, última ubicación conocida, auditoría).
- Distribución interna: APK para Android (y TestFlight para iPhone si se necesita).

**Criterios de aceptación**
- Con la ubicación apagada, la app no permite iniciar tareas y explica cómo activarla.
- Un formulario completado sin señal se sincroniza sin duplicarse al recuperar conexión.
- Un check-in a 500 m del local queda marcado como fuera de radio en el panel.
- Una consulta de ubicación responde en un celular con la app en segundo plano.

## Fase 4 – Mantenimiento preventivo (2–3 semanas)

**Avance (2026-12-05):** hechos los planes (ADR 020): frecuencias × cada, primera fecha, hora, anticipación y
margen; generación diaria (pg_cron) y a mano ("Generar OT ahora") sin duplicados; la OT sabe de qué plan salió.
Falta: calendario anual, indicador de cumplimiento, alertas de atrasadas, cálculo desde la fecha realizada,
no conformidades que generan OT correctiva. **Actualización 2026-12-13:** hechos el calendario anual (ADR 070), el
indicador "Preventivas al día" del tablero y la OT correctiva desde las fallas (ADR 073); con cambios de base, unidos el 13/12:
alertas de atrasadas (ADR 074) y cálculo desde la fecha realizada (ADR 075).

**Entregables**
- Planes con todas las frecuencias, anticipación, cálculo desde fecha programada o realizada.
- Generación automática diaria de OTs; calendario anual; indicador de cumplimiento; alertas de atrasadas.
- No conformidades que generan OT correctiva.

**Criterios de aceptación**
- Un plan trimestral genera exactamente 4 OTs por año por equipo, sin duplicados aunque la tarea corra dos veces.

## Fase 5 – Tickets de locales (2–3 semanas)

**Avance (2026-12-05):** hecho el circuito base (ADR 017): el local crea el ticket eligiendo la especialidad
(también desde la ficha del equipo), conversación, revisión, clasificación, rechazo, unir, crear OT, el ticket
sigue a la OT (validada → resuelto) y el local cierra o reabre. Falta: fotos (Storage), notificaciones push y la PWA propia del encargado.
Conformidad del encargado con firma dibujada o escrita y calificación, desde el ticket o en el celular del técnico: hecha (ADR 023).

**Entregables**
- Portal de encargados (web instalable en el celular): crear tickets con fotos, ver estado, mensajes, firmar conformidad, calificar.
- Bandeja de administración: clasificar, priorizar, convertir en OT, rechazar, unir.
- Notificaciones al encargado.

**Criterios de aceptación**
- Un encargado solo ve tickets de sus locales asignados.
- Flujo completo ticket → OT → finalizada → conformidad → validada → ticket resuelto (prueba e2e).

## Fase 6 – Solicitudes, stock, herramientas y entregas (4–5 semanas)

**Avance (2026-12-05):** hecho el stock base (ADR 025): artículos, depósitos (incluido el móvil del técnico),
movimientos inmutables (ingreso, egreso, transferencia, ajuste por recuento), alertas de mínimo y exportación.
Hechas también las entregas programadas a técnicos con firma de recepción y aviso al llegar al sitio (ADR 027).
Falta: solicitudes, reservas, descontar stock al entregar, herramientas y préstamos, EPP por técnico y comprobante PDF.

**Entregables**
- Tipos de solicitud configurables con referencias requeridas; áreas de la organización y reglas de derivación.
- Solicitudes desde la app; verificación automática de stock; derivación a depósito o Compras; bandejas por área.
- Catálogo de artículos, depósitos (incluido depósito móvil del técnico), movimientos, reservas, alertas de mínimo, recuentos.
- Herramientas individuales en dos modalidades: asignación permanente y **préstamo con fecha de devolución**,
  recordatorios y alertas de préstamos vencidos, devolución con confirmación del pañolero; EPP y ropa por técnico con reposición.
- Entregas y devoluciones con firma digital, hash e inmutabilidad; comprobante PDF.

**Criterios de aceptación**
- Una solicitud de repuesto sin stock se deriva a Compras; al ingresar stock vuelve a depósito y se entrega con firma.
- Una entrega no puede modificarse ni borrarse; la corrección genera un registro nuevo.
- La ficha del técnico muestra exactamente las herramientas que tiene asignadas y en préstamo.
- Un préstamo no devuelto a tiempo genera alerta al técnico y al pañol.

## Fase 7 – Reportes (2 semanas)

**Entregables**
- Tablero general, cumplimiento preventivo, tiempos de respuesta y resolución, repuestos por equipo/local,
  herramientas y EPP por técnico, visitas y alertas de ubicación. Exportación PDF/Excel.

**Avance (2026-12-05):** hecho el tablero general (ADR 021): OT abiertas, vencidas, para validar,
tickets abiertos, cumplimiento preventivo de 90 días, OT abiertas por local y lista de vencidas.
Exportar a Excel OT, tickets, documentos, planes y equipos: hecho (ADR 024).
Falta: tiempos de respuesta, repuestos, herramientas/EPP, visitas y PDF.
**Avance (2026-12-13):** repuestos por OT y por local (ADR 076), en cantidades (los artículos no tienen costo).

## Fase 8 – Agente de IA (a definir)

**Entregables**
- Usuario de servicio "Agente IA" con rol propio.
- Clasificación y priorización de tickets, sugerencia de técnico, borradores de respuesta a encargados,
  resumen del historial de un equipo — todo como **propuesta** que aprueba un coordinador.
- Registro y auditoría de cada decisión del agente.

**Avance (2026-12-15):** hecho para tickets (ADR 099): clasificación, urgencia, técnico sugerido y borrador de
respuesta, como propuesta que se aplica o se descarta, con auditoría `agente_ia`. Falta: resumen del historial de un
equipo. El usuario de servicio no hace falta mientras una persona apruebe todo.

---

## Requisitos externos (a cargo del cliente)

| Recurso | Cuándo | Costo aproximado |
|---------|--------|------------------|
| Cuenta GitHub (ya existe) | Fase 0 | Gratis |
| Cuenta Supabase | Fase 0 | Gratis al inicio; plan Pro (USD 25/mes) para producción con backups |
| Cuenta Vercel | Fase 0 | Gratis al inicio; Pro (USD 20/mes) para uso comercial |
| Clave de mapas (Google Maps o Mapbox) | Fase 1 | Cupo gratuito mensual; luego por uso |
| Cuenta Expo | Fase 3 | Gratis al inicio |
| Google Play Console | Si se publica en la tienda | USD 25 único |
| Apple Developer | Para iPhone | USD 99/año |
| Dominio propio | Opcional | ~USD 10–20/año |
| Servicio de email (Resend o similar) | Fase 0 | Cupo gratuito |

## Riesgos y mitigación

| Riesgo | Mitigación |
|--------|-----------|
| Push silencioso no llega en iPhone si la app fue cerrada a la fuerza | Mostrar última ubicación conocida; explicar al técnico en la capacitación |
| Fabricantes Android que matan procesos en segundo plano | Guía en la app para excluirla de la optimización de batería |
| GPS impreciso dentro de edificios | Radio de tolerancia por local y registro de precisión |
| Ubicación falsa | Detección en Android; marcar como sospechoso; cruzar con check-in/out |
| Pérdida de datos sin conexión | Cola local persistente, reintentos, identificadores únicos |
| Cambios que rompen permisos | Pruebas automáticas de RLS obligatorias en CI |
| Crecimiento del alcance | Fases cerradas con criterios de aceptación; nuevos pedidos a fases siguientes |
