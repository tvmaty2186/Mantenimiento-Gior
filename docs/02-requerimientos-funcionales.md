# 02 – Requerimientos funcionales

Cada requerimiento tiene un código (RF-módulo-número) para poder referenciarlo en tareas, pruebas y cambios.
Prioridad: **A** = imprescindible para la fase en que se construye, **B** = importante, **C** = deseable.

---

## RF-EST – Estructura: empresas, locales, equipos

| Código | Requerimiento | Prio |
|--------|---------------|------|
| RF-EST-01 | Crear, editar, desactivar empresas (nombre, CUIT, contacto, logo). Solo superadministrador. | A |
| RF-EST-02 | Crear, editar, desactivar locales dentro de una empresa (nombre, código, dirección, teléfono, horario, encargado/s). | A |
| RF-EST-03 | Cada local tiene ubicación geográfica (latitud/longitud) y un **radio de tolerancia** configurable (por defecto 150 m). | A |
| RF-EST-04 | Cargar la ubicación desde el panel escribiendo la dirección; el sistema la muestra en un mapa y permite ajustar el punto. | A |
| RF-EST-05 | Si un local no tiene ubicación, la app del técnico pregunta "¿Estás en el local?" al iniciar una tarea; si confirma, se guarda la posición como ubicación **provisoria** (solo si la precisión GPS es aceptable, ej. ≤ 50 m). | A |
| RF-EST-06 | Las ubicaciones provisorias aparecen marcadas en el panel para que administración las valide o corrija. Se registra origen, usuario y fecha. | A |
| RF-EST-07 | Crear, editar, dar de baja equipos dentro de un local: nombre, área de gestión, tipo, marca, modelo, nº de serie, fecha de instalación, garantía, fotos, ubicación interna. | A |
| RF-EST-08 | Generar e imprimir un **código QR** por equipo; al escanearlo desde la app se abre la ficha del equipo. | A |
| RF-EST-09 | Ficha del equipo con historial completo: OTs, formularios, fotos, repuestos usados, documentos. | A |
| RF-EST-10 | Mover un equipo de un local a otro conservando su historial. | B |
| RF-EST-11 | Catálogo configurable de **áreas de gestión** (Refrigeración, Gas, Electricidad, Limpieza, Seguridad e higiene…). | A |
| RF-EST-12 | Importar locales y equipos desde Excel. | B |

## RF-USR – Usuarios, roles y permisos

| Código | Requerimiento | Prio |
|--------|---------------|------|
| RF-USR-01 | Alta de usuarios **por invitación** (email); no existe registro abierto. | A |
| RF-USR-02 | Un usuario puede pertenecer a una o más empresas, con un rol en cada una. | A |
| RF-USR-03 | Crear, copiar, editar y desactivar **roles** desde el panel. No hay roles fijos en el código (salvo superadministrador). | A |
| RF-USR-04 | Asignar a cada rol permisos de un catálogo, mediante una **matriz rol × permiso** con casillas. | A |
| RF-USR-05 | Cada permiso asignado tiene un **alcance**: toda la empresa / solo locales asignados / solo lo propio. | A |
| RF-USR-06 | Asignar a un usuario los locales que puede ver (para alcances "solo locales asignados"). | A |
| RF-USR-07 | Roles de ejemplo precargados y editables: Administrador, Coordinador, Técnico, Encargado de local, Pañol/Suministro, Compras, Solo lectura. | A |
| RF-USR-08 | Menús, pantallas y botones se muestran según los permisos del usuario. | A |
| RF-USR-09 | No se puede eliminar ni dejar sin permisos al último administrador de una empresa. | A |
| RF-USR-10 | Ficha del técnico: datos, especialidades (áreas de gestión), zona, herramientas/EPP a cargo, historial. | A |
| RF-USR-11 | ~~Doble factor de autenticación (MFA) para roles administrativos.~~ Descartado (ADR 033). | – |
| RF-USR-12 | Desactivar un usuario corta su acceso de inmediato en web y app. | A |

## RF-FRM – Constructor de formularios

| Código | Requerimiento | Prio |
|--------|---------------|------|
| RF-FRM-01 | Crear formularios con nombre, descripción y área de gestión. | A |
| RF-FRM-02 | Dividir el formulario en **secciones**: agregar, renombrar, reordenar, eliminar. | A |
| RF-FRM-03 | Agregar, editar, duplicar, reordenar (arrastrar y soltar) y eliminar **campos**. | A |
| RF-FRM-04 | Configuración por campo: etiqueta, texto de ayuda, obligatorio, valor por defecto, validaciones. | A |
| RF-FRM-05 | Tipos de campo: texto corto, texto largo, número, fecha, hora, fecha y hora, lista desplegable, opción única, opción múltiple, casilla sí/no, checklist, tareas para tildar, escala/puntuación, medición con rango aceptable. | A |
| RF-FRM-06 | Campo **archivo**: tipos permitidos configurables (PDF, Excel, Word, etc.), tamaño máximo y cantidad máxima. | A |
| RF-FRM-07 | Campo **imagen**: desde cámara o galería, una o varias, compresión automática, cantidad máxima. | A |
| RF-FRM-08 | Campos especiales: firma, ubicación GPS, escaneo de QR de equipo. | A |
| RF-FRM-09 | **Lógica condicional**: mostrar, ocultar u obligar campos según respuestas anteriores. | B |
| RF-FRM-10 | Medición fuera de rango → la respuesta queda marcada como "no conforme" y puede generar una OT correctiva. | B |
| RF-FRM-11 | **Versionado**: publicar crea una versión; editar crea una nueva versión. Las respuestas guardan la versión usada. | A |
| RF-FRM-12 | Estados: borrador, publicado, archivado. Solo los publicados se pueden usar. | A |
| RF-FRM-13 | Vista previa en formato web y celular antes de publicar. | A |
| RF-FRM-14 | Duplicar formularios y reutilizar campos desde una biblioteca. | B |
| RF-FRM-15 | Vincular formularios a tareas, planes preventivos, OTs correctivas, tickets y tipos de solicitud. | A |
| RF-FRM-16 | Exportar una respuesta de formulario a PDF con fotos y firmas. | A |

## RF-OT – Órdenes de trabajo y agenda

| Código | Requerimiento | Prio |
|--------|---------------|------|
| RF-OT-01 | Crear OT manual: local, equipo(s), área, tipo (preventiva/correctiva), prioridad, descripción, formulario(s), fecha programada. | A |
| RF-OT-02 | Asignar una OT a uno o más técnicos; reasignar. El técnico recibe **notificación push**. | A |
| RF-OT-03 | Agenda/calendario por técnico y general (día, semana, mes); arrastrar para reprogramar (ADR 127: almanaque con filtros y búsqueda). | A |
| RF-OT-04 | Estados de la OT (ver doc 07) con historial de cambios. | A |
| RF-OT-05 | Sugerencia de técnico según área de especialidad, zona y carga de agenda. | B |
| RF-OT-06 | Tiempos objetivo (SLA) por prioridad; alerta de OT vencida o por vencer. | B |
| RF-OT-07 | Validación final de la OT por coordinación (aprobar o devolver al técnico con comentario). | A |
| RF-OT-08 | Comentarios internos y adjuntos en la OT. | A |
| RF-OT-09 | Listados con filtros (estado, local, técnico, área, fechas) y exportación a Excel. | A |

## RF-PRV – Mantenimiento preventivo

| Código | Requerimiento | Prio |
|--------|---------------|------|
| RF-PRV-01 | Crear planes: equipo(s) o tipo de equipo / local(es), formulario, frecuencia, técnico o área sugerida. | A |
| RF-PRV-02 | Frecuencias: diaria, semanal (días), mensual, trimestral, semestral, anual, y personalizada (cada N días/semanas/meses). | A |
| RF-PRV-03 | Generación **automática** de OTs con anticipación configurable (ej. 7 días antes). | A |
| RF-PRV-04 | Opción "la próxima se calcula desde la fecha de realización" o "desde la fecha programada". | B |
| RF-PRV-05 | Calendario anual del plan por local y por equipo. | B |
| RF-PRV-06 | Indicador de cumplimiento: realizadas en término / atrasadas / no realizadas. | A |
| RF-PRV-07 | Tareas diarias que puede completar el propio personal del local (ej. control de temperaturas), si el rol lo permite. | B |

## RF-TCK – Tickets de locales

| Código | Requerimiento | Prio |
|--------|---------------|------|
| RF-TCK-01 | El encargado crea un ticket desde el celular: local, equipo (lista o QR), descripción, fotos/video, urgencia. | A |
| RF-TCK-02 | Formulario de ticket configurable por área o tipo de problema. | B |
| RF-TCK-03 | Administración recibe el ticket, lo clasifica, lo prioriza y lo convierte en OT (o lo rechaza/une a otro con motivo). | A |
| RF-TCK-04 | El encargado ve el estado del ticket y recibe notificaciones de cada cambio. | A |
| RF-TCK-05 | **Hilo de mensajes** por ticket entre encargado y administración (y futuro agente de IA). | A |
| RF-TCK-06 | Al finalizar, el encargado firma la **conformidad** y puede calificar el servicio. | A |
| RF-TCK-07 | Reabrir un ticket dentro de un plazo configurable si el problema persiste. | B |

## RF-APP – App de técnicos

| Código | Requerimiento | Prio |
|--------|---------------|------|
| RF-APP-01 | Iniciar sesión; la sesión se mantiene en el dispositivo de forma segura. | A |
| RF-APP-02 | Aceptar **términos y condiciones** (incluye uso de ubicación) al primer ingreso y ante cada nueva versión; se registra fecha, hora y versión. | A |
| RF-APP-03 | Lista de OTs del día/semana, ordenadas, con mapa y cómo llegar. | A |
| RF-APP-04 | Recibir notificaciones push de OTs asignadas, cambios y respuestas a solicitudes. | A |
| RF-APP-05 | **Ubicación obligatoria**: si la ubicación está apagada o sin permiso, no se puede hacer check-in, iniciar tareas, enviar formularios ni firmar; se muestra cómo activarla. | A |
| RF-APP-06 | Check-in y check-out en el local (ver RF-GEO). | A |
| RF-APP-07 | Completar formularios con fotos, archivos, firma, mediciones; guardar borrador. | A |
| RF-APP-08 | Funcionamiento **sin conexión**: ver OTs descargadas, completar formularios, sacar fotos, firmar; sincroniza al volver la señal. | A |
| RF-APP-09 | Firma del encargado del local (nombre + firma) en el celular del técnico como **remito/conformidad**. | A |
| RF-APP-10 | Escanear QR del equipo para abrir su ficha o confirmar que se trabaja sobre el equipo correcto. | A |
| RF-APP-11 | Crear solicitudes de materiales/servicios y seguir su estado. | A |
| RF-APP-12 | Firmar recepciones de entregas y devoluciones. | A |
| RF-APP-13 | Ver "lo que tengo a cargo": herramientas asignadas, herramientas en préstamo (con fecha de devolución), EPP y ropa. | A |
| RF-APP-14 | Pausar una OT con motivo (falta repuesto, local cerrado, etc.). | A |

## RF-GEO – Geolocalización y control de presencia

| Código | Requerimiento | Prio |
|--------|---------------|------|
| RF-GEO-01 | Check-in: registra fecha/hora del servidor, coordenadas, precisión, distancia al local y si está dentro del radio. | A |
| RF-GEO-02 | Check-out: igual que check-in; calcula duración de la visita. | A |
| RF-GEO-03 | **Sello de ubicación** en: iniciar/finalizar OT, enviar formulario, firma de entrega, firma de conformidad del encargado. | A |
| RF-GEO-04 | Registros fuera del radio quedan marcados y generan alerta en el panel. | A |
| RF-GEO-05 | Detección de **ubicación simulada** (Android) → registro marcado como sospechoso. | A |
| RF-GEO-06 | Registros sin conexión guardan hora del dispositivo y se marcan "registrado sin conexión"; al sincronizar se guarda también la hora del servidor. | A |
| RF-GEO-07 | **Consultar ubicación a demanda**: desde el panel, elegir técnico → botón → el celular responde en segundo plano sin aviso visible → se muestra en mapa con hora, precisión y distancia al local más cercano. | A |
| RF-GEO-08 | Si el celular no responde en un tiempo límite (ej. 60 s), mostrar la última ubicación conocida con fecha/hora y aviso "no es en tiempo real". | A |
| RF-GEO-09 | Cada consulta de ubicación queda en auditoría (quién, a quién, cuándo, resultado). | A |
| RF-GEO-10 | Opción configurable: permitir consultas solo en horario laboral. | B |
| RF-GEO-11 | Panel de auditoría de visitas: mapa, alertas, filtros por técnico/local/fecha. | A |
| RF-GEO-12 | No hay seguimiento continuo: la ubicación solo se toma en acciones y consultas. | A |

## RF-SOL – Solicitudes de técnicos

| Código | Requerimiento | Prio |
|--------|---------------|------|
| RF-SOL-01 | **Tipos de solicitud configurables**: Repuesto/parte, Herramienta, EPP, Ropa, Insumo, Servicio externo, Otro. | A |
| RF-SOL-02 | Cada tipo define a qué queda referida la solicitud: local, equipo, OT y/o técnico (ej. repuesto → equipo + OT + local; EPP → técnico; servicio → local o equipo). | A |
| RF-SOL-03 | Cada tipo define si requiere aprobación, el formulario opcional y el área de destino. | A |
| RF-SOL-04 | Ítems: artículo del catálogo (búsqueda o QR) o texto libre, cantidad, fotos, urgencia, comentario. | A |
| RF-SOL-05 | Al aprobarse, el sistema **verifica stock** automáticamente y deriva: con stock → Pañol/Suministro; sin stock o parcial → Compras. | A |
| RF-SOL-06 | **Áreas de la organización** configurables (Pañol, Suministro, Compras, …) con sus integrantes y **reglas de derivación** por tipo de solicitud y categoría de artículo. | A |
| RF-SOL-07 | Compras solo recibe la derivación y actualiza estado (recibida / en gestión / resuelta / rechazada) con comentarios. Sin órdenes de compra ni costos. | A |
| RF-SOL-08 | Notificaciones al técnico y al área en cada cambio de estado. | A |
| RF-SOL-09 | Bandeja por área con filtros y prioridades. | A |

## RF-STK – Stock, herramientas y EPP

| Código | Requerimiento | Prio |
|--------|---------------|------|
| RF-STK-01 | Catálogo de artículos: código, nombre, categoría, unidad, marca, equipos/modelos compatibles, stock mínimo, foto. | A |
| RF-STK-02 | Depósitos: pañol central, secundarios y "depósito móvil" por técnico (vehículo/caja). | A |
| RF-STK-03 | Movimientos inmutables: ingreso, egreso, transferencia, ajuste (con motivo), reserva, consumo en OT. El saldo se calcula a partir de los movimientos. | A |
| RF-STK-04 | Reserva automática de stock al aprobar una solicitud; liberación si se cancela. | A |
| RF-STK-05 | Alertas de stock por debajo del mínimo. | A |
| RF-STK-06 | Recuentos de inventario con diferencias registradas como ajustes. | B |
| RF-STK-07 | **Herramientas** con identificación individual (código/QR, nº de serie) y estado: disponible, asignada, prestada, en reparación, de baja, extraviada. | A |
| RF-STK-08 | Dos modalidades de entrega de herramientas, configurables por herramienta: **asignación permanente** (queda a cargo del técnico hasta que se le retire) y **préstamo** (se entrega por un tiempo y vuelve al pañol). | A |
| RF-STK-08a | **Préstamo:** se registra fecha y hora de retiro, **fecha/hora prevista de devolución** y motivo (opcionalmente la OT, el local o el equipo donde se usará). El técnico firma al retirar. | A |
| RF-STK-08b | **Devolución al pañol:** el técnico firma la devolución y el pañolero confirma la recepción y el estado de la herramienta (ok / dañada → en reparación / incompleta / no devuelta → extraviada). | A |
| RF-STK-08c | Recordatorio al técnico antes del vencimiento del préstamo y **alerta de préstamo vencido** al técnico y al pañol. | A |
| RF-STK-08d | Extender el plazo de un préstamo (con permiso del pañol), quedando registrado. | B |
| RF-STK-08e | Vista del pañol: herramientas prestadas ahora, a quién, desde cuándo y cuáles están vencidas. | A |
| RF-STK-08f | Al desactivar un técnico o finalizar su relación, el sistema lista todo lo que tiene a cargo o prestado y pendiente de devolución. | A |
| RF-STK-09 | EPP y ropa por técnico: qué se entregó, talle, fecha y próxima reposición/vencimiento con alerta. | A |
| RF-STK-10 | Repuestos usados en una OT quedan asociados al equipo y local (historial, sin costos). | A |

## RF-ENT – Entregas con firma digital

| Código | Requerimiento | Prio |
|--------|---------------|------|
| RF-ENT-01 | Toda entrega a un técnico (herramienta, EPP, ropa, repuesto, insumo) se registra en el sistema. | A |
| RF-ENT-02 | El técnico **firma en la app** la recepción; sin firma la entrega no se completa. | A |
| RF-ENT-03 | Se guarda: ítems y cantidades, quién entrega, quién recibe, destino (local/equipo/OT/uso personal), imagen de la firma, **fecha y hora del servidor**, dispositivo, ubicación GPS. | A |
| RF-ENT-04 | El registro es **inmutable**: no se edita ni se borra; una corrección es un nuevo registro vinculado. | A |
| RF-ENT-05 | Huella digital (hash) del contenido para detectar alteraciones. | A |
| RF-ENT-06 | Comprobante PDF automático, visible en el panel y en la app del técnico. | A |
| RF-ENT-07 | Devoluciones con el mismo mecanismo de firma. | A |

## RF-DOC – Gestión de documentación

| Código | Requerimiento | Prio |
|--------|---------------|------|
| RF-DOC-01 | Subir documentos asociados a empresa, local o equipo (manuales, planos, habilitaciones, certificados, garantías). | A |
| RF-DOC-02 | Categorías de documento configurables. | A |
| RF-DOC-03 | Fecha de vencimiento opcional con alertas previas configurables. | A |
| RF-DOC-04 | Versiones de un mismo documento con historial. | B |
| RF-DOC-05 | Visibilidad según permisos (ej. técnicos ven manuales de los equipos de sus OTs). | A |
| RF-DOC-06 | Búsqueda por nombre, categoría, local, equipo. | A |

## RF-NOT – Notificaciones

| Código | Requerimiento | Prio |
|--------|---------------|------|
| RF-NOT-01 | Push en la app de técnicos; notificaciones dentro del panel; email para eventos configurables. | A |
| RF-NOT-02 | Centro de notificaciones con leídas/no leídas. | A |
| RF-NOT-03 | Cada usuario configura qué notificaciones recibe por email. | B |

## RF-REP – Reportes y tableros

| Código | Requerimiento | Prio |
|--------|---------------|------|
| RF-REP-01 | Tablero: OTs abiertas, vencidas, cumplimiento preventivo, tickets pendientes. | A |
| RF-REP-02 | Tiempos: respuesta a tickets, resolución de OTs, por local/técnico/área. | A |
| RF-REP-03 | Repuestos usados por equipo y local (cantidades, sin costos). | B |
| RF-REP-04 | Herramientas asignadas, préstamos activos y vencidos, y EPP de cada técnico; historial de préstamos por herramienta. | A |
| RF-REP-05 | Visitas: horas en locales, registros fuera de radio o sospechosos. | A |
| RF-REP-06 | Exportar a PDF y Excel. | A |

## RF-UI – Tablas y preferencias de usuario

| Código | Requerimiento | Prio |
|--------|---------------|------|
| RF-UI-01 | Toda tabla tiene en cada encabezado **ordenar** y **autofiltro** estilo Excel (lista de valores con casillas y búsqueda, filtros por tipo de dato). | A |
| RF-UI-02 | Ancho de columnas **automático** según el contenido, con mínimos que impiden textos amontonados. | A |
| RF-UI-03 | Ancho **ajustable** arrastrando el borde; doble clic ajusta al contenido. | A |
| RF-UI-04 | Mostrar/ocultar, reordenar y fijar columnas; densidad; "ajustar texto" por columna; exportar a Excel con los filtros aplicados. | A |
| RF-UI-05 | Vistas guardadas con nombre; vistas compartidas por rol. | B |
| RF-UI-06 | **Toda configuración de pantalla del usuario se guarda automáticamente** en sus preferencias y se recupera en cualquier dispositivo. | A |
| RF-UI-07 | Restablecer la vista de una tabla y todas las preferencias a sus valores predeterminados. | A |

Detalle en [11 – Diseño y experiencia de usuario](11-diseno-y-experiencia-de-usuario.md) §14 y §15.

## RF-AUD – Auditoría

| Código | Requerimiento | Prio |
|--------|---------------|------|
| RF-AUD-01 | Registrar quién hizo qué, cuándo y desde dónde en toda creación, modificación y baja. | A |
| RF-AUD-02 | El registro de auditoría es inmutable y solo consultable con permiso específico. | A |
| RF-AUD-03 | Las acciones del futuro agente de IA quedan identificadas como tales. | A |

## RF-IA – Preparación para agente de IA (fase futura)

| Código | Requerimiento | Prio |
|--------|---------------|------|
| RF-IA-01 | Toda acción de negocio se expone como "acción" reutilizable (misma validación y permisos para UI, API y agente). | A |
| RF-IA-02 | Usuario de servicio "agente" con rol propio y permisos limitados. | C |
| RF-IA-03 | El agente propone (clasificación, prioridad, técnico, borrador de respuesta) y una persona aprueba. | C |
| RF-IA-04 | Registro de cada decisión del agente con su justificación. | C |
