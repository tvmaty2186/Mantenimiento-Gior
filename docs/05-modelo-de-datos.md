# 05 – Modelo de datos

Base de datos PostgreSQL. Convenciones:

- Nombres de tablas y columnas en español, minúsculas, `snake_case`, tablas en plural.
- Clave primaria `id uuid` en todas las tablas.
- Toda tabla de negocio tiene `empresa_id` (aislamiento) y columnas `creado_en`, `creado_por`, `actualizado_en`, `actualizado_por`.
- Bajas lógicas con `activo boolean` / `eliminado_en` (no se borran datos con historial).
- Fechas y horas en `timestamptz` (UTC en base, mostradas en hora de Argentina).
- Tablas marcadas **(inmutable)** solo admiten INSERT.

## 1. Diagrama general (simplificado)

```
empresas ─┬─< locales ─┬─< equipos ─┬─< ordenes_trabajo >── tickets
          │            │            └─< documentos
          │            └─< visitas
          ├─< membresias >── usuarios
          ├─< roles ─< rol_permisos >── permisos (catálogo)
          ├─< areas_gestion
          ├─< formularios ─< formulario_versiones ─< respuestas_formulario
          ├─< planes_mantenimiento ─> ordenes_trabajo (generadas)
          ├─< areas_organizacion ─< area_integrantes
          ├─< tipos_solicitud ─< solicitudes ─< solicitud_items
          ├─< articulos ─< stock_movimientos >── depositos
          ├─< herramientas ─< asignaciones_herramienta
          └─< entregas ─< entrega_items
```

## 2. Estructura

| Tabla | Campos principales |
|-------|--------------------|
| `empresas` | nombre, cuit, contacto, logo_url, configuracion (jsonb: radio por defecto, horario laboral, retención), activo |
| `locales` | empresa_id, nombre, codigo, direccion, telefono, horario, **lat, lng, radio_m**, ubicacion_origen (`panel`/`tecnico`), ubicacion_estado (`sin_ubicacion`/`provisoria`/`validada`), ubicacion_precision_m, ubicacion_cargada_por, ubicacion_cargada_en, ubicacion_validada_por, ubicacion_validada_en, activo. **Los campos `ubicacion_*` los calcula el servidor** (trigger `gestionar_ubicacion_local`, ADR 012). |
| `areas_gestion` | empresa_id, nombre, color, icono, activo |
| `tipos_equipo` | empresa_id, nombre (único sin mayúsculas), activo. Lista de `equipos.tipo` y `formularios.tipos_equipo` (ADR 111) |
| `equipos` | empresa_id, local_id, area_gestion_id, **codigo** (EQ-000001 por empresa si no se indica), nombre, tipo, marca, modelo, nro_serie, **codigo_qr** (al nacer, 32 caracteres aleatorios; se puede asignar una etiqueta ya impresa solo con `asignar_qr_equipo`, ADR 015; único), fecha_instalacion, garantia_hasta, ubicacion_interna, estado (`operativo`/`con_falla`/`fuera_de_servicio`/`de_baja`), notas, activo. Fotos: Fase 1 con Storage. Cambiar `local_id` = traslado (exige `equipos.trasladar`). |
| `equipo_etiquetas` | Historial inmutable de etiquetas QR de cada equipo: equipo_id, codigo_anterior, codigo_nuevo, creado_en, creado_por (ADR 015). |
| `equipo_traslados` (inmutable) | empresa_id, equipo_id, local_origen_id, local_destino_id, motivo, creado_por, creado_en. Lo escribe solo el trigger del equipo; función `trasladar_equipo(equipo, destino, motivo, version)`. |

## 3. Usuarios, roles y permisos

| Tabla | Campos principales |
|-------|--------------------|
| `usuarios` | id (= auth.users.id), nombre, apellido, telefono, foto, es_superadmin |
| `membresias` | usuario_id, empresa_id, rol_id, activo |
| `membresia_locales` | membresia_id, local_id (locales asignados para alcance "solo locales asignados") |
| `membresia_tecnicos` | empresa_id, membresia_id, tecnico_id (técnicos a cargo de un supervisor: con alcance "locales asignados" ve lo de esos técnicos – ADR 132) |
| `permisos` | codigo (ej. `ordenes.asignar`), modulo, descripcion, alcances_posibles — **catálogo definido en código** y sincronizado por migración |
| `roles` | empresa_id (null = plantilla global), nombre, descripcion, es_plantilla, activo |
| `rol_permisos` | rol_id, permiso_codigo, alcance (`empresa`/`locales_asignados`/`propio`) |
| `tecnico_perfiles` | usuario_id, empresa_id, areas_gestion (especialidades), zona, deposito_movil_id |
| `terminos_versiones` | version, texto, vigente_desde |
| `terminos_aceptaciones` (inmutable) | usuario_id, version, aceptado_en, dispositivo |
| `dispositivos` | usuario_id, plataforma, modelo, token_push, version_app, ultimo_contacto, permiso_ubicacion |

## 4. Formularios

| Tabla | Campos principales |
|-------|--------------------|
| `formularios` | empresa_id, nombre, descripcion, area_gestion_id, estado (`borrador`/`publicado`/`archivado`), **borrador jsonb** (lo único editable), version_publicada, cambios_sin_publicar, version (ADR 013) |
| `formulario_versiones` (inmutable una vez publicada) | formulario_id, numero, **definicion jsonb** (secciones, campos, condiciones), publicada_en, publicada_por |
| `campos_biblioteca` | empresa_id, nombre, definicion_campo jsonb (campos reutilizables) |
| `respuestas_formulario` | empresa_id, ot_id, **ot_formulario_id** (única), formulario_version_id, **valores jsonb**, estado (`borrador`/`enviada`), no_conforme bool, campos_no_conformes text[], enviada_en, enviada_por, version. Hoy solo en OT (ADR 019); tickets, solicitudes y tareas de local se agregan con su propia columna. Sello de ubicación: con la app |
| `adjuntos` | empresa_id, entidad, entidad_id, campo_id, tipo (`imagen`/`archivo`/`firma`), ruta_storage, mime, tamano, hash |

### Estructura de la definición de un formulario (jsonb, resumida)

Esquema completo y reglas en `packages/shared/src/formularios.ts`. Operadores de condición: `igual`, `distinto`,
`es_alguno_de`, `tiene_valor`, `fuera_de_rango`; acciones: `mostrar` (oculta si no se cumple) u `obligar`.
Una condición solo puede depender de una pregunta anterior.

```json
{
  "secciones": [
    {
      "id": "sec_1",
      "titulo": "Estado general",
      "campos": [
        { "id": "c1", "tipo": "si_no", "etiqueta": "¿El equipo funciona?", "obligatorio": true },
        { "id": "c2", "tipo": "imagen", "etiqueta": "Foto de la falla", "obligatorio": true,
          "config": { "max": 5, "origen": ["camara", "galeria"] },
          "condicion": { "campo": "c1", "operador": "igual", "valor": false, "accion": "mostrar" } },
        { "id": "c3", "tipo": "medicion", "etiqueta": "Temperatura interior",
          "config": { "unidad": "°C", "min_ok": 2, "max_ok": 5 } },
        { "id": "c4", "tipo": "archivo", "etiqueta": "Informe del fabricante",
          "config": { "extensiones": ["pdf", "xlsx", "docx"], "max_mb": 20, "max": 3 } }
      ]
    }
  ]
}
```

## 5. Trabajo: OTs, preventivos, tickets

| Tabla | Campos principales |
|-------|--------------------|
| `planes_mantenimiento` | empresa_id, titulo, descripcion, local_id, equipo_id, area_gestion_id, formulario_id, prioridad, **frecuencia** (diaria/semanal/mensual/trimestral/semestral/anual) × **cada**, fecha_inicio, hora, anticipacion_dias, tolerancia_dias, activo, generadas, proxima_fecha (calculada), version. Las OT llevan `plan_id` (única por plan y fecha). ADR 020. **desde_realizada** (ADR 075: una OT abierta a la vez, la próxima desde el día en que se finalizó). Pendiente: varios equipos por plan, técnico sugerido |
| `plan_equipos` | plan_id, equipo_id |
| `ordenes_trabajo` | empresa_id, numero, tipo (`preventiva`/`correctiva`), origen (`manual`/`plan`/`ticket`/`no_conformidad`), plan_id, ticket_id, local_id, area_gestion_id, prioridad, descripcion, estado, fecha_programada, vence_en (SLA), validada_por, **atencion** (`programada`/`inmediata`), asignacion_automatica (jsonb: por qué la eligió el sistema) |
| `config_despacho` | empresa_id (PK), modo (`manual`/`automatico`), tickets_a_ot, minutos_respuesta (ADR 029) |
| `ot_equipos` | ot_id, equipo_id |
| `ot_tecnicos` | ot_id, usuario_id, principal bool |
| `proveedores` | nombre (único por empresa), telefono, notas, para_supervisor (lo asigna el Supervisor regional), activo, version (ADR 164) |
| `proveedor_especialidades` | proveedor_id, area_gestion_id |
| `ot_proveedores` | ot_id, proveedor_id, nombre (copiado), motivo, quitado_en/por; uno solo sin quitar por OT. Se escribe con `asignar_proveedor_ot()` |
| `tecnico_especialidades` | empresa_id, usuario_id, area_gestion_id. Especialidades del técnico (las áreas son las especialidades). Solo con `guardar_perfil_tecnico` (ADR 016). |
| `tecnico_locales` | empresa_id, usuario_id, local_id. Locales donde trabaja (no da permisos). |
| `turnos` | empresa_id, usuario_id, **tipo** (`trabajo`/`guardia_activa`/`guardia_pasiva`/`vacaciones`/`licencia`/`franco`), inicio, fin, area_gestion_id, nota, version. Sin superposición por persona (salvo guardia pasiva sobre franco). |
| `ot_formularios` | ot_id, formulario_version_id (la respuesta apunta a este vínculo, ADR 019) |
| `ot_historial` (inmutable) | ot_id, estado_anterior, estado_nuevo, motivo, usuario_id, y desde la app lat, lng, precision_m, distancia_local_m (ADR 060), hora_dispositivo y sin_conexion (ADR 062) |
| `ot_comentarios` | ot_id, usuario_id, texto, interno bool |
| `conformidades` (inmutable) | empresa_id, ot_id, local_id, firmante_usuario_id (null si firmó en el celular del técnico), nombre_firmante, cargo, conforme, calificacion 1–5, comentario (obligatorio si no está conforme), **firma** (trazos JSON en un lienzo de 600 × 200, sin Storage) o firma_escrita, estado_ot, registrado_por, **hora_servidor**, **hash_contenido** SHA-256 (ADR 023). Pendiente: sello_ubicacion_id. |
| `tickets` | empresa_id, numero, local_id, equipo_id, **area_gestion_id (especialidad que pide el local)**, titulo, descripcion, urgencia, estado, ot_id, unido_a_id, motivo, resuelto_en, creado_por (ADR 017). La OT guarda `ticket_id`. Desde una recorrida (ADR 114): `respuesta_id` y `origen_item` (únicos juntos) dicen de qué respuesta e ítem salió. `tipo` (`local`/`tecnico`), `hace_falta` y `reportado_en_ot_id` (ADR 202) los pone solo la base. |
| `ticket_mensajes` | ticket_id, autor_id, autor_tipo (`usuario`/`agente_ia`/`sistema`), texto (inmutable). Más adelante: adjuntos, propuesta, aprobado_por. |

## 6. Geolocalización

| Tabla | Campos principales |
|-------|--------------------|
| `sellos_ubicacion` (inmutable) | empresa_id, usuario_id, dispositivo_id, accion (`check_in`/`check_out`/`inicio_ot`/`fin_ot`/`formulario`/`firma_entrega`/`conformidad`/`consulta`), lat, lng, precision_m, **local_id, distancia_m, dentro_radio**, ubicacion_simulada bool, sin_conexion bool, hora_dispositivo, **hora_servidor** |
| `visitas` | empresa_id, local_id, tecnico_id, ot_id, check_in_sello_id, check_out_sello_id, duracion_min, alerta bool |
| `consultas_ubicacion` | empresa_id, solicitada_por, tecnico_id, estado (`pendiente`/`respondida`/`sin_respuesta`), sello_ubicacion_id, ultima_conocida_sello_id, solicitada_en, respondida_en |

Distancia y `dentro_radio` se calculan en el servidor (trigger/función) comparando con `locales.lat/lng/radio_m`.

**Implementado (ADR 027):**

| Tabla | Campos principales |
|-------|--------------------|
| `sitios` | empresa_id, nombre, **tipos[]** (`oficina`/`taller`/`deposito`/`panol`/`otro`, uno o más), direccion, lat, lng, radio_m, activo, version |
| `config_seguimiento` | empresa_id (clave), activo, intervalo_seg (30 a 120, ADR 047), distancia_m, dias[] (1 = lunes), hora_desde, hora_hasta (hora de Argentina) |
| `dispositivos_push` | empresa_id, usuario_id, token (Expo), plataforma, activo, registrado_en. Solo con `registrar_dispositivo_push()` / `quitar_dispositivo_push()`; cada uno ve los suyos (ADR 061). `notificaciones` suma push_estado, push_solicitud y push_tokens. |
| `ubicaciones_tecnico` (inmutable) | empresa_id, usuario_id, lat, lng, precision_m, velocidad_mps, bateria, simulada, origen (`seguimiento`/`consulta`/`accion`), registrada_en, recibida_en, sin_conexion. Solo con `registrar_ubicacion()`. Se guardan 15 días: `privado.purgar_ubicaciones()` (pg_cron diario) borra las más viejas; no van a `auditoria` (ADR 047). |

## 7. Solicitudes, stock, herramientas, entregas

| Tabla | Campos principales |
|-------|--------------------|
| `areas_organizacion` | empresa_id, nombre (Pañol, Suministro, Compras…), tipo (`deposito`/`compras`/`otro`) |
| `area_integrantes` | area_id, usuario_id |
| `tipos_solicitud` | empresa_id, nombre, categoria (`repuesto`/`herramienta`/`epp`/`ropa`/`insumo`/`servicio`/`otro`), **referencias_requeridas** (local, equipo, ot, tecnico), requiere_aprobacion, formulario_id, activo |
| `reglas_derivacion` | empresa_id, tipo_solicitud_id, categoria_articulo, area_con_stock_id, area_sin_stock_id, orden |
| `solicitudes` | empresa_id, numero, tipo_id, solicitante_id, local_id, equipo_id, ot_id, tecnico_destino_id, urgencia, estado, area_actual_id, comentario |
| `solicitud_items` | solicitud_id, articulo_id (o null), descripcion_libre, observaciones (ADR 167), cantidad, cantidad_entregada, estado_item |
| `solicitud_historial` (inmutable) | solicitud_id, estado, area_id, usuario_id, comentario |
| `articulos` | empresa_id, codigo, nombre, categoria, unidad, marca, compatibilidad (equipos/modelos), stock_minimo, reposicion_dias (ADR 072), es_herramienta, es_epp, foto |
| `depositos` | empresa_id, nombre, tipo (`central`/`secundario`/`movil_tecnico`), responsable_area_id, tecnico_id |
| `stock_movimientos` (inmutable) | empresa_id, articulo_id, deposito_id, tipo (`ingreso`/`egreso`/`transferencia_salida`/`transferencia_entrada`/`ajuste`/`reserva`/`liberacion`/`consumo_ot`), cantidad, referencia (solicitud/entrega/OT), motivo |
| `stock_saldos` (vista, `security_invoker`) | empresa_id, articulo_id, deposito_id, cantidad (suma de movimientos). Reservado y disponible: pendiente (ADR 025). |
| `herramientas` | empresa_id, articulo_id, codigo_qr, nro_serie, estado (`disponible`/`asignada`/`prestada`/`en_reparacion`/`baja`/`extraviada`), **modalidad_permitida** (`asignacion`/`prestamo`/`ambas`), plazo_prestamo_por_defecto, deposito_id |
| `asignaciones_herramienta` | herramienta_id, tecnico_id, **modalidad** (`asignacion`/`prestamo`), entrega_id, devolucion_entrega_id, asignada_en, **devolucion_prevista_en** (préstamos), extensiones (historial), devuelta_en, recibida_por (pañolero), estado_devolucion (`ok`/`danada`/`incompleta`/`no_devuelta`), ot_id, local_id, motivo |
| `epp_entregados` | tecnico_id, articulo_id, talle, entrega_id, reponer_en |
| `entregas` (inmutable) | empresa_id, numero, tipo (`entrega`/`devolucion`), entrega_usuario_id, recibe_usuario_id, solicitud_id, destino (`local`/`equipo`/`ot`/`personal`), local_id, equipo_id, ot_id, firma_adjunto_id, sello_ubicacion_id, hora_servidor, **hash_contenido**, comprobante_pdf_ruta, corrige_entrega_id |
| `entrega_items` (inmutable) | entrega_id, articulo_id, herramienta_id, cantidad, talle |

**Implementado (ADR 027):** `entregas_programadas` (empresa_id, numero, tecnico_id, sitio_id, nota, estado
`pendiente`/`entregada`/`cancelada`, avisado_cerca_en, entregada_en, motivo_cancelacion), `entregas_programadas_items`
(articulo_id o descripción libre, observaciones (ADR 167), categoría, cantidad) y `entrega_recepciones` (inmutable: nombre de quien recibe, firma o
firma escrita, ítems, entregado_por, hora_servidor, hash_contenido). `depositos.sitio_id` ubica un depósito en un sitio.

**Pedidos (ADR 169):** `public.pedidos(empresa, cerrados)` junta `solicitudes` y las `entregas_programadas` sin solicitud para la pantalla única.
`tipos_solicitud.requiere_aprobacion` queda en `false`; el saldo de stock puede ser negativo.

**Implementado (ADR 036):** `herramientas` (código, nombre, marca, nro_serie, modalidad, plazo_dias, estado),
`asignaciones_herramienta` (tecnico_id, modalidad, motivo, entregada_en, devolucion_prevista_en, devuelta_en,
estado_devolucion, nota; una abierta por herramienta) y `herramienta_movimientos` (inmutable: entrega, devolución,
extensión, estado o traslado, con firma, lugar, hora del servidor y hash). ADR 037: `herramientas.deposito_id` = dónde
se guarda (pañol, depósito o taller); asignación o préstamo se elige al entregar. `epp_entregados` sigue pendiente: hoy la ropa y el EPP
recibidos salen de las entregas firmadas.

**Auditorías de herramientas (ADR 041):** `auditorias_herramienta` (inmutable: tipo inicial/control/mixta, mensaje,
origen, programa_id, vence_en ≥ creación + 24 h), `auditoria_respuestas` (una por técnico; tipo inicial/control según si ya tiene lista, ADR 048; pendiente/enviada/revisada,
enviada_en, lat, lng, precisión), `auditoria_items` (herramienta_id, declarada_id o es_nueva; estado, situación,
prestada_a + confirmación, foto_archivo_id, GPS, revisión + nota), `herramientas_declaradas` (lo que el técnico tiene
fuera del pañol, aceptado) y `auditoria_programas` (técnicos, por_mes, horario, plazo_horas, proxima_en).

**Regla:** registrar una entrega es una única transacción SQL que crea la entrega, sus ítems, los movimientos de stock,
las asignaciones de herramientas/EPP y actualiza la solicitud. Si algo falla, no se guarda nada.

## 8. Documentos, notificaciones, auditoría

| Tabla | Campos principales |
|-------|--------------------|
| `documentos` | empresa_id, local_id (null = de la empresa), equipo_id (fija el local), nombre, **categoria** (enum: habilitación, certificado, seguro, contrato, manual, garantía, plano, otro), numero, emitido_en, vence_en, aviso_dias, enlace (https), notas, activo, version. El estado (vigente / por vencer / vencido / no vence) se calcula al leer (ADR 022). |
| `empresas.logo_ruta`, `locales.imagen_ruta` | Logo de la empresa e imagen del local en el bucket público `marca` (`empresa/{id}/…`, `local/{id}/…`). Las cambia quien edita la empresa o el local; el archivo tiene que estar subido (ADR 040). |
| `config_sistema` (una fila) | nombre (2 a 40), logo_ruta (bucket público `marca`), version. Sin sesión se lee con `marca_sistema()`; la cambia solo el superadministrador con `guardar_marca` (ADR 039). |
| `archivos` (inmutable) | empresa_id, entidad (`documento`, `auditoria_item`, `ticket`, `orden`), entidad_id, ruta en Storage (`{empresa}/{entidad}/{id}/{uuid}.{ext}`, única), nombre, tipo_mime (tipo real), tamano (hasta 4 MB), sha256, subido_por, creado_en. Uno nuevo es una versión nueva; el más nuevo es el actual (ADR 038). En tickets y OTs, quien ve, sube (ADR 043). |
| `documento_versiones` (pendiente, con Storage) | documento_id, numero, ruta_storage, subido_por |
| `notificaciones` | empresa_id, usuario_id, tipo, titulo, cuerpo, enlace, entidad, entidad_id, leida_en (ADR 027; el envío push sale del evento `notificacion.creada`) |
| `preferencias_notificacion` | usuario_id, tipo, email bool, push bool |
| `preferencias_usuario` | usuario_id, empresa_id (null = general), **clave** (ej. `tabla:ordenes_trabajo`, `general`, `agenda`), **valor jsonb** (anchos, orden y visibilidad de columnas, filtros, orden, densidad, tema…), version_esquema, actualizado_en. Única por (usuario, empresa, clave). |
| `preferencias_avisos` | empresa_id, usuario_id, tipo (ej. `local.ot_nueva`), activo. Sin fila = valor por defecto del catálogo (ADR 030). |
| `invitaciones` | empresa_id, email, nombre, rol_id, locales uuid[], estado (`pendiente`/`aceptada`/`cancelada`), usuario_id, enviada_en (ADR 032). |
| `vistas_guardadas` | empresa_id, tabla, nombre, configuracion jsonb, propietario_id, compartida_con_rol_id, predeterminada bool |
| `preferencias_rol_predeterminadas` | rol_id, clave, valor jsonb (valores iniciales por rol) |
| `errores_grupos` (del sistema, sin `empresa_id`) | huella (md5, única), origen (`panel`/`app`/`servidor`), mensaje, cantidad, primera_vez, ultima_vez, ultima_version, estado (`nuevo`/`revisando`/`resuelto`/`ignorado`), issue_numero (GitHub), nota, version. Solo el superadministrador lo ve y cambia (ADR 064). |
| `errores_sistema` (inmutable, 90 días) | grupo_id, empresa_id (solo si quien reportó es miembro), usuario_id, origen, mensaje, pila, ruta, version_sis, dispositivo, ocurrido_en. Se carga con `reportar_error()` (con topes); se borra sola a los 90 días (pg_cron `gior-purgar-errores`). |
| `auditoria` (inmutable) | empresa_id, actor_id, actor_tipo (`usuario`/`sistema`/`agente_ia`), accion, tabla, registro_id, datos_antes, datos_despues, ip, dispositivo, creado_en |

## 9. Tablas de soporte del backend

`operaciones`, `eventos`, `cola_trabajos`, `trabajos_fallidos`, `contadores` y la columna `seq` de sincronización
se describen en [10 – Backend y manejo de datos](10-backend-y-datos.md). Toda entidad editable lleva además
`version int` (bloqueo optimista) y `origen_tipo` / `origen_id` (cadena de trazabilidad).

## 10. Numeración

OTs, tickets, solicitudes y entregas tienen un número correlativo legible **por empresa** (ej. `OT-000123`),
además del `uuid` interno.
