# Novedades del manual

Cada cambio del manual (y por lo tanto de la interfaz) se anota acá, del más nuevo al más viejo.
El equipo de videos lo usa para saber qué tutoriales rehacer.

| Fecha | Ficha | Qué cambió |
|---|---|---|
| 2026-12-06 | gestion/inicio.md, gestion/configuracion.md, gestion/tecnicos.md, gestion/asignar-tecnicos.md, gestion/turnos.md, gestion/nueva-ot.md, gestion/nuevo-ticket.md, gestion/documentos.md, gestion/solicitudes.md | Revisión de diseño: el título de Inicio queda a la izquierda como en el resto; Configuración muestra los grupos uno al lado del otro; las listas desplegables nunca se salen de la pantalla, dicen "Elegiste N" en las de varias, tienen una ✕ al lado para vaciar las opcionales, y avisan "Sugeridos: nadie cumple todo. Elegí de Otros.". En el celular la lista no abre el teclado sola. |
| 2026-12-06 | gestion/inicio.md, gestion/configuracion.md, gestion/tecnicos.md, gestion/herramientas.md | Inicio queda con 14 botones de uso diario y uno nuevo, **Configuración** (Empresa, Personas, Lugares y datos, Trabajo, Control). Reportes pasa a un botón dentro de Tablero, Turnos dentro de Técnicos y Auditorías dentro de Herramientas. El menú de arriba no cambia (ADR 059). |
| 2026-12-06 | gestion/turnos.md, gestion/entregas.md, gestion/stock.md, gestion/documentos.md, gestion/herramientas.md, gestion/solicitudes.md, gestion/usuarios.md | Nuevas fichas de Cargar turno, Nueva entrega y Registrar movimiento. Persona, Especialidad (con "+ Nueva especialidad"), Técnico, Dónde retira, Artículo, Depósito, Depósito de destino, Dónde se guarda, Nuevo lugar, Para quién, Local, Equipo (solo los del local, con "+ Nuevo equipo"), Rol y Locales a cargo pasan a listas desplegables con Buscar (ADR 058). |
| 2026-12-06 | gestion/locales.md, gestion/nueva-ot.md | Nuevo plan preventivo: Local, Equipo, Especialidad y Formulario pasan a listas desplegables con Buscar; "+ Nuevo local", "+ Nuevo equipo" ("Guardar y volver") y "+ Nueva especialidad". "Nuevo equipo" y "Nuevo local" muestran "Guardar y volver" cuando se abren desde otra planilla (ADR 058). |
| 2026-12-06 | gestion/nueva-ot.md, gestion/nuevo-ticket.md | Nuevas fichas. Local, Equipos, Área / Especialidad y Formularios pasan a listas desplegables con Buscar; los equipos son solo los del local; "+ Nuevo local", "+ Nuevo equipo" (con "Guardar y volver", sin perder lo cargado) y "+ Nueva especialidad" (ADR 058). |
| 2026-12-06 | gestion/asignar-tecnicos.md | Nueva ficha. "Técnicos" de la OT pasa a lista desplegable con Buscar, grupos Sugeridos y Otros, y el motivo en gris ("Sin especialidad Gas · No está de turno · 2 OT abiertas") (ADR 058). |
| 2026-12-06 | gestion/tecnicos.md | Nueva ficha. Especialidades y Locales donde trabaja pasan a listas desplegables con Buscar y etiquetas con ✕; "+ Nueva especialidad" abre una ventana y la deja elegida; botón "Especialidades" en la lista de Técnicos (ADR 058). |
| 2026-12-06 | gestion/inicio.md | Los nombres de los botones de Inicio ya no se cortan a mitad de palabra (antes "Especialidade / s"); los botones son un poco más anchos. |
| 2026-12-06 | gestion/inicio.md | Nueva ficha. Inicio ordena los botones de lo más general a lo más particular: Empresas, Marca, Mi empresa, Sitios, Locales, Equipos... hasta Tablero, Reportes e Historial. Los menús de arriba siguen el mismo orden dentro de cada grupo (ADR 057). |
| 2026-12-06 | gestion/seguimiento-configuracion.md | Nueva ficha. Campo nuevo "Mismo lugar: menos de (metros)" (viene en 50): si el técnico no se movió, no se guarda otra posición (sí una cada 30 minutos) (ADR 056). |
| 2026-12-06 | tecnicos/app.md | La app completa los formularios de la OT: Completar / Ver respuestas en la OT; fotos (Sacar foto, Elegir de la galería), Adjuntar archivo, Firmar y Usar esta firma, Tomar ubicación, Escanear QR, Elegir fecha y hora; Enviar formulario y Guardar borrador (ADR 055). |
| 2026-12-06 | tecnicos/app.md | Nueva: app Gior Técnicos (celular). Ingresar (con ojo en la contraseña), Elegí la empresa, Términos de uso con "Acepto", Mis OTs y detalle con Iniciar, Seguir con la OT, Pausar (con motivo) y Finalizar (ADR 054). |
| 2026-12-06 | gestion/comprobantes.md, gestion/herramientas.md | Historial de la herramienta: enlace "Comprobante en PDF" en cada entrega o devolución firmada; páginas "Entrega de herramienta" y "Devolución de herramienta" (ADR 053). |
| 2026-12-06 | gestion/comprobantes.md | Nuevos botones "Comprobante en PDF" (entrega recibida) y "Ticket en PDF" (ficha del ticket), con páginas para imprimir o guardar como PDF (ADR 053). |
| 2026-12-06 | gestion/formularios.md | La ficha del formulario suma la sección "Dónde se usa": planes preventivos y OTs sin terminar que lo tienen, con enlaces (ADR 051). |
| 2026-12-06 | gestion/planes-varios.md | Nueva: botón "Plan en varios locales" en Planes; elegís locales (o Todos los locales) y, si querés, un tipo de equipo; muestra cuántos planes se crean; "Crear planes" y aviso "Planes creados: N" (ADR 052). |
| 2026-12-06 | gestion/formularios.md | Nueva: "Para qué se usa" en el formulario (Cualquier tarea, Tipos de equipo, El local entero), columna en la lista y grupos "Sugeridos" y "Otros formularios" en Nueva OT y en el plan (ADR 051). |
| 2026-12-06 | gestion/reportes.md | Nueva: menú › Reportes, por local y por técnico en las fechas elegidas, con Exportar a Excel e Imprimir (PDF) (ADR 049). |
| 2026-12-06 | gestion/auditorias.md | Nueva auditoría ya no pide el tipo: aviso "El tipo es automático...". Inicial si el técnico no tiene lista, control si la tiene; "Mixta" si hay de los dos (ADR 048). |
| 2026-12-06 | – (Seguimiento › Configuración) | "Enviar posición cada (segundos)" acepta de 30 a 120. Ayuda nueva: "Entre 30 y 120 (2 minutos como máximo). Las posiciones se guardan 15 días." (ADR 047). |
| 2026-12-06 | gestion/auditorias.md | La auditoría suma la sección Diferencias (perdidas, dañadas, préstamos sin confirmar, observadas, agregadas y quién no envió) (ADR 046). |
| 2026-12-06 | gestion/informe-de-trabajo.md | Nueva: botón Informe en PDF en la ficha de la OT; el informe se imprime o se guarda como PDF (ADR 045). |
| 2026-12-06 | gestion/mi-empresa.md | Nueva: Configuración › Mi empresa, el administrador cambia o quita el logo de su empresa (ADR 044). |
| 2026-12-06 | gestion/fotos-y-archivos.md | Nueva: la ficha del ticket y la de la OT suman la sección Fotos y archivos (ver fotos en miniatura, Ver archivos, Subir foto o archivo; la foto se achica sola) (ADR 043). |
| 2026-12-06 | gestion/historial.md | Nueva: Historial de cambios (quién creó, cambió o borró cada dato, con lo de antes y lo de después) en Configuración › Historial (ADR 042). |
| 2026-12-06 | gestion/auditorias.md, tecnicos/auditorias.md, gestion/mis-avisos.md | Nuevas: Auditorías de herramientas (mandar, revisar con foto anterior y nueva, programadas) y cómo las responde el técnico (foto, cómo está, dónde está, préstamos por confirmar, envío con ubicación). Mis avisos suma 5 avisos de auditorías (ADR 041). |
| 2026-12-05 | gestion/empresas.md, gestion/locales.md | Logo de la empresa (ficha de la empresa, se ve en la barra) e Imagen del local (ficha del local). Nueva ficha de Locales (ADR 040). |
| 2026-12-05 | gestion/marca.md | Nueva: Marca del sistema (nombre y logo). El nombre y el logo se ven en el ingreso, la bienvenida, la barra y la pestaña (ADR 039). |
| 2026-12-05 | gestion/documentos.md | Nueva ficha. La ficha del documento suma la sección Archivos: subir PDF, foto, Word o Excel (hasta 4 MB), ver versiones y abrir (ADR 038). |
| 2026-12-05 | gestion/herramientas.md | El alta pide "Dónde se guarda" y ya no "Cómo se entrega" ni el plazo. Nuevo: Cambiar de lugar. La tabla muestra "Dónde está" (ADR 037). |
| 2026-12-05 | gestion/herramientas.md, gestion/mis-avisos.md | Nueva: Herramientas (alta, prestar o asignar con firma, extender, devolución, estados) y Qué tiene cada técnico. Mis avisos suma 4 avisos de herramientas (ADR 036). |
| 2026-12-05 | gestion/solicitudes.md, gestion/mis-avisos.md | Nueva: Solicitudes (pedir, aprobar, compras, preparar entrega). Mis avisos suma el grupo Solicitudes (ADR 035). |
| 2026-12-05 | gestion/empresas.md | Nueva: Empresas, alta con su primer administrador, editar, desactivar y trabajar en ella (ADR 034). |
| 2026-12-05 | gestion/usuarios.md, gestion/bienvenida.md | Nuevas: Usuarios (invitar, editar, reenviar mail) y elegir contraseña (ADR 032). |
| 2026-12-05 | gestion/mis-avisos.md | Nueva: Mis avisos (ADR 030). |
| 2026-12-05 | gestion/despacho.md | Nueva: Despacho de tareas, atención programada o inmediata (ADR 029). |
| 2026-12-05 | – | Se crea el manual y sus reglas (ADR 031, doc 13). |
