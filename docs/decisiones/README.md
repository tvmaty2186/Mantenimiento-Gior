# Registro de decisiones de arquitectura (ADR)

Cada decisión técnica importante se documenta en un archivo corto: contexto, decisión, alternativas y consecuencias.
Si una decisión cambia, no se borra: se crea un ADR nuevo que la reemplaza y se marca el anterior como "Reemplazado".

| Nº | Decisión | Estado |
|----|----------|--------|
| [001](001-stack-tecnologico.md) | Stack: Next.js + Supabase + Vercel, TypeScript | Aceptada |
| [002](002-multi-empresa-rls.md) | Multi-empresa con aislamiento por RLS | Aceptada |
| [003](003-roles-y-permisos-configurables.md) | Roles y permisos configurables con alcances | Aceptada |
| [004](004-app-tecnicos-expo.md) | App de técnicos nativa con Expo y modo sin conexión | Aceptada |
| [005](005-formularios-dinamicos-versionados.md) | Formularios dinámicos en JSON con versionado | Aceptada |
| [006](006-evidencias-inmutables.md) | Evidencias inmutables: firmas, entregas, ubicación | Aceptada |
| [007](007-sincronizacion-por-operaciones.md) | Sincronización "primero local" por operaciones idempotentes | Aceptada |
| [008](008-eventos-y-bandeja-de-salida.md) | Eventos de dominio con bandeja de salida transaccional | Aceptada |
| [009](009-particionado-y-ciclo-de-vida.md) | Particionado por mes y ciclo de vida de datos | Aceptada |
| [010](010-sistema-de-diseno.md) | Sistema de diseño propio con verificación automática de textos y espacios | Aceptada |
| [011](011-modo-demo-y-repositorio.md) | Modo demo en memoria y acceso a datos por repositorio | Aceptada |
| [012](012-ubicacion-locales-y-qr-equipos.md) | Ubicación de locales calculada por el servidor y QR aleatorio | Aceptada |
| [013](013-constructor-de-formularios.md) | Constructor de formularios: borrador, versiones y reglas compartidas | Aceptada |
| [014](014-ordenes-de-trabajo.md) | Órdenes de trabajo: estado controlado por el servidor | Aceptada |
| [015](015-etiquetas-qr-asignables.md) | Etiquetas QR asignables (rollos ya impresos) | Aceptada |
| [016](016-tecnicos-especialidades-y-turnos.md) | Técnicos: especialidades, locales y turnos con guardias | Aceptada |
| [017](017-tickets-de-locales.md) | Tickets de locales con especialidad, hilo y OT | Aceptada |
| [018](018-estilo-visual-tipo-odoo.md) | Estilo visual del panel inspirado en Odoo | Aceptada |
| [019](019-respuestas-de-formularios.md) | Respuestas de formularios en las OT | Aceptada |
| [020](020-planes-preventivos.md) | Planes preventivos con fechas calculadas | Aceptada |
| [021](021-tablero-de-indicadores.md) | Tablero de indicadores calculado al abrir | Aceptada |
| [022](022-documentos-con-vencimiento.md) | Documentos con vencimiento (sin archivo por ahora) | Aceptada |
| [023](023-conformidad-firmada.md) | Conformidad del encargado con firma dibujada | Aceptada |
| [024](024-exportar-a-excel.md) | Exportar listados a Excel | Aceptada |
| [025](025-stock-y-movimientos.md) | Stock: artículos, depósitos y movimientos inmutables | Aceptada |
| [026](026-pantalla-completa-todo-el-ancho.md) | A pantalla completa, el panel usa todo el ancho | Aceptada |
| [027](027-seguimiento-gps-sitios-y-entregas.md) | Seguimiento GPS en horario laboral, sitios y entregas con aviso de llegada | Aceptada |
| [028](028-puesta-en-marcha-sin-claves-en-chat.md) | Puesta en marcha: migraciones por GitHub Actions y claves solo en los servicios | Aceptada |
| [029](029-despacho-de-tareas.md) | Despacho de OTs y tickets: manual o automático, programada o inmediata | Aceptada |
| [030](030-avisos-por-persona.md) | Avisos por persona: quién recibe qué y cada uno elige | Aceptada |
| [031](031-manual-de-usuario-y-material-para-videos.md) | Manual técnico de usuario y material para videos tutoriales | Aceptada |
| [032](032-usuarios-e-invitaciones.md) | Usuarios e invitaciones por mail desde el panel | Aceptada |
| [033](033-sin-doble-verificacion.md) | Sin doble verificación (MFA) al entrar | Aceptada |
| [034](034-alta-de-empresas.md) | Alta de empresas desde el panel (solo superadministrador) | Aceptada |
| [035](035-solicitudes.md) | Solicitudes de ropa, EPP, herramientas, repuestos y compras | Aceptada |
| [036](036-herramientas-y-prestamos.md) | Herramientas con código, asignaciones y préstamos | Aceptada |
| [037](037-herramientas-alta-separada-y-lugar.md) | Herramientas: el alta no es la entrega, y cada una tiene su lugar | Aceptada |
| [038](038-archivos-en-storage.md) | Archivos en Supabase Storage: privados, versionados y con URL firmada corta | Aceptada |
| [039](039-marca-del-sistema.md) | Marca del sistema: nombre y logo editables por el superadministrador | Aceptada |
| [040](040-logo-de-empresa-e-imagen-de-local.md) | Logo de cada empresa e imagen de cada local | Aceptada |
| [041](041-auditorias-de-herramientas.md) | Auditorías de herramientas con foto, GPS y revisión del pañol | Aceptada |
| [042](042-historial-de-cambios.md) | Historial de cambios en el panel (quién cambió qué y cuándo) | Aceptada |
| [043](043-fotos-en-tickets-y-ordenes.md) | Fotos y archivos en tickets y órdenes de trabajo | Aceptada |
| [044](044-mi-empresa.md) | "Mi empresa": el administrador cambia el logo de su empresa | Aceptada |
| [045](045-informe-de-trabajo.md) | Informe de trabajo de la OT (imprimir o guardar como PDF) | Aceptada |
| [046](046-diferencias-de-auditorias.md) | Diferencias de una auditoría de herramientas | Aceptada |
| [047](047-retencion-gps.md) | Seguimiento GPS: cada 2 minutos y 15 días guardado | Aceptada |
| [048](048-tipo-de-auditoria-automatico.md) | El tipo de auditoría lo decide el sistema, técnico por técnico | Aceptada |
| [049](049-reportes-de-gerencia.md) | Reportes de gerencia por local y por técnico, a Excel y PDF | Aceptada |
| [050](050-listas-grandes.md) | Listas grandes: de a 1000 filas e índices por fecha | Aceptada |
| [051](051-formularios-reutilizables-por-uso.md) | Para qué se usa cada formulario y sugerencias al armar OTs y planes | Aceptada |
| [052](052-plan-en-varios-locales.md) | Plan en varios locales de una vez (o por tipo de equipo) | Aceptada |
| [053](053-comprobantes-en-pdf.md) | Comprobante de entrega y ticket en PDF | Aceptada |
| [054](054-app-tecnicos-primera-entrega.md) | App de técnicos: ingreso, términos y mis OTs | Aceptada |
| [055](055-formularios-en-la-app.md) | Formularios en la app (fotos, firma, GPS y QR) | Aceptada |
| [056](056-gps-sin-repetir-el-mismo-lugar.md) | GPS: no guardar la misma posición repetida | Aceptada |
| [057](057-inicio-de-lo-general-a-lo-particular.md) | Inicio ordenado de lo más general a lo más particular | Aceptada (Inicio: reemplazada por 059) |
| [058](058-listas-desplegables-con-crear-y-sugeridos.md) | Listas desplegables: filtradas, con "+ Crear …" y Sugeridos / Otros | Aceptada |
| [059](059-inicio-diario-y-configuracion.md) | Inicio con lo de todos los días; lo demás en Configuración | Aceptada |
| [060](060-sello-de-ubicacion-y-seguimiento-en-la-app.md) | Sello de ubicación en las acciones de la OT y seguimiento desde la app | Aceptada |
| [061](061-avisos-push-en-la-app.md) | Avisos push en la app de técnicos | Aceptada |
| [062](062-trabajo-sin-senal-en-la-app.md) | Trabajo sin señal en la app de técnicos | Aceptada |
| [063](063-auditorias-de-herramientas-en-la-app.md) | Auditorías de herramientas en la app | Aceptada |
| [064](064-actualizaciones-y-reporte-de-errores.md) | Actualizaciones automáticas y reporte de errores en todos los sistemas | Aceptada |
| [065](065-menus-de-la-app.md) | Menús de la app: ☰ a la izquierda y ⋮ a la derecha | Aceptada |
| [066](066-confirmacion-de-lectura-de-avisos.md) | Campanita de avisos y confirmación de lectura con constancia | Aceptada |
| [067](067-mi-perfil-y-credencial-digital.md) | Mi perfil y credencial digital en la app | Aceptada |
| [068](068-portal-de-encargados.md) | Portal de encargados (Mi local) para el celular | Aceptada |
| [069](069-app-tecnicos-materiales-y-a-cargo.md) | App de técnicos: pedir materiales, A mi cargo y Cómo llegar | Aceptada |
| [070](070-calendario-preventivo-anual.md) | Calendario preventivo del año | Aceptada |
| [071](071-control-de-visitas.md) | Control de visitas | Aceptada |
| [072](072-reposicion-epp.md) | Reposición de ropa y EPP por técnico | Aceptada |
| [074](074-avisos-de-atrasos.md) | Avisos diarios de OT vencidas y de ropa o EPP para reponer | Aceptada |
| [075](075-planes-desde-realizada.md) | Planes preventivos: la próxima fecha desde el día en que se hizo | Aceptada |
| [073](073-correctiva-desde-fallas.md) | OT correctiva desde las fallas de un formulario | Aceptada |
| [076](076-repuestos-por-ot.md) | Repuestos usados en cada OT | Aceptada |
| [077](077-hoja-de-etiquetas-qr.md) | Hoja de etiquetas QR por local | Aceptada |
| [078](078-aviso-herramientas-al-desactivar.md) | Aviso de herramientas a cargo al desactivar a una persona | Aceptada |
| [079](079-agenda-arrastrar.md) | Pasar una OT a otro día arrastrándola en la agenda | Aceptada |
| [080](080-importar-articulos.md) | Importar artículos de stock desde Excel | Aceptada |
| [081](081-etiquetas-herramientas.md) | Etiquetas QR de herramientas | Aceptada |
| [082](082-fechas-dd-mm-aaaa.md) | Fechas siempre dd/mm/aaaa y hora de 24 h | Aceptada |
| [083](083-entregas-en-mano.md) | Entregas en mano con confirmación del técnico y control de stock opcional | Aceptada |
| [084](084-boton-volver.md) | Botón Volver y barra de arriba en todas las pantallas | Aceptada |
| [085](085-locales-marca-razon-social.md) | Marca, localidad, razón social y CUIT de cada local | Aceptada |
| [086](086-crear-desde-todas-las-listas.md) | "+ Nuevo …" en todas las listas de cosas que se pueden crear | Aceptada |
| [087](087-ubicar-locales-por-direccion.md) | Ubicar los locales por su dirección | Aceptada |
| [088](088-personal-y-responsables-de-local.md) | Todo el personal con sus roles y el personal de cada local | Aceptada |
| [089](089-mapa-tecnicos-y-locales-con-pedidos.md) | Mapa de seguimiento: técnicos arriba, filtros y locales con pedidos | Aceptada |
| [090](090-ubicacion-con-app-cerrada.md) | Ubicación del técnico con la app cerrada | Aceptada |
| [091](091-editar-y-eliminar-desde-las-listas.md) | Editar y eliminar desde las listas y tablas | Aceptada |
| [092](092-planilla-mensual-de-turnos.md) | Planilla mensual de turnos con fichas de color | Aceptada |
| [093](093-legajo-e-invitacion-por-whatsapp.md) | Legajo de cada persona, invitación por WhatsApp e ingreso con usuario | Aceptada |
| [094](094-llegue-me-fui.md) | Llegué / me fui: entrada y salida del local en la app | Aceptada |
| [095](095-ubicacion-en-vivo.md) | Ubicación en vivo: pedirle la ubicación al celular del técnico | Aceptada |
| [096](096-solicitudes-tipos-areas-reservas.md) | Solicitudes v2: tipos y áreas, reserva y descuento de stock, fotos | Aceptada |
| [097](097-herramientas-desde-solicitud.md) | Entregar herramientas con código desde una solicitud | Aceptada |
| [098](098-fotos-de-formularios-en-storage.md) | Fotos, archivos y firma de formularios en Storage, también desde el panel | Aceptada |
| [099](099-agente-ia-tickets.md) | Agente de IA para tickets: sugerencias que aprueba una persona | Aceptada |
| [100](100-panel-rapido-al-tocar.md) | El panel responde al instante al tocar un botón | Aceptada |
| [101](101-sin-precarga-de-pantallas.md) | Sin precarga automática de pantallas en el panel | Aceptada |
| [102](102-ingreso-con-usuario-seguro.md) | Ingreso con nombre de usuario sin mostrar el mail, con límite de intentos | Aceptada |
| [103](103-arreglos-del-informe-de-prueba.md) | Arreglos del informe de prueba del panel (fallas) | Aceptada |
| [104](104-informe-de-prueba-cosas-incomodas.md) | Arreglos del informe de prueba del panel (cosas incómodas, parte 2) | Aceptada |
| [105](105-solo-tecnicos-feriados-eliminar.md) | Solo técnicos en las listas, feriados en turnos y eliminar lo que nunca se usó | Aceptada |
| [106](106-mapa-importar-roles-modulo.md) | Marcar en el mapa, importar herramientas y personal, y permisos por módulo | Aceptada |
| [107](107-sitios-y-depositos-una-lista.md) | Sitios y Depósitos, una sola lista | Aceptada |
| [108](108-arreglos-chicos-del-informe.md) | Arreglos chicos del informe: OT desde ticket, asignación, planes, unidades e historial | Aceptada |
| [109](109-enlace-clave-nueva.md) | Enlace para elegir clave nueva, para cualquier persona activa | Aceptada |
| [110](110-personal-sin-contacto.md) | Importar personal sin mail ni teléfono | Aceptada |
| [111](111-tipos-de-equipo.md) | Tipos de equipo en una lista gestionable | Aceptada |
| [112](112-usuario-con-contrasena.md) | Crear un usuario con contraseña y poner una contraseña nueva | Aceptada |
| [113](113-logos-de-marcas.md) | Logo de cada marca de locales | Aceptada |
| [114](114-recorridas.md) | Recorridas de local: tareas y equipos fuera de servicio que se vuelven tickets | Aceptada |
| [115](115-eliminar-recorrida.md) | Eliminar una recorrida sin terminar (queda cancelada) | Aceptada |
| [116](116-jerarquia-de-roles.md) | Jerarquía de roles: cada uno gestiona a los de rol menor | Aceptada |
| [117](117-tablero-por-local-e-indicadores-de-tecnicos.md) | Tablero por local e indicadores de cada técnico | Aceptada |
| [118](118-varios-tickets-en-una-ot.md) | Varios tickets del mismo local en una sola OT | Aceptada |
| [119](119-reglas-rls-auth-uid-una-vez.md) | Las reglas RLS calculan auth.uid() una sola vez por consulta | Aceptada |
| [120](120-zod-4.md) | Validación con zod 4 (arregla la vulnerabilidad alta de zod 3) | Aceptada |
| [121](121-inicio-app-tecnicos.md) | Inicio de la app de técnicos con botones y burbujas de pendientes | Aceptada |
| [122](122-seleccionar-todos.md) | Seleccionar todos en las listas desplegables de varias opciones | Aceptada |
| [123](123-compartir-enlaces.md) | Compartir enlaces de la app, el portal y el panel; `/app` fijo para la APK | Aceptada |
| [124](124-pruebas-rapidas.md) | Pruebas del panel rápidas: solo lo cambiado y diseño en paralelo | Aceptada |
| [125](125-portal-encargados.md) | Portal de encargados: todo adentro, técnico y día, terminados con buscador y avisos al celular | Aceptada |
| [126](126-etiquetas-elegidas-compactas.md) | Muchas opciones elegidas: las primeras y "+N más" | Aceptada |
| [127](127-agenda-almanaque.md) | Agenda como almanaque: mes, semana y día, con estados, filtros y búsqueda | Aceptada |
| [128](128-portal-locales-inicio.md) | Portal de los locales con inicio de botones: pedidos, técnicos, equipos y visitas | Aceptada |
| [129](129-entregas-parciales-solicitudes.md) | Entregas parciales de solicitudes: lo entregado y lo que falta de cada pedido | Aceptada |
| [130](130-aviso-ot-que-no-se-pasa-por-alto.md) | El aviso de OT asignada no se puede pasar por alto: alarma, insiste y avisa a quien asigna | Aceptada |
| [131](131-reporte-guiado-portal.md) | Reporte guiado del portal: qué pasa, peligro, cómo los afecta, horario y contacto | Aceptada |
| [132](132-tecnicos-a-cargo.md) | Técnicos a cargo del supervisor regional: ve lo de sus técnicos y arrancan con sus locales | Aceptada |
| [133](133-nueva-ot-tecnico-local-arriba.md) | Nueva OT: técnico y local arriba (el primero filtra al otro), formulario y fecha obligatorios, hora aparte y opcional | Aceptada |
| [134](134-encargado-solo-portal.md) | El encargado de local solo entra al portal: las direcciones del panel lo llevan a su portal | Aceptada |
| [135](135-reporte-una-pantalla-local-y-videos.md) | Reportar un problema en una sola pantalla, con el local elegido y videos cortos directo a Storage | Aceptada |
| [136](136-tecnicos-solo-app.md) | Los técnicos solo entran a la app: el sistema y el portal los mandan a Entrá desde la app | Aceptada |
| [137](137-tecnico-ve-pedido-del-local.md) | El técnico ve en la app lo que mandó el local (peligro, contacto con Llamar, fotos y videos), solo de sus OT | Aceptada |
| [138](138-misma-ot-panel-app-y-mensajes-al-local.md) | La misma OT en el panel y en la app (mismas secciones) y mensajes y fotos entre el técnico y el local | Aceptada |
| [139](139-eliminar-usuario-y-cambiar-mail.md) | Eliminar a una persona para siempre (cuenta cerrada, historial intacto); el mail como campo del legajo (también el propio y en la app) | Aceptada |
| [140](140-ficha-solicitud-clara-y-admin-aprueba-la-suya.md) | Ficha de la solicitud con tabla Lo pedido, sin stock si la empresa no lo usa, y el administrador aprueba la suya si no hay otro | Aceptada |
| [141](141-entregas-con-solicitudes-nuevas-y-fotos-del-tecnico.md) | Entregas muestra todas las solicitudes activas (también las nuevas, con Aprobar) y el técnico manda fotos al pedir | Aceptada |
| [142](142-nueva-entrega-con-solicitudes-y-solicitudes-antes.md) | Nueva entrega muestra las solicitudes activas para entregar; Solicitudes va antes que Entregas en Inicio y el menú | Aceptada |
| [143](143-pedir-solicitud-por-mail-con-pdf.md) | Pedir por mail lo elegido de una solicitud: borrador para Outlook con el PDF adjunto, mail sin PDF o solo el PDF | Aceptada |
| [144](144-informe-diario-del-tecnico.md) | Informe diario del técnico: OT del día y llegadas solas, tareas propias (dónde y qué hizo) en la app; en el panel, por técnico y por día | Aceptada |
| [145](145-llegadas-y-salidas-automaticas-por-gps.md) | Llegadas y salidas automáticas por GPS (sin botones), aviso a coordinadores y administrador, Activar avisos en el panel y Recorrido al final del informe diario | Aceptada |
| [146](146-almanaque-de-ot-en-la-app.md) | Almanaque de OT en la app en lugar de Mis OT: el mes con las OT de cada día, hechas y por hacer | Aceptada |
| [147](147-publicar-turnos.md) | Publicar turnos: los técnicos ven el cronograma cuando se publica y les llega un aviso de lo que cambió | Aceptada |
| [148](148-presencia-por-celular.md) | Llegadas y salidas por celular: otro celular con la misma cuenta o un salto del GPS no marcan la salida (corrige ADR 145) | Aceptada |
| [149](149-completar-la-ot-en-una-pantalla.md) | Completar la OT en una sola pantalla de la app (formularios integrados, comentarios, materiales usados, firmas del local y del técnico) y finalizar con el cierre | Aceptada |
| [150](150-materiales-y-solicitudes-en-el-informe-diario.md) | Materiales usados y solicitudes del día al final del informe diario; materiales y Pedir materiales en las tareas propias | Aceptada |
| [151](151-solicitud-unida-a-la-tarea.md) | La solicitud pedida desde una tarea propia queda unida a la tarea (se ve en el informe y en la ficha de la solicitud) | Aceptada |
| [152](152-seguimiento-por-tecnico.md) | Horario de seguimiento por técnico: según sus turnos publicados (trabajo y guardia activa), el de la empresa si no tiene turnos, o las 24 horas con el tilde de su ficha | Aceptada |
| [153](153-sin-videos-y-fotos-mas-livianas.md) | Sin videos por ahora (solo fotos en el reporte del local, también bloqueado en Storage) y fotos más livianas (1280 px, unos 100 KB) | Aceptada |
| [154](154-cuadrillas-de-tecnicos.md) | Cuadrillas de técnicos por día: las arman coordinación o los técnicos con confirmación; una sola tarea para todos en el informe diario | Aceptada |
| [155](155-cuadrillas-en-vivo-y-vehiculos.md) | Cuadrillas en vivo (dibujo y mapa, se mueve arrastrando) y vehículos que rotan: se eligen por día, para la cuadrilla o el que anda solo | Aceptada |
| [156](156-entrega-de-vehiculos.md) | Entrega de vehículos entre técnicos: control al recibir, historial de quién lo tuvo, pendientes que van con el vehículo y multas | Aceptada |
| [157](157-reporte-mas-corto-y-whatsapp.md) | Reportar un problema más corto (equipo, especialidad, texto, prioridad, fotos y contacto) y WhatsApp del local al técnico en turno o al supervisor regional | Aceptada |
| [158](158-arreglos-de-la-prueba-completa.md) | Arreglos de la prueba completa del panel: mensajes a la vista, horas sin pausas, Lejos por la llegada, avisos Para hacer / Para saber, columnas guardadas, Mandar a la guardia, historial de a 50 y recorridas que se terminan solas | Aceptada |
| [159](159-firma-en-la-app.md) | Todo lo que recibe un técnico (EPP, insumos, herramientas) lo firma en su app; en el panel solo se registra la entrega | Aceptada |
| [160](160-devolucion-en-la-app.md) | La devolución de una herramienta la firma el técnico en su app; el pañol solo la registra | Aceptada |
| [161](161-avisos-que-se-entienden.md) | Avisos en tarjetas, con título que dice qué pasó y el botón a mano; tocarlo cuenta como leído | Aceptada |
| [162](162-historiales-cerrados.md) | Los historiales de las fichas arrancan cerrados y se abren tocando el título; lo importante se ve igual | Aceptada |
| [163](163-fotos-de-articulos-y-herramientas.md) | Foto opcional de artículos y herramientas; la herramienta usa la última, de la auditoría o del panel | Aceptada |
| [164](164-proveedores.md) | Proveedores con especialidad y teléfono; se asignan a una OT y se habilitan de a uno para el Supervisor regional | Aceptada |
| [165](165-asigna-el-supervisor-regional.md) | El Supervisor regional asigna las OT de sus locales a sus técnicos o a un proveedor; el técnico es opcional en Nueva OT | Aceptada |
| [166](166-nombres-de-roles.md) | Administrador, Coordinador y Supervisor regional pasan a Gerente, Jefe de área y Coordinador regional; las funciones usan `roles.clave` | Aceptada |
| [167](167-observaciones-del-pedido.md) | Descripción u observaciones siempre habilitada en cada renglón de una solicitud | Aceptada |
| [168](168-publicar-sin-cortar-a-nadie.md) | Clave fija de acciones del servidor y no perder lo escrito cuando se publica una versión | Aceptada |
| [169](169-pedidos-en-una-pantalla.md) | Pedidos y entregas en una sola pantalla: sin autorizaciones, entregar en un toque aunque no figure stock | Aceptada |
| [170](170-tareas-para-tildar.md) | Tareas para tildar: tipo de pregunta para confirmar tareas hechas | Aceptada |
| [171](171-listas-con-buscador.md) | Todas las listas desplegables tienen Buscar | Aceptada |
| [172](172-sin-pasar-a-otro-sector.md) | La ficha del pedido no tiene más Pasar a otro sector; queda Pedir por mail | Aceptada |
| [173](173-ayuda-con-buscador.md) | Ayuda en la barra: el manual con buscador de preguntas | Aceptada |
| [174](174-documentos-de-vehiculos.md) | Papeles de los vehículos en Documentos, a mano del técnico que lo lleva | Aceptada |
| [175](175-editor-de-formularios.md) | Editor de formularios: tarjetas limpias, tres pestañas y guardado solo | Aceptada |
| [176](176-permisos-una-vez-por-consulta.md) | Los permisos se calculan una vez por consulta | Aceptada |
| [177](177-volver-a-mandar.md) | App: una falla del servidor se reintenta y lo rechazado se puede volver a mandar | Aceptada |
| [178](178-copias-de-seguridad.md) | Copias de seguridad cifradas en el Google Drive del dueño | Aceptada |
| [180](180-app-tecnicos-mas-facil.md) | App de técnicos más fácil: el paso que sigue abajo, sin señal en todas las pantallas y lo urgente primero | Aceptada |
| [181](181-portal-del-encargado-en-palabras-simples.md) | Portal del encargado en palabras simples: quién viene, qué día y firmar arriba | Aceptada |
| [182](182-avisos-en-tarjetas-y-colores-de-estado.md) | Avisos en tarjetas en el panel y el portal, y un solo criterio de color para los estados | Aceptada |
| [183](183-oficina-para-hacer-hoy-y-navegacion.md) | Oficina: Para hacer hoy, fichas con orden fijo y una sola forma de volver | Aceptada |
| [184](184-panol-mostrador-y-oficina.md) | Mostrador del pañol y pantallas de oficina más directas | Aceptada |
| [185](185-urgentes-sin-codigo.md) | Avisos a quien asigna sin el código en el título | Aceptada |
| [186](186-pantallas-livianas-y-politica-de-contenido.md) | Pantallas que piden solo lo que muestran, política de contenido y revisor de código | Aceptada |
| [187](187-oficina-listas-en-celular-mapa-pedidos-reportes.md) | Oficina: "Filtrar y ordenar" en el celular, menú "Más", mapa protagonista y gráfico por local | Aceptada |
| [188](188-app-barras-y-teclado.md) | App: nada queda debajo de los botones de Android ni del teclado | Aceptada |
| [189](189-informe-tus-locales-primero.md) | Informe diario: tus locales primero, y la unidad de los materiales como lista | Aceptada |
| [190](190-informes-sin-revision.md) | Los informes diarios no se revisan, y sin cuadro de días con actividad | Aceptada |
| [191](191-ot-mas-simple.md) | OT más simple: la misma firma del local en todos lados, sin comentarios y la app sin datos de más | Aceptada |
| [192](192-pedido-sin-duplicar.md) | Un pedido de materiales de la app entra una sola vez | Aceptada |
| [193](193-sin-comentarios-del-trabajo.md) | La OT se cierra sin "Comentarios del trabajo" | Aceptada |
| [194](194-letra-de-la-app.md) | La app usa la misma letra que el panel | Aceptada |
| [195](195-pedir-mas-dias.md) | El técnico pide más días para una herramienta desde la app | Aceptada |
| [196](196-renglones-que-se-confirman.md) | Los materiales se confirman de a uno y quedan como renglón | Aceptada |
| [197](197-datos-por-tema-e-indices.md) | Acceso a datos por tema e índices de relaciones | Aceptada |
| [198](198-revision-de-la-app-tarea-por-tarea.md) | Revisión de la app tarea por tarea, con un Supabase de mentira | Aceptada |
| [199](199-revision-del-portal-tarea-por-tarea.md) | Revisión del portal tarea por tarea, y vuelta al reporte corto del ADR 157 | Aceptada |
| [200](200-pedidos-en-la-ot-y-buscar-sin-tildes.md) | Lo pedido se ve en la OT y los buscadores no miran tildes | Aceptada |
| [201](201-preparar-google-play.md) | Todo listo para Google Play: privacidad, aviso de ubicación, ícono y fichas | Aceptada |
| [202](202-tickets-tecnicos.md) | Tickets técnicos: el técnico reporta un problema que no puede resolver | Aceptada |
