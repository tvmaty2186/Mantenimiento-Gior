# Bitácora – detalle por fecha (4 al 31 de diciembre de 2026)

Este es el §10 de `docs/BITACORA.md` tal como estaba el 31/12/2026, antes de ordenarlo por tema. Va de lo más nuevo a lo más viejo.
Algunas cosas ya cambiaron después: lo que vale hoy está en `docs/BITACORA.md` §10. Este archivo **no se actualiza**.

**Un pedido entra una sola vez (31/12, ADR 192):** `public.pedir_materiales()` con número de operación; la app lo manda desde el primer intento (`intentoDePedido`, `operacionDePedido`) y lo conserva en la cola. Migración `20261231002000`, prueba 113. Por EAS.
**OT más simple (31/12, ADR 191):** firma del local igual en app, panel y portal (nombre, conforme, comentario, firma; sin cargo ni calificación). Sin sección Comentarios en la OT (panel y app; `ot_comentarios` queda sin uso). En la app, sin Datos de la OT ni Técnicos asignados; Fotos y archivos solo para ver. Sin migraciones. App por EAS.
**Sin revisión de informes (31/12, ADR 190):** se sacó del panel todo lo de "Marcar revisado" (Inicio, Informes diarios, informe del técnico, Repositorio). La tabla `revisiones_informe` queda sin uso en la base. También se sacó el cuadro **Días con actividad** del informe del técnico.
**Informe diario, tus locales primero (31/12, ADR 189):** `localesParaElegir` en `utils/visitas.ts`; el informe carga `misLocales` y muestra esos locales bajo **Tus locales**; al buscar, todos. La caché de locales de la empresa pasó a `localesEmpresa.` (chocaba con Mis locales). **Unidad como lista** (`SelectorUnidad`) en materiales usados, cierre de OT y pedir; 35 unidades en `@gior/shared`; migración `20261231001000_unidad_en_pedido.sql` (el pedido guarda la unidad elegida; prueba 112). Por EAS.
**App: botones de Android y teclado (31/12, ADR 188):** `lib/teclado.ts` (`useTeclado`, `avisarCampoEnfocado` desde `Campo`), `utils/teclado.ts` con prueba; `Pantalla` y `HojaInferior` dejan lugar al teclado y bajan hasta el campo; las cinco listas sin `Pantalla` suman `insets.bottom`; los Modal con `navigationBarTranslucent`. Por EAS, sin APK nuevo. Falta probarlo en un celular real.
**Resto de la auditoría técnica (30/12, ADR 186):** migración `20261230007000`, prueba 111. Las pantallas piden con `FiltroOrdenes`/`FiltroTickets` (`lib/pedir.ts`); política de contenido en `proxy.ts` y `lib/politica-contenido.ts` (lo que se cargue de otra dirección se suma ahí); contraseñas fáciles rechazadas (`packages/shared/src/contrasena.ts`); `pnpm lint` en CI (`eslint.config.mjs`). Órdenes y Tickets: lo cerrado, por fechas (90 días de entrada).
**Avisos de seguridad de paquetes (30/12):** los graves de `pnpm audit` (`node-forge`, `domutils`, `tinypool`) son de las herramientas de compilar y probar la app; ninguno está en el panel. Se van al subir Expo y Vitest.
**Copia de seguridad probada de punta a punta (30/12):** se bajó del Drive la copia real, se abrió con la frase y se cargó en una base vacía: mismas filas que producción en las tablas comparadas, 267 relaciones sanas, claves de acceso iguales y las 72 fotos. Repetir cada tres meses.
**Arreglos de la auditoría de diseño (30/12, ADR 180 a 184):** 99 hallazgos en cinco tandas (ramas `claude/ux-tanda*`). Unidas las cinco: **ADR 180** app (barra fija con el paso que sigue en la OT, franja "Sin señal · datos de las HH:MM", pedido de materiales en la cola, lo vencido primero, modo sol); queda sin hacer la fuente Atkinson y "pedir más días" en herramientas. **ADR 181** portal en palabras simples (quién va y cuándo arriba, firmar en tarjeta). **ADR 182** avisos en tarjetas en panel y portal (`componentes/avisos/ListaAvisos.tsx`, `dibujoDeAviso` en `@gior/shared`: todo aviso nuevo del catálogo necesita ahí su color y dibujo) y un solo criterio de colores (`packages/ui/src/estados.ts`, doc 11 §3.3); migración `20261230003001` aplicada en producción, prueba 107. **ADR 185** (30/12): "Urgente para asignar", "Sin técnico disponible" y "Sin atender" ya dicen qué es el trabajo, con el local y el código abajo (migración `20261230006001`, aplicada en producción; prueba 019). **Tanda 4** (oficina, ADR 183, unida el 30/12): Inicio con lo de hoy, Tickets y OT con pestañas (abren en Pendientes), acción que sigue arriba en las fichas, encabezado más bajo con Salir en el menú de la persona, campanita con los últimos 8 avisos, turnos mes y semana coherentes y **Marcar revisado** en el informe diario (`public.revisiones_informe`, solo INSERT; migración `20261230004001` aplicada en producción, prueba 110). Lo que quedó a medias se completó en el **ADR 187** (30/12): en el celular **Filtrar y ordenar** en hoja inferior (`HojaInferior`) y **Más ▾** en el encabezado de página (opción `mas`); Seguimiento con mapa al 70 %, panel de técnicos a la izquierda, **Capas ▾** sobre todos los mapas y tramos al lado; Pedidos con "Entregar 5 m" y **Más ▾**; Reportes con barras "OT por local" en CSS. Sin migraciones. **Tanda 5** (configuración y pañol, ADR 184): abajo.
**Mostrador del pañol y oficina más directa (30/12, ADR 184, tanda 5):** `/admin/herramientas/entregar` (`Mostrador.tsx`), firma en el mostrador y **Deshacer devolución**, stock con varios renglones, importador que toma las filas buenas y deja bajar las que fallan, alta de técnico en un paso, fichas de local y equipo con pestañas (`componentes/PestanasFicha.tsx`, `?ver=`) y `TablaDatos` de a 200 filas. Funciones `entregar_herramientas`, `devolver_herramienta_firmada`, `deshacer_devolucion` y `mover_stock_varios`; migración `20261230005001` aplicada en producción el 30/12, prueba 109. La app no cambia.
**Copias de seguridad (30/12, ADR 178):** función `copia-seguridad`, migración `20261230000200`, prueba 108; programa de Google `docs/copias/Copias.gs`; abrir y recuperar en `docs/copias/README.md`. El código de conexión se crea a mano y sirve una vez. **Instaladas y comprobadas el 30/12** (primera copia en Drive con el tamaño justo); la primera automática es la madrugada del 31/12.
**Permisos rápidos (30/12, ADR 176):** migración `20261230000100`, prueba 107. Reglas de lectura con `privado.empresas_con`, `locales_con`, `ots_con` y `mis_empresas`. **Volver a mandar en la app (ADR 177):** `esPasajero` en `utils/errores.ts`, `reintentada` y `conFalla` en `utils/cola.ts`. Salieron de la auditoría técnica del 30/12; el resto se completó en los ADR 178 y 186.
**Editor de formularios nuevo (29/12, ADR 175):** `app/admin/formularios/[id]/Constructor.tsx` (pestañas, guardado solo, deshacer) y `componentes/formularios/` (`EditorCampo`, `MuestraPregunta`, `iconosTipo`, `useArrastre`); reglas nuevas en `@gior/shared` (`cambiarTipoCampo`, `completarBorrador`, `abrirBorrador`). Sin migraciones ni cambios en la app.
**Papeles de los vehículos (29/12, ADR 174):** `documentos.vehiculo_id`; solapa Documentación en `app/admin/vehiculos/[id]`; app `documentos-vehiculo.tsx` y `lib/documentos.ts` (fotos guardadas en el celular); migraciones `20261229000900` y `001000` aplicadas en producción, prueba 106. **Ayuda (ADR 173):** `manual.json` se regenera con `node apps/web/scripts/manual.mjs` al tocar `docs/manual`.
**Pedidos y entregas en una pantalla (29/12, ADR 169):** `app/admin/solicitudes/` (`ListaPedidos`, `BotonesPedido`, `acciones-pedido.ts`:
qué puede hacer cada uno), `public.pedidos()`; migración `20261229000700`, prueba 105. No hay autorizaciones y se entrega aunque no figure
stock (pedido del dueño). `/admin/entregas` redirige; quedan `entregas/nueva` y `entregas/[id]`.
**Proveedores y asignación del supervisor regional (29/12, ADR 164 y 165):** `/admin/proveedores`,
`app/admin/ordenes/SeccionProveedor.tsx`; migraciones `20261229000100` a `000300`, pruebas 101 y 102. Técnico opcional en Nueva OT;
aviso `ot.para_asignar`. No hay precios ni facturas de proveedores.
**Nombres de los roles (29/12, ADR 166):** Administrador → **Gerente**, Coordinador → **Jefe de área**, Supervisor regional →
**Coordinador regional**. Lo escrito antes usa los nombres viejos. Buscar roles por `clave`/`privado.rol_base()`, no por nombre
(migración `20261229000400`, prueba 103). En Gior, Jefe de área tiene por ahora los mismos permisos que Gerente (pedido del dueño).
**Avisos de la app (24/12, ADR 161):** tarjetas en `components/tarjeta-aviso.tsx`, reglas en `utils/avisos.ts`; migración
`20261224001300_avisos_que_se_entienden.sql` (prueba 099).
**Devolución en la app (24/12, ADR 160):** migración `20261224001200_devolucion_en_la_app.sql` (prueba 098); pantalla
`app/devolucion/[id].tsx`.
**Firma en la app (24/12, ADR 159):** migración `20261224001100_firma_en_la_app.sql` (prueba 097). Herramientas y retiros en pañol
quedan **Por confirmar** (`confirmada_en`, `dada_en`) hasta que el técnico firma en `app/entrega/[id].tsx`.
**Arreglos de la prueba completa (24/12, ADR 158):** `componentes/irAlMensaje.ts` (mensajes a la vista, dentro de
`useEnvio`), `trabajo_de_ordenes()` (horas sin pausas), `AVISOS_PARA_SABER`, columnas `secundaria` en `TablaDatos`,
`not-found.tsx`, y recorridas que se terminan solas. Migración `20261224001000_arreglos_del_informe.sql`, prueba 096. La
app solo cambió un texto (**Mandar a la guardia**), publicado por EAS. Datos para acomodar (los tiene el dueño):
OT-000003 asignada a una cuenta de baja, depósitos "DEPOCITO", logo sin cargar.
**Reporte más corto y WhatsApp en el portal (24/12, ADR 157):** `app/local/nuevo/NuevoProblema.tsx` y
`app/local/BotonWhatsapp.tsx`; `contactos_del_pedido()` y `privado.en_turno_ahora()` (migración
`20261224000500_whatsapp_del_local.sql`, prueba 095). El dueño tiene que cargar los teléfonos: sin teléfono no hay botón.
**Entrega de vehículos entre técnicos (24/12, ADR 156):** migración `20261224000600_entrega_de_vehiculos.sql` (prueba 094),
aplicada en producción: `vehiculo_entregas`, `vehiculo_eventos`, `vehiculo_reglas` y `vehiculo_multas`; reemplaza `vehiculo_usos`.
Reglas y textos comunes: `packages/shared/src/vehiculos.ts`. Panel: `app/admin/vehiculos` y `componentes/vehiculos`. App:
`app/vehiculo.tsx`, `recibir-vehiculo.tsx`, `entregar-vehiculo.tsx` y `lib/vehiculos.ts`. Tarea diaria `gior-vehiculos`.
Sigue: rediseñar la lista de avisos de la app (mostrar primero una maqueta).
**Cuadrillas en vivo y vehículos (24/12, ADR 155):** `/admin/tecnicos/en-vivo` (dibujo y `?ver=mapa`) y `/admin/vehiculos`.
Tablas `vehiculos` y `vehiculo_usos` (migraciones `20261224000300_catalogo_permisos.sql` y
`20261224000400_vehiculos_en_vivo.sql`, prueba 093); permisos `cuadrillas.ver_en_vivo` y `vehiculos.administrar`. Qué se
dibuja y dónde: `packages/shared/src/en-vivo.ts`; dibujos: `componentes/cuadrillas/dibujos.tsx`. App: `app/vehiculo.tsx` y la
tarjeta de cuadrilla. Demo con mucha gente: `GIOR_DEMO_GENTE=1`. Falta que el dueño pase el resto de los vehículos.
**Cuadrillas de técnicos (24/12, ADR 154):** tablas `cuadrillas`, `cuadrilla_integrantes` y `tarea_participantes`
(migraciones `20261224000100_catalogo_permisos.sql` y `20261224000200_cuadrillas.sql`, prueba 092), permiso
`cuadrillas.gestionar`. Panel: `/admin/tecnicos/cuadrillas` y tabla de Técnicos (`componentes/cuadrillas/`). App:
`components/tarjeta-cuadrilla.tsx` (Inicio e Informe diario) y `app/cuadrilla.tsx`. Una tarea compartida es una sola fila.
**Rediseño de los avisos de la app (PENDIENTE):** al dueño le gustó la propuesta (tarjetas separadas, color e ícono por
tipo, agrupadas por día); primero hay que mostrarle una imagen.
**Sensores IoT de ESP Design (21/12, PENDIENTE, nada construido):** todavía no se compraron dispositivos. La API del
proveedor, lo que pidió el dueño (panel de sensores por local, alertas, Wi-Fi, avisos) y las preguntas abiertas están
en `docs/integraciones/espdesign-sensores.md`, con la especificación original en `espdesign-openapi.json`.
Decisión del dueño (22/12): las alarmas no se toman del proveedor; Gior lee las mediciones y las reglas de alarma se
configuran en el panel (§4.5 del documento).
**Sin videos y fotos más livianas (22/12, ADR 153):** `VIDEOS_HABILITADOS = false` (`packages/shared/src/videos.ts`):
el reporte del local ya no ofrece videos y el bucket `archivos` no los acepta (migración `20261222000500_sin_videos.sql`,
4 MB). Fotos a 1280 px de lado mayor, JPEG (app 0,6, panel 0,7), unos 100 KB. Los formularios nunca tuvieron videos.
**Prueba en curso (22/12):** a pedido del dueño, los 30 técnicos activos de Gior tienen **Seguir las 24 horas** tildado en producción, para probar. Después se vuelve a ajustar técnico por técnico.
**Seguimiento por técnico (22/12, ADR 152):** `membresias.seguir_24h` y `privado.en_horario_seguimiento(empresa,
usuario, momento)`: llave de la empresa → 24 horas → turnos publicados (trabajo y guardia activa) → horario de la
empresa si no tiene turnos (migración `20261222000400_seguimiento_por_tecnico.sql`, prueba 091). App: `mi_seguimiento()`
y `enHorarioTecnico()` (shared). Panel: sección **Seguimiento GPS** en la ficha del técnico.
**Solicitud unida a la tarea (21/12, ADR 151):** `solicitudes.tarea_id` y `crear_solicitud_de_tarea()` (migración
`20261222000300_solicitud_de_tarea.sql`, prueba 090); la app (`app/pedir.tsx` con `tarea`) guarda la tarea y pide con
ella; el panel muestra **De la tarea** en la ficha de la solicitud y en el informe. Aplicada en producción el 21/12.
**Materiales y solicitudes en el informe diario (21/12, ADR 150):** `tareas_diarias.materiales` (jsonb, controlado
por `privado.materiales_validos`) y `informe_diario()` con las listas `materiales` (cierres de OT + tareas) y
`solicitudes` del día (migración `20261222000200_informe_materiales_solicitudes.sql`, prueba 089). App: editor de
materiales y **Pedir materiales** (abre `/pedir` con `motivo`) en la tarea, y dos secciones al final de `app/informe.tsx`.
Panel: dos tablas al final de `/admin/tecnicos/<id>/informe`. Migración aplicada en producción el 21/12 y app por EAS.
**Completar la OT en una pantalla (21/12, ADR 149):** `apps/mobile/src/app/ot/[id].tsx` integra los formularios
(`VistaFormulario` por tarjeta, `components/cierre-ot.tsx`) y el cierre; el borrador vive en el celular
(`borrador.ot.<id>` en `lib/almacen`). Finalizar encola las respuestas y un ítem `estado` con `cierre`
(`utils/cierre.ts`) que `lib/cola.ts` manda a `finalizar_ot_app`. Base: `cierres_ot`, `ot_materiales_usados`,
`materiales_entregados_ot()` (migración `20261222000100_cierre_ot.sql`, prueba 088). Panel: `repo.cierreOrden` y la
sección **Cierre del técnico**. Migración aplicada en producción el 21/12 y app publicada por EAS. Falta: descontar stock con lo usado cuando el técnico tenga stock propio.
**Publicar turnos (21/12, ADR 147):** `turnos` es el borrador (lo ve quien ve los turnos de la empresa);
`turnos_publicados` es lo que ven los técnicos (`mis_turnos`, `turnos_visibles` en el panel). `publicar_turnos()` copia
lo que cambió, anota en `publicaciones_turnos` y avisa (`turnos.publicados`) a cada técnico con cambios de hoy en
adelante; `turnos_por_publicar()` alimenta el cartel del panel. El despacho y el portal del local siguen leyendo
`turnos`. Migración `20261221000400_publicar_turnos.sql` (prueba pgTAP 086; 011 y 070 ajustadas), aplicada en
producción el 21/12; lo cargado antes (4 turnos) quedó publicado sin avisos. App por EAS (botón **Mis turnos** en el aviso).
**Llegadas y salidas por celular (21/12, ADR 148, arreglo de ADR 145):** la cuenta de un técnico abierta en dos
celulares inventaba salidas. La app manda `p_dispositivo` (id del celular, `src/lib/dispositivo.ts`) a
`registrar_ubicacion`; se guarda en `ubicaciones_tecnico.dispositivo`. La salida solo la marca el celular con el que
llegó (`presencia_tecnicos.dispositivo`), un salto a más de 100 km/h no cuenta y "mismo lugar" se mira por celular.
Migración `20261221000500_presencia_por_celular.sql` (prueba 087), aplicada en producción el 21/12, antes de la
actualización de la app (la app nueva manda un dato que la base vieja rechazaba).
**Llegadas y salidas automáticas (21/12, ADR 145):** la app ya no tiene **Llegué / Me fui**; la base detecta sola con
cada posición (trigger `presencia` en `ubicaciones_tecnico`, estado en `privado.presencia_tecnicos`, tarea pg_cron
`gior-presencia` cada minuto con `privado.revisar_presencias`): llegada a 100 m o menos de un local durante 2 min,
salida a más de 200 m, "sin ubicación" a los 45 min sin posiciones. `visitas_local.origen` (manual / gps /
sin_ubicacion). Avisos nuevos `tecnico.llego`, `tecnico.se_fue`, `tecnico.sin_ubicacion` para Administrador y
Coordinador (permiso `tecnicos.consultar_ubicacion`), que abren el informe diario. El panel suma **Activar avisos**
(Web Push) arriba de Avisos, porque la gestión no usa la app. **Recorrido** al final del informe diario (panel y app).
Migración `20261221000300_llegadas_automaticas.sql` (prueba pgTAP 085), aplicada en producción el 21/12 con el conector
de Supabase (el dueño pidió mandar todo a producción). Para probarlo de verdad: un técnico con la app en un local.
**Almanaque (21/12, ADR 146):** en el Inicio de la app, **Mis OT** pasa a ser **Almanaque** (`app/almanaque.tsx`,
`utils/almanaque.ts`, `ordenesDelMes`): el mes con cuántas OT tiene cada día (verde si están todas hechas); al tocar
un día, sus OT; al final, las abiertas sin fecha. Se borró `app/ordenes.tsx`. Solo app (por EAS).
**Informe diario del técnico (21/12, ADR 144):** tabla `tareas_diarias` (solo propias, hoy o ayer) y funciones
`informe_diario` / `informe_diario_dias`; permisos `informe_diario.cargar` / `informe_diario.ver` (Admin y Coordinador
también con cargar propio, por la jerarquía de roles). App: pantalla `app/informe.tsx` y botón en Inicio. Panel:
`/admin/tecnicos/[id]/informe` y botón en la ficha. Migraciones `20261221000100_catalogo_permisos.sql` y
`20261221000200_informe_diario.sql` (prueba pgTAP 084), aplicadas en producción el 21/12 con el conector de Supabase (aprobado por el dueño). La app necesita actualización por EAS para mostrar el botón.
**Pedir por mail (21/12, ADR 143):** `MailSolicitud.tsx` en la ficha; `lib/mailSolicitud.ts` (asunto, texto, mailto, .eml con `X-Unsent`) y `lib/pdfSolicitud.ts` (`pdf-lib`). No manda mails desde el servidor. Solo panel.
**Nueva entrega con solicitudes (21/12, ADR 142):** `/admin/entregas/nueva` muestra arriba `TablaPedidosEntregar`
(misma preferencia `tabla:pedidos-para-entregar`); Solicitudes antes que Entregas en `ORDEN_INICIO`. Solo panel.
**Entregas con todas las solicitudes y fotos del técnico (19/12, ADR 141):** Pedidos para entregar incluye las
"Nueva" con Aprobar (`solicitudes_para_entregar` devuelve `puedo_aprobar`); la app deja sacar o elegir hasta 4 fotos
al pedir materiales (`archivos` con entidad `solicitud`). Migración `20261219002200_pedidos_para_entregar_con_nuevas.sql`
(prueba pgTAP 083), aplicada en producción; app por EAS.
**Ficha de la solicitud y el admin aprueba la suya (19/12, ADR 140):** lo pedido es una tabla clara (**Lo pedido**:
ítem, descripción, talle, cantidad, unidad y, con entregas, entregado/en camino/falta), con Acciones justo debajo. Sin
control de stock (`usa_stock` falso, como Gior) no se muestra nada de stock. `privado.otro_aprueba_solicitud`: si
quien pidió es administrador, solo otro administrador cuenta como "otro"; si no hay, se aprueba él mismo. Migración
`20261219002100_admin_aprueba_su_solicitud.sql` (prueba pgTAP 082), aplicada en producción.
**La misma OT en el panel y en la app, y mensajes con el local (19/12, ADR 138):** la app muestra las mismas
secciones que el panel (Datos de la OT, Técnicos asignados, Fotos y archivos, Comentarios, Historial, Lo que contó el
local) con `public.ficha_ot_app`; el panel muestra Lo que contó el local en la OT. El técnico escribe y manda fotos en
la conversación del pedido (la del portal) y recibe aviso cuando el local contesta. Migración
`20261219001800_ficha_ot_app.sql` (prueba pgTAP 080), aplicada en producción; app por EAS.
**Eliminar para siempre y mail en el legajo (19/12, ADR 139):** pedidos del dueño (gestionar del todo a los perfiles
menores; "cada usuario puede editar los datos de su legajo; admin o coordinador editan o agregan el mail cuando quieran").
**Eliminar para siempre** en la ficha (sale de la empresa; no deja con OT abiertas o herramientas a cargo; sin otra
empresa se cierra la cuenta y quedan libres mail y usuario; el historial no cambia). **Email** editable en el Legajo
(panel: Mi legajo y ficha) y en la app: Mi credencial › **Editar mis datos** (Mi legajo). Nombre y apellido en el mapa
de Seguimiento y en otras listas que mostraban solo el nombre. Migraciones `20261219001900_eliminar_usuario_y_cambiar_mail.sql`
y `20261219002000_mail_propio_en_legajo.sql` (prueba pgTAP 081) y Edge Function `invitar` versión 4 (acciones `mail`
y `eliminar`), **aplicadas en producción** el 19/12 con el conector de Supabase (aprobado por el dueño); app por EAS.
`__pycache__` fuera de git. Estamos **en modo de prueba**: el dueño avisa cuándo se instala la app con la gente
(no recordárselo).
**El técnico ve lo que mandó el local (19/12, ADR 137):** en el detalle de la OT de la app, **Lo que mandó el local**
(peligro, qué pasa, horario, contacto con **Llamar**, fotos y **Ver video N**). `public.pedido_de_ot` y
`privado.ve_ot_del_ticket`: quien ve la OT ve el pedido y los archivos del ticket que la originó, sin `tickets.ver`.
Migración `20261219001700_pedido_de_ot_app.sql` (prueba pgTAP 079), aplicada en producción; app por EAS.
**Portal y accesos (19/12, ADR 134, 135 y 136):** pedidos del dueño en la sesión "Alertas de solicitudes en admin",
que se cortó por el límite de uso y se terminó desde el canal principal (rama `claude/portal-y-accesos`).
- **Reportar un problema en una sola pantalla (ADR 135):** todo a la vista; solo hace falta contar qué pasa (un
  síntoma, un peligro o el texto). Usa el local elegido en el portal (sin preguntar, con **Cambiar local**); equipo y
  tipo opcionales en listas. **Videos cortos**: hasta 2, MP4/MOV/WebM, 30 MB; el navegador los sube **directo a
  Supabase Storage** con la sesión de la persona (Vercel no deja pasar más de 4,5 MB) y el servidor los registra y
  revisa (`registrarVideo`). Migración `20261219001600_videos_reporte.sql` (bucket `archivos` a 30 MB con videos;
  `archivos` acepta videos solo en tickets; extensión con números en la ruta; prueba pgTAP 078).
- **El encargado solo entra al portal (ADR 134):** cualquier `/admin/…` lo manda a su portal (`proxy.ts` pasa la ruta
  en `x-gior-ruta`). Era trabajo de la sesión cortada (ahí numerado 132).
- **Los técnicos solo entran a la app (ADR 136):** en la web van a `/solo-app` ("Entrá desde la app", **Bajar la app**
  y **Salir**). Técnico = ejecuta y ve solo sus OT y no gestiona. En modo demo las e2e entran igual con la cookie
  `gior_pruebas_tecnico_web` (en producción no hace nada).
- Las "alertas de solicitudes" no necesitaban código: el aviso de solicitud nueva no le llega a quien la hizo (le llegó
  a los coordinadores). Para probarlo, pedir con la cuenta de un técnico.
- Sin cambios en la app de técnicos (sin EAS).
- Revisión de claves por el repositorio público (19/12): no se encontraron claves ni secretos en el código ni en el
  historial reciente; solo `.env.example` sin valores.
- Ramas: se unió todo lo de `claude/optimistic-ramanujan-ybwtim` (sesión cortada). Las ramas `capturas/portal-*`
  (16/12, capturas del portal viejo, marcadas "descartable") quedan sin unir: el portal se rehízo después y traerían
  código viejo. Las demás ramas ya estaban dentro de `main`.
**Nueva OT con técnico y local arriba (19/12, ADR 133):** pedido del dueño por llamada. Primera sección: **Técnicos**
y **Local** (el primero que se elige filtra al otro: técnico primero → solo sus locales; local primero → sus técnicos
en Sugeridos y el resto en Otros), enseguida **Formularios a completar** y **Equipos**. Obligatorios al crear: local,
formulario, fecha y técnico (salvo despacho automático). **Fecha** y **Hora (opcional)** separadas, la hora en una
lista cada 15 min. "Sin hora" = 00:00 de Argentina (sin migración); Agenda, lista de OT, plan, portal, Excel y app de
técnicos muestran solo el día. La app cambió solo en JavaScript: actualización EAS (`actualizar-preview.yml`).
El aviso "Te asignaron la OT" de una OT sin hora dice solo el día: migración `20261219001500_aviso_ot_sin_hora.sql`
(prueba pgTAP 077).
**Técnicos a cargo del supervisor (19/12, ADR 132):** pedido del dueño. En **Personal › ficha**, lista **Técnicos a
cargo** (roles con locales a cargo) y columna en Personal. El supervisor ve las OT, pedidos, Agenda y reportes de sus
técnicos aunque trabajen en otros locales (solo ver). Cada técnico sumado arranca con los locales del supervisor.
Migración `20261219001400_tecnicos_a_cargo.sql` (tabla `membresia_tecnicos`, `tiene_permiso`, `guardar_membresia` con
`p_tecnicos`, `usuarios_empresa` con `tecnicos`, `agenda.ver` al Supervisor regional; prueba pgTAP 076). Sin cambios en
la app de técnicos (sin EAS).
**Reporte guiado del portal (19/12, ADR 131):** pedido del dueño ("Reportar un problema no sirve; pensá en la info que
necesita el coordinador para saber qué pasó y a quién mandar"). **Reportar un problema** en 5 pasos con toques (después, ADR 135 lo pasó a una sola pantalla con las mismas preguntas): dónde
(equipo, o tipo = especialidad), qué pasa (síntomas) y **peligro** (con qué hacer ya), cómo los afecta (funciona,
venta, desde cuándo → **urgencia calculada**), fotos, horario para ir y contacto, y revisar. En el ticket del panel:
**Lo que contó el local** e **Historial del equipo**. Migración `20261219001300_reporte_guiado.sql` (columnas nuevas
en `tickets`, solo INSERT; con peligro queda Urgente e inmediata; prueba pgTAP 075), **aplicada en producción** el
19/12 con el conector de Supabase. Sin cambios en la app de técnicos (sin EAS).
**Entregas parciales de solicitudes (19/12, ADR 129):** pedido del dueño (desde Entregas ver lo pendiente y entregar
todo o una parte, con lo entregado y lo que falta de cada solicitud). En **Entregas**, sección **Pedidos para
entregar** con Falta / En camino / Entregado y botón **Entregar**; en la solicitud, **Cantidad a entregar** por renglón
y la lista de sus entregas. Migración `20261219001000_entregas_parciales_solicitud.sql` (tabla `solicitud_entregas`,
`entregar_solicitud`, `solicitudes_para_entregar`, `entregas_de_solicitud`; prueba pgTAP 073), **aplicada en
producción** el 19/12 con el conector de Supabase. Las entregas viejas quedaron vinculadas con todo lo pedido.
Después, **Mis pedidos** de la app muestra "Te dieron · Para retirar · Falta" por renglón (migración
`20261219001200_cantidades_mis_solicitudes.sql`, aplicada en producción; actualización EAS publicada el 19/12).
**Portal de los locales con inicio de botones (19/12, ADR 128):** pedido del dueño ("está horrible y casi sin
funcionalidad"). Inicio con botones y burbujas, Cambiar local (supervisores), Pedidos (Abiertos / Para firmar),
Técnicos (referente = Supervisor regional del local, con Llamar y WhatsApp; técnicos del local con cómo están hoy),
Mis equipos (con problemas primero y ficha con sus pedidos) y Próximas visitas (OT del mes). Migración
`20261219000900_portal_locales.sql` (`tecnicos_del_local`, `proximas_visitas_local`; prueba pgTAP 072), **aplicada en
producción** el 19/12 con el conector de Supabase y probada como supervisor. Sin cambios en la app de técnicos.
**Ojo en producción:** los 3 supervisores regionales tienen los 66 locales, así que cada local muestra a los 3 como
referentes: achicar los locales de cada uno a su grupo (Personal › ficha › Locales). Todavía **no hay usuarios con rol
Encargado de local**: crearlos con Invitar › Con contraseña (rol Encargado de local y su local).
**Agenda como almanaque (19/12, ADR 127):** `/admin/agenda` con vistas Mes, Semana (por día o Por técnico) y Día, estado y marcas Vencida/Atrasada en cada OT, buscador y filtros (local, técnico, tipo de equipo, equipo, estado, prioridad, tipo, especialidad), Atrasadas de antes, Sin fecha programada y **Cambiar día** en el celular. Ya no quedan OT invisibles (OT-000003). Trae solo las OT de esas fechas (`ordenesAgenda`). Sin migraciones; no cambia la app de técnicos (sin EAS).
**OT asignada con alarma (19/12, ADR 130):** migración `20261219001100_avisos_ot_insistentes.sql` (insiste cada 2 min, avisa a quien asigna a los 5 min, no se puede apagar). **Aplicada en producción** el 19/12 (con el conector de Supabase; la revisión `gior-push` corre bien) y **actualización EAS publicada** desde `main` (3e236e8): el canal de alarma y los carteles ya llegan a la app. **APK 1.1.0 nueva** (build `8718b682-cc22-4828-840f-2caec3ad6777`, desde 1a372f4, venció; la del 31/12 (`b7cde36d`) vence el 14/01/2027; `/app` ya apunta a ella): trae el permiso de No molestar. **Falta:** (1) que el dueño la suba como versión de GitHub (`app-1.1.0`, `gior-tecnicos.apk`); (2) que los técnicos instalen la app y den el permiso de avisos: el 19/12 solo 1 de 25 técnicos tenía el celular registrado; (3) probarlo en un celular real.
**Ingreso con usuario o mail (19/12):** el pedido del dueño: entrar con usuario y contraseña o con mail y contraseña, "pero seguro usen más el nombre de usuario". Ya funcionaban las dos (ADR 093 y 102); se cambió el campo a **Usuario o mail**, el teclado y los mensajes. Panel publicado y actualización EAS de la app publicada el 19/12.
**Portal de encargados (19/12, ADR 125):** avisos y Mi legajo dentro del portal, **Técnico y día** en el pedido,
**Terminados** con buscador, **Avisos en este celular** (Web Push) y **Buscar actualizaciones**. Migración
`20261219000800_portal_encargados.sql` aplicada en producción (con el conector de Supabase, aprobado por el dueño);
Edge Function `avisos-web` versión 1 publicada (verify_jwt = false); en Vault `avisos_web_url`, `avisos_web_clave`
(generada en la base) y las claves VAPID (generadas por la función con `{"preparar": true}`; nadie las vio).
Falta probarlo en un celular real con un encargado: Avisos › **Activar avisos**.
**Estado:** todo está unido a `main` y publicado. Base de producción con todas las migraciones hasta
`20261221000500_presencia_por_celular.sql` (ADR 148; aplicada el 21/12). El dueño autorizó aplicar todo en producción sin preguntar. Panel en Vercel con el último `main` (READY). Edge Function
`invitar` versión 4 (mail, WhatsApp o con contraseña, "Poner contraseña", cambiar mail y eliminar; ADR 112 y 139).
**App (19/12):** actualización EAS publicada el 19/12 (00:49) desde `main`, con el checklist Bien / Mal / No aplica y
especialidad y urgencia en **Trabajos a programar**. El conector de Expo de la sesión de Claude corre el workflow
"Actualizar app de técnicos (preview)" (`mcp__Expo__workflow_run`, `actualizar-preview.yml`, rama `main`): no hace falta llave.
**Repositorio público (19/12):** el dueño lo pasó a público para que GitHub Actions no cobre (el CI se había frenado por
falta de pago al pasar los 2000 minutos gratis de un repo privado). Revisado antes: sin claves en el código ni en el
historial; las llaves viven en los secretos de GitHub. Ojo: los issues `error-automatico` también son públicos.
**Pruebas rápidas (19/12, ADR 124):** mientras se trabaja, `pnpm --filter @gior/web e2e:cambios`; antes de unir a
`main`, subir la rama y esperar el CI de GitHub en verde (corre solo lo que toca lo cambiado; cada noche,
todo). Ver doc 09 §2.1.
**Errores automáticos (19/12):** los 2 abiertos (constructor de formularios, 18/12) eran del panel viejo (`cadff9a`) sin los tipos de pregunta de ADR 114; se arreglaron solos con el despliegue siguiente y quedaron **Resuelto**. En esta sesión `errores_a_github.py` no anduvo (falta la credencial de api.supabase.com en el entorno); se leyó con el conector de Supabase.
**Etiquetas compactas (19/12, ADR 126):** listas múltiples con más de 5 elegidas muestran 4 y "+N más".
**Compartir enlaces (19/12, ADR 123):** Configuración › Compartir enlaces. La APK se baja de `/app`; falta que el
dueño suba la APK como versión de GitHub (pasos en §2.2, punto 7): el enlace de Expo de la APK del 31/12 (`b7cde36d`) vence el 14/01/2027.
**App de técnicos – Inicio nuevo (19/12, ADR 121):** inicio con botones por función y burbuja roja de pendientes,
Mis OT agrupada, pantallas Mis turnos y Mis locales. Migración `20261219000700_inicio_app_tecnicos.sql`
(`resumen_app`, `mis_turnos`, `mis_locales`; prueba pgTAP 070), **aplicada en producción** el 19/12 con el conector de
Supabase y probada con un técnico real. Actualización EAS publicada desde `main` (30026ae). Auditoría en
`docs/revisiones/2026-12-19-auditoria-diseno-app-tecnicos.md`. Para ver la app con datos de prueba sin celular:
`npx expo export --platform web` con `EXPO_PUBLIC_SUPABASE_URL` falso y Playwright respondiendo las llamadas a Supabase.
**Seleccionar todos (19/12, ADR 122):** en toda lista desplegable de varias opciones del panel.
**zod 4 (19/12, ADR 120):** `zod` ^4.6.7 en shared y panel; sin vulnerabilidades altas en `pnpm audit --prod`. Sin migraciones. La app lo recibe en la próxima actualización EAS (no hace falta APK).
**Reglas RLS optimizadas (19/12, ADR 119):** las 23 reglas que usaban `auth.uid()` suelto ahora usan `(select auth.uid())`. Migración `20261219000600_rls_auth_uid_una_vez.sql` (aplicada en producción con el conector de Supabase); prueba pgTAP 069.
**Varios tickets en una OT (19/12, ADR 118):** `public.sumar_tickets_a_ot`; Crear OT del ticket con "Sumar otros tickets del local" y "¿En qué OT?"; en la OT, "Tickets de esta OT" y "Sumar tickets". Migración `20261219000500_tickets_en_una_ot.sql` (aplicada en producción).
**Tablero por local e indicadores de técnicos (19/12, ADR 117):** submenús Tablero › General / Tablero por local y Técnicos › Lista / Indicadores de técnicos; tablero de cada local y de cada técnico (hoy y período). Solo panel.
**Recorridas (18/12, ADR 114):** preguntas nuevas **Tareas a programar** y **Equipos del local**; al enviar, un
ticket por tarea y por equipo (que queda Fuera de servicio y vuelve a Operativo al validar la OT de su ticket).
**Nueva recorrida** para el Supervisor regional (permiso `recorridas.iniciar`). Migraciones
`20261219000100_catalogo_permisos.sql` y `20261219000200_recorridas.sql`. En producción se cargaron y publicaron los
formularios **Mantenimiento preventivo de equipo** (uso Equipo, sin sección de seguridad) y **Recorrida general del
local** (uso Local, sin encargado ni firma). Hacen recorridas los Supervisores regionales (Lucas Peroncello, Julián Pandolfo, Matías Casco, desde el 18/12) y los Coordinadores (antes, los tres eran Coordinador: al rol Coordinador se le sumó
`recorridas.iniciar`, `ordenes.ejecutar` y `equipos.crear` el 18/12) y los Administradores. Quien empezó una
recorrida sin enviar la puede eliminar (queda Cancelada, ADR 115).
Tipos de equipo: 98 en la lista (80 sumados el 18/12, sin crear equipos).
**Logos de marcas (18/12, ADR 113):** Locales › Marcas. Cargados en producción Kentucky, Sbarro, Chicken Chill
(el ícono) y Capochetta, bajados de sus sitios oficiales, con la Edge Function temporal `cargar-logos-marcas`
(ya desactivada: responde 410; se puede borrar desde el panel de Supabase). Dandy (y Dandy Deli,
Dandy Grill, Dandy / Sunny), Puny, Sunny y Guerrin se cargaron el 18/12 con las imágenes que mandó la dueña. El entorno de Claude en la nube ahora tiene **acceso completo a internet** (lo aprobó la
dueña de la cuenta el 18/12). App de técnicos: APK 1.1.0 + actualización EAS del 19/12 (§2.2). Las ramas de trabajo de Claude son `claude/...` y se unen a `main`. Sin issues `error-automatico` abiertos
(revisado el 19/12). **Desde Claude en la nube `errores_a_github.py` no llega a `api.supabase.com` (el proxy lo
bloquea):** en ese caso se leen los errores con el conector de Supabase (`execute_sql` sobre `public.errores_grupos`,
estado `nuevo`) y los issues con `gh api`.

**Panel lento al tocar (16/12, ADR 100):** el dueño dijo que los botones de Inicio "no activan o muy lento".
Arreglo: barra de carga arriba apenas se toca (`componentes/IndicadorNavegacion.tsx`), `getClaims` en vez de
`getUser` (proxy y sesión) y consultas del encabezado en paralelo (la campanita solo cuenta). **No usar
`loading.tsx`:** hace que las pantallas sin permiso respondan 200 en vez de 404. Si vuelve a quejarse de lentitud,
medir con un usuario de prueba en producción.
**Locales casi no abría (16/12, ADR 101):** la precarga de `next/link` pedía al servidor todas las pantallas
enlazadas (Inicio ~40; Locales 2 por fila, 130+). Ahora los enlaces usan `@/componentes/Enlace` (sin precarga). No
volver a importar `next/link` directo en el panel.

**Arreglos del informe (16/12, ADR 103):** el dueño pidió "Repara todo lo del informe". Parte 1, las fallas, hecha y
publicada (detalle en el ADR). Migración `20261216000100_solicitud_aprueba_otro.sql` en producción. Errores de
`permission denied for table empresas` y React #441 marcados resueltos (eran de 70adeed, arreglados en 695bb71).
**Falta:** unir Sitios y Depósitos; borrar de verdad lo que no tiene uso (planes sin OT, equipos y artículos sin
movimientos, formularios en borrador, quitar archivos: hoy los archivos no se borran, ADR 038); y toda la lista de
cosas incómodas y faltantes del informe, pantalla por pantalla. La IA de tickets sigue esperando `ANTHROPIC_API_KEY`
en Vercel (la carga el dueño).
**Parte 2 (16/12, ADR 104):** primer lote de cosas incómodas hecho (textos de estado de tickets y OT, botones
Crear…, turnos con nombre de ficha y "Sin turno", baja de herramienta con casilla, despacho manual, teléfono por
WhatsApp, reportes y tablero). Lote 2: barra más corta, asignar arriba en OT sin técnico, ejemplos más claros,
Cambiar contraseña en Mi legajo, seguimiento con "Hoy 17:59", entregas con categoría del artículo. Sin migraciones.
**Parte 3 (16/12, ADR 105):** solo técnicos (rol con `ordenes.ejecutar` y sin `roles.administrar`) en Técnicos,
Asignar, Turnos, Despacho y GPS; feriados nacionales en turnos y agenda (`packages/shared/src/feriados.ts`, sin días
puente); **Eliminar para siempre** lo que nunca se usó (planes, equipos, artículos, documentos, formularios en
borrador) y **Quitar** archivos en tickets, OT y solicitudes abiertos. Migraciones `20261216000200_tecnico_sin_admin.sql`
y `20261216000300_eliminar_sin_uso.sql` en producción. Borrar de verdad solo lo de prueba o sin uso: la base lo
impide si algo lo nombra.
**Parte 4 (16/12, ADR 106):** **Marcar en el mapa** en locales y sitios (`componentes/ElegirEnMapa.tsx`); **Importar**
herramientas y personal (el personal queda como invitaciones sin mandar: no se manda nada al importar); **Roles y
permisos** con ficha por rol y casillas por módulo (`/admin/roles/<id>`). Sin migraciones.
**Parte 5 (16/12, ADR 107):** Sitios y Depósitos en una sola lista: todo sitio de tipo Depósito o Pañol tiene su
depósito de stock (disparador `deposito_del_sitio`, migración `20261216000400_sitio_con_deposito.sql`); Depósitos
muestra dónde queda y cuántos artículos tiene con stock.
**Parte 6 (16/12, ADR 108):** crear la OT desde el ticket con técnico y fecha en el mismo paso; la asignación se
guarda sola al elegir; **Técnico** en planes preventivos (las OT del plan salen asignadas: `planes_mantenimiento.tecnico_id`,
migración `20261216000500_plan_con_tecnico.sql`); **Unidad** de los artículos en lista (`UNIDADES_ARTICULO` en
`@gior/shared`); historial más claro (códigos OT/TK/SOL/ENT, "antes → después", sin nombres internos, filtro
Sistema y Personas que ya no están, buscador en los filtros, **Ver los anteriores**). El depósito móvil ya tenía
**Técnico a cargo**.
**Sigue pendiente del informe (necesita a Matías):** enlace de invitación con la dirección de la app (necesita
dominio propio) y la clave de la IA (`ANTHROPIC_API_KEY` en Vercel) para la sugerencia de tickets.

**Prueba del panel como usuario (15/12):** se recorrieron todas las pantallas en computadora y celular. Informe con fallas, cosas incómodas y lo que falta terminar, con mejora propuesta para cada una: "Informe de prueba del panel – Mantenimiento Gior" (https://claude.ai/artifact/WSeAobswdBumyg4xdvAMxV). No se cambió código. Lo creado quedó marcado "PRUEBA" e inactivo, cancelado o de baja (TK-000001, OT-000002, SOL-000001, EQ-000001, PRUEBA-01, PRUEBA-H1 y otros, lista en el informe).

**Trabajando (15/12):** la lista "Dale hace todo" de §9, una parte por vez y publicando cada una. Hechas la 1
(llegué / me fui, ADR 094), la 2 (ubicación en vivo, ADR 095), la 3 (solicitudes v2, ADR 096), la 4 (herramientas
desde una solicitud, ADR 097), la 5 (fotos de formularios en Storage, ADR 098) y la 6 (agente de IA para tickets, ADR 099;
falta que el dueño cargue `ANTHROPIC_API_KEY` en Vercel). La revisión como admin (15/12) dio: todas las pantallas del panel sin errores; en producción se probaron tickets, IA y solicitudes con los datos de prueba sin guardar nada. La falla de seguridad que salió (el mail de una persona se veía adivinando su usuario) quedó arreglada el mismo día: ADR 102, migración `20261215000700_ingreso_con_usuario.sql`, panel y app actualizados. Mejoras anotadas, sin hacer: las áreas Pañol y Compras no tienen integrantes (avisan a quien tenga el permiso); no hay sitios de retiro cargados; un pedido de herramienta o escrito a mano va siempre a compras si la empresa controla stock (hoy no lo controla).

**Lo último (14 y 15/12):** planilla mensual de turnos con fichas de color (ADR 092); legajo de cada persona con
invitación por mail o WhatsApp e ingreso con nombre de usuario (ADR 093). **El legajo lleva solo lo que pidió el
dueño** (foto, nombre, apellido, teléfono, mail, sector, especialidad, vehículo a cargo, talles, usuario y
contraseña): DNI, Cuil, nacimiento, domicilio, emergencias, ingreso y registro se sacaron por ser demasiado
personales. No agregar datos personales que no pida.

**Invitaciones por WhatsApp (16/12):** el dueño va a invitar casi siempre por WhatsApp: **Por WhatsApp** viene
elegido de entrada en Invitar y deja el enlace para mandar o copiar. **Conectar el mail de la empresa no es un pedido
de este proyecto** (lo dijo acá por error, era de otra conversación): no retomarlo.

**Historia anterior (al 2026-12-06):**

**Lo último que se hizo (ADR 054 a 056):**
- App de técnicos en `apps/mobile` (Expo SDK 58): ingreso con ojo en la contraseña, elegir empresa, términos con
  aceptación registrada (tabla `terminos_aceptaciones`), Mis OTs, detalle con Iniciar / Pausar / Seguir / Finalizar
  y formularios completos (fotos, archivos, firma, GPS, QR). Ficha: `docs/manual/tecnicos/app.md`.
- La base rechaza adjuntos de formularios que no sean archivos de esa OT.
- GPS: no se guarda la posición si el técnico se movió menos de 50 m (configurable); una cada 30 min si está quieto.

**La app todavía NO está probada en un celular real ni con un usuario técnico real.** Para probarla: crear
`apps/mobile/.env` desde `.env.example` (URL y clave pública de Supabase) y `npx expo start` con Expo Go.

**Próximo paso sugerido (app, en este orden):**
1. ~~Ubicación obligatoria para iniciar OT y envío de posición en horario laboral~~ (ADR 060; en segundo plano
   queda para el APK).
2. ~~Avisos push (Expo Notifications) y la tabla `dispositivos_push`~~ (ADR 061; llegan solo en el APK).
3. ~~Trabajo sin señal (cola de envíos)~~ (ADR 062). Falta: check-in/check-out en el local y seguimiento en segundo plano.
4. ~~Auditorías de herramientas en la app (foto solo con cámara)~~ (ADR 063).
5. APK interno con EAS. **Proyecto de Expo creado (2026-12-07):** `@maty2186/gior-tecnicos`, id `8e514392-dd1d-49fd-ab74-6a15bfd90c51` (en `app.json`, con la URL de EAS Update). Antes: **Listo en el repo:** `apps/mobile/eas.json` (perfil `preview` = APK de distribución interna,
   con la URL y la clave pública de Supabase). **Falta, del dueño, una sola vez en https://expo.dev (entra con GitHub,
   usuario `maty2186`):** crear el proyecto `gior-tecnicos` y en *Project settings → GitHub* conectar el repositorio
   con carpeta base `apps/mobile`. Después Claude, con el conector de Expo, pone el `projectId` en `app.json`
   (`extra.eas.projectId`) y dispara el build `preview` (Android). **Avisos push listos (2026-12-07):** Firebase `gior-tecnicos` con la app Android `ar.gior.tecnicos`; `GOOGLE_SERVICES_JSON` (archivo, secreto) en EAS y clave FCM V1 de `firebase-adminsdk-fbsvc@gior-tecnicos` cargada en las credenciales de EAS, todo por API con llaves guardadas en el entorno (Expo: `api.expo.dev`; Google: token de 1 hora del OAuth Playground para `firebase.googleapis.com` e `iam.googleapis.com`). Antes: para avisos push el dueño subía en expo.dev el `google-services.json` como variable de tipo archivo `GOOGLE_SERVICES_JSON` (la toma `apps/mobile/app.config.ts`) y la clave FCM v1
   de Firebase en las credenciales de EAS (ADR 061). Nunca se piden claves por el chat.

**Actualizaciones y errores (ADR 064, regla 14 del CLAUDE.md):** todo sistema y APK se actualiza solo, tiene
**Buscar actualizaciones** y reporta sus errores. Al empezar cada sesión: `python3 scripts/produccion/errores_a_github.py`
(crea issues `error-automatico` en GitHub con los errores nuevos) y arreglar los abiertos. Para la app, las
actualizaciones llegan con `eas update --channel preview` (o `production`) una vez creado el proyecto de Expo.

**Cómo se trabaja con el dueño:** no hacer preguntas ni mostrar diálogos; avanzar solo con lo que
convenga; responder corto, en lista y en castellano rioplatense; "Dale", "Ok", "Seguí" = seguir. Nada de textos de ayuda que no ayudan (lo que ya está en los términos o es obvio no se repite en pantalla): molestan la lectura. Si algo no se puede hacer desde la sesión en la nube, no limitarlo: decirle cómo conectar la herramienta para que lo haga Claude (ej.: Claude in Chrome para páginas con su cuenta de Google o expo.dev), con el texto listo para pegar. Nunca pedir
contraseñas ni que pegue claves en el chat (las credenciales se guardan en el entorno). Al terminar cada parte:
pruebas → migración a producción → bitácora (§10 y §11) → unir a `main` → revisar que Vercel quede READY. Siempre, en todas las APK y
sistemas: actualizaciones automáticas, botón **Buscar actualizaciones** y reporte de errores a GitHub (ADR 064).

**Información del grupo (Drive "INFO - CONSULTORA GIOR", compartido por el dueño el 2026-12-14):**
https://drive.google.com/drive/folders/1GdCBWYZxcmDoFF5zlSNzW0cZJYzFpP5J (solo lectura, se lee con el conector de
Google Drive). Tiene: listado de direcciones y horarios de locales propios y de franquicias, organigramas
(Administración, Centro, Sbarro, Dandy, CC, Kentucky; el área de mantenimiento depende de Arquitectura, Obras y
Mantenimiento), políticas internas, procedimiento de pedidos de planta y bebidas, planilla de viáticos e instructivo
de agenda de celulares. De ahí salieron los horarios de los locales propios y 6 locales que no estaban en la planilla
de razones sociales (Kentucky Parque Patricios, Flores, San Justo y Morón, Chicken Chill Caseros y la base de
Mantenimiento en Billinghurst 521). Las franquicias (30) no se cargaron: no las mantiene el equipo propio.

**Comprobaciones rápidas:** `pnpm typecheck`, `pnpm test`, `pnpm test:db` (~750 pruebas), en `apps/web` el build
demo + `npx playwright test` (~1070 pruebas, ~17 min), en `apps/mobile` `npx expo export --platform android`.

**Ubicaciones de locales validadas (16/12):** a pedido del dueño se compararon con "LISTADO DE DIRECCIONES LOCALES PROPIOS" (Drive). Los 59 locales de la lista quedaron **validados** (a menos de 40 m de su dirección; se validaron desde el escritorio con la lista, no en el local, a nombre del dueño). Se pasaron 13 direcciones a las de la lista (Capochetta 1268 con su punto, Medrano, Galerías Pacífico, Paraguay, Obelisco, Abasto, San Cristóbal, Sbarro Corrientes, Vergara, San Pedrito, Sbarro Abasto, 202, Talcahuano). Quedan provisorios los que no están en la lista: Kentucky Beiro, Sbarro Colegiales, Distribuidora Lope de Vega, las 2 fábricas de Yerbal y el galpón Bruselas. En la lista, "Sbarro DARK Serrano" tiene la dirección de K. San Isidro (error de la lista). Pendiente sin respuesta: cargar las 147 tareas abiertas de la planilla de pendientes como OT.

**Organigrama (16/12):** el dueño mandó el organigrama de mantenimiento. Se armó la planilla para Importar › Personal (30 personas, sin teléfonos ni mails). **Cargadas en producción el 17/12** por Claude a pedido del dueño, directo en la base con su usuario (mismo circuito que la invitación por WhatsApp: `invitar_usuario`, cuenta con `<usuario>@sin-mail.invalid`, `guardar_perfil_tecnico`). Quedan "No entró"; el acceso se manda con **Enlace por WhatsApp**. Técnicos con los locales de su grupo y especialidades (Refrigeración, Electricidad, Pintura y Carpintería). Roles: Loubiere (jefe técnico) y Reggi (coordinador) Administrador, igual que el dueño ("deben tener acceso y ver todo"); Pandolfo, Peroncello y Casco (supervisores técnicos) Coordinador; el resto Técnico. Matías Russo es el gerente de mantenimiento (ya es usuario). Núñez y Bullentini no se cargan. "Chicken Pacifico" del organigrama = Chicken Chill Santa Fe. Casco y Peroncello (Coordinador) no tienen locales de técnico: ese rol no ejecuta OT. Sin grupo: Obelisco, Premier, Flores, Parque Patricios, San Justo, Morón, Capochetta, Guerrin y Puny.

**Roles corregidos (18/12):** el dueño aclaró el organigrama: Russo gerente (Administrador); Loubiere jefe y Reggi coordinador pasan a **Coordinador**; Pandolfo, Peroncello y Casco, encargados de grupo, pasan a **Supervisor regional** con los 66 locales asignados (se pueden achicar desde Usuarios). Al Coordinador se le sumaron los permisos de Pañol y Compras (artículos, herramientas, stock, solicitudes del área): cubren esas funciones. Encargado de local = clientes internos. Administrativo, Pañol y Compras sin gente por ahora. Directo en la base; sin cambios de código. Ese día se dio de baja **PRUEBA Admin** (membresía inactiva; los otros usuarios de prueba ya lo estaban): para probar se usa el usuario de Matías Russo. **Jerarquía (18/12, ADR 116):** el dueño pidió que los coordinadores gestionen usuarios de roles menores: el Coordinador de Gior suma `usuarios.invitar`, `usuarios.editar`, `usuarios.desactivar`, `tickets.crear`, `tickets.firmar_conformidad` y `solicitudes.crear` (dato); da Supervisor regional, Técnico, Encargado de local, Pañol y Compras, no Coordinador ni Administrador.

**Inventario desde planillas (24/12):** el dueño mandó las planillas de aires y frío, herramientas por técnico, depósito y stock. Cargado en producción por Claude, directo en la base con el usuario del dueño: **600 equipos** en 49 locales (tipo, especialidad Aire acondicionado o Refrigeración, numerados dentro del local; nota "faltan marca, modelo y número de serie"); **136 herramientas** HE-0001 a HE-0136 (82 en Depósito Bruselas, 12 en Base Billinghurst, 42 asignadas a Reyes, Alarcón y Trejo sin firma, con movimiento "Carga inicial desde la planilla"); **40 artículos** STK-… con stock inicial en Base Billinghurst. El depósito "DEPÓSITO" (Bruselas 566) pasó a llamarse **Depósito Bruselas**. No se cargó, por decisión del dueño: préstamos (habrá auditoría), preventivo, proveedor del equipo, taller/cortadoras y mobiliario. Pendiente: los locales "Dandy Desiderio", "Sbarro Serrano", "Kentucky Morón Vergara" y "Dandy Perica" de la planilla no coinciden con ningún local (46 equipos). Las herramientas de Emanuel Rodríguez y Lucas Pacheco (52) no se cargan, por decisión del dueño: no figuran en la lista de personal y no se sabe dónde están.

**Personal nuevo (24/12):** con la lista de personal actualizada se dieron de alta, por el mismo circuito del 17/12 (`invitar_usuario`, cuenta `<usuario>@sin-mail.invalid`, "No entró", acceso por **Enlace por WhatsApp**): Alan Silva (`asilva`), Ángel Cejas (`acejas`) y Pablo Sánchez (`psanchez`), rol Técnico, sin locales ni especialidades todavía. Los de Centro y Arquitectura no se cargan, por decisión del dueño. Se corrigió el apellido Argañaraz (estaba "Algaranaz").

**Tipos de equipo (17/12, ADR 111):** el tipo del equipo es una lista desplegable de la tabla `tipos_equipo` (Configuración › Trabajo › Tipos de equipo). Los equipos y formularios siguen guardando el nombre; la base exige que esté en la lista y renombrar lo cambia en todos lados. Producción arrancó con los 18 tipos de siempre.

