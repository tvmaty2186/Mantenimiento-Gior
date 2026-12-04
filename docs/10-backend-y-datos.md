# 10 – Arquitectura de backend y manejo de datos

Este documento define **cómo se guardan, se mueven, se sincronizan y se protegen los datos**.
Objetivos pedidos y cómo se cubren:

| Objetivo | Cómo se logra (sección) |
|----------|-------------------------|
| Eficiencia y velocidad | Índices, paginación por cursor, tablas de resumen, archivos livianos (§5, §6) |
| Sincronización confiable | Protocolo de sincronización por operaciones con cursor global (§3) |
| No perder datos sin conexión | Cola local persistente, idempotencia, "aceptar y marcar" en vez de rechazar (§3.4, §3.6) |
| No colapsar con muchos datos | Particionado por mes, archivado, resúmenes incrementales, límites (§6) |
| Muchos usuarios a la vez | Bloqueo optimista, transacciones cortas, bloqueos puntuales en stock, tiempo real (§4) |
| Trazabilidad | Eventos de dominio, auditoría con diferencias, cadena de origen, id de correlación (§7) |
| Circularidad (ciclo cerrado) | Todo proceso tiene inicio, cierre y verificación; un "vigía" detecta ciclos abiertos; los datos realimentan la planificación (§8) |

---

## 1. Principios

1. **La base de datos es la fuente de verdad.** Reglas críticas (permisos, estados, stock, inmutabilidad) viven en PostgreSQL.
2. **Escribir por operaciones, no por "guardar la fila".** Cada cambio es una operación con nombre (ej. `ot.iniciar`,
   `entrega.registrar`), validada y registrada. Esto da trazabilidad y permite sincronizar sin conexión.
3. **Toda operación es idempotente.** Lleva un `operacion_id` (UUID) generado por quien la crea; repetirla no duplica nada.
4. **Nunca perder datos del campo.** Si una operación del técnico entra en conflicto, se guarda igual y se marca para
   revisión; no se descarta.
5. **Transacciones cortas y atómicas.** Lo que debe pasar junto, pasa en una sola transacción SQL o no pasa.
6. **Leer barato, escribir seguro.** Las lecturas pesadas (tableros, reportes) usan resúmenes precalculados.
7. **Todo deja rastro.** Quién, qué, cuándo, desde dónde y por qué.

---

## 2. Capas y recorrido de una operación

```
 Web / App / Agente IA
        │  operación { operacion_id, tipo, datos, version_base }
        ▼
 ┌──────────────────────────────────────────────────────────────┐
 │ Capa de acciones (packages/acciones)                          │
 │  1. Validar forma (Zod)                                        │
 │  2. Llamar función SQL de la operación (RPC)                   │
 └──────────────────────────────────────────────────────────────┘
        ▼
 ┌──────────────────────────────────────────────────────────────┐
 │ PostgreSQL – UNA transacción                                   │
 │  a. ¿operacion_id ya procesado? → devolver resultado guardado  │
 │  b. Verificar permiso (tiene_permiso) y regla de estado        │
 │  c. Verificar versión (bloqueo optimista)                      │
 │  d. Escribir datos de negocio                                  │
 │  e. Escribir evento de dominio en `eventos` (bandeja de salida)│
 │  f. Auditoría (trigger)                                        │
 │  g. Registrar operacion_id como procesado + resultado          │
 └──────────────────────────────────────────────────────────────┘
        ▼ (después del commit, asíncrono)
 ┌──────────────────────────────────────────────────────────────┐
 │ Procesadores de eventos (cola pgmq + Edge Functions)           │
 │  push, emails, PDFs, resúmenes, alertas, tiempo real           │
 │  reintentos con espera creciente; cola de errores (dead letter)│
 └──────────────────────────────────────────────────────────────┘
```

**Bandeja de salida transaccional (outbox):** el evento se guarda en la misma transacción que el dato.
Si el dato se guardó, el evento existe; si la transacción falla, no hay evento. Así **ninguna notificación,
PDF o alerta se pierde** aunque se caiga un servicio externo: se reintenta hasta lograrlo.

### Tablas de soporte

| Tabla | Para qué |
|-------|----------|
| `operaciones` | `operacion_id` (PK), usuario, dispositivo, tipo, estado (`aplicada`/`aplicada_con_alerta`/`en_conflicto`/`rechazada`), resultado, recibida_en, hora_dispositivo. Garantiza idempotencia y traza cada pedido. |
| `eventos` (inmutable, particionada) | tipo (`ot.asignada`, `entrega.registrada`…), entidad, entidad_id, empresa_id, datos, `correlacion_id`, `operacion_id`, creado_en. |
| `cola_trabajos` (pgmq) | Trabajos derivados de eventos: enviar push, generar PDF, actualizar resumen. |
| `trabajos_fallidos` | Trabajos que agotaron reintentos, con error; alerta a soporte; se pueden reintentar a mano. |
| `contadores` | Numeración correlativa por empresa y tipo (OT, ticket, solicitud, entrega) con bloqueo de fila. |

---

## 3. Sincronización y trabajo sin conexión (app de técnicos)

### 3.1 Modelo "primero local"

La app trabaja **siempre contra su base local (SQLite)**. La red es solo para sincronizar.
El técnico nunca espera a la red para guardar: guardar es instantáneo y la sincronización ocurre en segundo plano.

### 3.2 Bajada de datos (pull) con cursor global

- Cada tabla sincronizable tiene una columna `seq bigint`, que toma el valor de una **secuencia global** en cada
  INSERT/UPDATE (trigger). No se usan relojes de los celulares para saber "qué cambió".
- La app guarda el último `seq` recibido. Llama a `sync_bajar(cursor)` y recibe los cambios con `seq > cursor`,
  en lotes de hasta 500, **solo de su conjunto de datos**:
  - OTs asignadas (desde 30 días atrás hasta 30 días adelante) y su historial.
  - Locales y equipos de esas OTs; versiones de formularios que usan.
  - Catálogos (áreas, tipos de solicitud, artículos frecuentes), sus solicitudes, entregas, préstamos.
- Cuando algo sale del conjunto (ej. OT reasignada a otro técnico), se envía una **lápida** (`eliminado: true`)
  para que la app lo quite.
- Si el cursor es muy viejo (ej. > 30 días sin sincronizar) se hace una **resincronización completa** del conjunto.

### 3.3 Subida de datos (push) por operaciones

- Cada acción del técnico genera una **operación** en la **cola local** (`cola_salida` en SQLite), en la
  **misma transacción local** que actualiza la vista local. Si el celular se apaga, la operación ya está guardada.
- Ejemplo de operación:

```json
{
  "operacion_id": "0f6c…",          // UUID generado en el celular
  "tipo": "formulario.enviar",
  "datos": { "respuesta_id": "…", "ot_id": "…", "valores": { … }, "adjuntos": ["sha256:ab12…"] },
  "version_base": 7,                // versión de la OT que vio el técnico
  "hora_dispositivo": "2026-12-04T15:31:08-03:00",
  "sello_ubicacion": { "lat": -34.6, "lng": -58.4, "precision_m": 12, "simulada": false }
}
```

- `sync_subir([ops])` procesa en orden y responde por cada operación: `aplicada`, `aplicada_con_alerta`,
  `en_conflicto` o `rechazada` (con motivo). La app borra de la cola **solo** las operaciones confirmadas.
- Reintentos automáticos con espera creciente (5 s, 30 s, 2 min, 10 min…) y al recuperar señal.

### 3.4 Archivos (fotos, firmas, documentos)

- Al sacar la foto se comprime (máx. 1600 px, ~300 KB) y se guarda en la **carpeta de documentos de la app**
  (no en caché, que el sistema puede borrar).
- Nombre = hash SHA-256 del contenido → si se sube dos veces, es el mismo archivo (sin duplicados).
- Subida **reanudable** (protocolo TUS de Supabase Storage): si se corta a la mitad, continúa donde quedó.
- El servidor acepta la operación que referencia el archivo solo cuando el archivo ya está subido; si no, la
  operación queda en espera (no se rechaza).
- El archivo local se borra solo después de confirmar la subida **y** la operación.
- Firmas: imagen vectorial (SVG/puntos) + PNG, ambas con hash.

### 3.5 Garantías de no pérdida

| Riesgo | Protección |
|--------|-----------|
| Se apaga o reinicia el celular | SQLite en modo WAL; operación y archivo escritos antes de mostrar "guardado" |
| Se corta la señal a mitad de envío | Idempotencia: al reintentar, el servidor reconoce el `operacion_id` y devuelve el mismo resultado |
| El técnico cierra sesión con datos pendientes | La app no permite cerrar sesión con operaciones pendientes (avisa y ofrece sincronizar) |
| El celular se pierde o rompe con datos pendientes | Indicador en el panel: "dispositivo con N operaciones pendientes desde HH:MM" (latido periódico); se minimiza sincronizando seguido |
| Datos locales sensibles | Base local cifrada (SQLCipher) y clave en el almacenamiento seguro del sistema |
| Error de la app al procesar | Las operaciones nunca se modifican en la cola; se pueden reenviar o exportar desde un menú de soporte |

### 3.6 Conflictos: reglas claras por tipo de dato

Regla general: **el servidor decide, pero el trabajo de campo nunca se descarta**.

| Situación | Regla |
|-----------|-------|
| Formulario enviado sin conexión | Se acepta siempre (es evidencia). Si la OT cambió mientras tanto, queda `aplicada_con_alerta`. |
| OT reasignada a otro técnico mientras el primero trabajaba sin señal | Se aceptan los registros del primer técnico, se marca la OT para revisión y se notifica al coordinador. |
| OT cancelada mientras el técnico trabajaba | Se guardan los registros; la OT pasa a "requiere revisión". |
| Cambio de estado no permitido (ej. finalizar una OT ya validada) | `en_conflicto`; los datos se guardan en la bandeja de conflictos. |
| Stock: entrega que dejaría saldo negativo | Se registra con alerta de diferencia de inventario (la entrega física ya ocurrió); el pañol la revisa. |
| Mismo campo editado en web por dos personas | Bloqueo optimista: el segundo recibe "alguien modificó esto, revisá los cambios" (§4.1). |
| Ubicación sin conexión | Se acepta con `sin_conexion = true`, hora del dispositivo y hora de recepción del servidor. |

**Bandeja de conflictos** en el panel: operaciones `en_conflicto` con todos sus datos originales, para resolver
(aplicar, descartar con motivo o corregir). Nada desaparece en silencio.

### 3.7 Estado visible para el técnico

- Ícono permanente: "Todo sincronizado" / "3 pendientes" / "Sin conexión".
- Detalle de pendientes, con botón "Sincronizar ahora".
- Aviso si hace más de X horas que no sincroniza.

---

## 4. Muchos usuarios a la vez (concurrencia)

### 4.1 Bloqueo optimista
Las entidades editables (OT, ticket, solicitud, local, equipo, formulario en borrador) tienen columna `version int`.
Toda actualización incluye la versión leída: `UPDATE … WHERE id = $1 AND version = $2`. Si no coincide, nadie pisa
el trabajo de otro: se informa el conflicto y se muestran los cambios.

### 4.2 Recursos compartidos que no pueden duplicarse
- **Stock:** las operaciones de reserva/egreso bloquean la fila de saldo del artículo y depósito
  (`SELECT … FOR UPDATE`) dentro de la función SQL; dos pañoleros no pueden entregar la misma unidad.
- **Herramientas individuales:** restricción única "una asignación/préstamo activo por herramienta" (índice único parcial).
- **Numeración:** tabla `contadores` con bloqueo de fila: números correlativos sin saltos ni repetidos.
- **Generación de preventivos:** restricción única (plan, equipo, fecha) → aunque el proceso corra dos veces, no duplica.

### 4.3 Tiempo real
- El panel se suscribe a cambios (Supabase Realtime) de lo que está mirando: bandeja de tickets, agenda, consultas
  de ubicación. Las listas se actualizan solas sin recargar.
- Realtime respeta RLS: cada usuario solo recibe cambios que puede ver.

### 4.4 Conexiones y límites
- Pool de conexiones (Supavisor) en modo transacción para funciones y API.
- Límite de pedidos por usuario y por IP; tamaño máximo de lote en sincronización (500 operaciones / 10 MB).
- Tiempos máximos de consulta (`statement_timeout`) para que una consulta pesada no frene a los demás.

---

## 5. Velocidad y eficiencia

### 5.1 Lecturas
- **Paginación por cursor** (`WHERE (creado_en, id) < (…) ORDER BY … LIMIT 50`), nunca `OFFSET` grande.
- **Índices compuestos** empezando por `empresa_id` y los filtros reales de cada pantalla
  (ej. `ordenes_trabajo (empresa_id, estado, fecha_programada)`; `ot_tecnicos (usuario_id, ot_id)`).
- Búsqueda por texto con `pg_trgm` (nombres de equipos, artículos, locales).
- Funciones SQL que devuelven **pantallas completas** (ej. "ficha de OT con equipos, técnicos y formularios")
  en una sola llamada, evitando cientos de consultas pequeñas.
- Selección de columnas necesarias (nunca `SELECT *` en listados).

### 5.2 Tableros y reportes
- **Tablas de resumen** actualizadas de forma incremental por los procesadores de eventos
  (ej. `resumen_diario_ot (empresa, local, area, fecha, creadas, finalizadas, vencidas)`).
- Los tableros leen resúmenes (milisegundos), no recorren millones de filas.
- Reportes grandes (exportar un año) se generan en segundo plano y se avisa cuando el archivo está listo.

### 5.3 Archivos
- Miniaturas generadas al subir; los listados muestran miniaturas, la imagen completa solo al abrirla.
- Archivos servidos por CDN con URL firmada.

### 5.4 Metas de rendimiento

| Medida | Meta |
|--------|------|
| Listados del panel (p95) | < 300 ms de servidor |
| Tablero principal | < 1 s |
| Guardar en la app (local) | Instantáneo (< 100 ms) |
| Sincronizar una jornada típica (sin fotos) por 4G | < 5 s |
| Consulta de ubicación a demanda | < 30 s con señal |

---

## 6. Escala: que no colapse con muchos datos

### 6.1 Volumen estimado (escenario grande: 500 técnicos, 2.000 locales)

| Dato | Por día | Por año |
|------|---------|---------|
| Sellos de ubicación | ~15.000 | ~5,5 millones |
| Eventos y auditoría | ~100.000 | ~35 millones |
| Movimientos de stock | ~5.000 | ~2 millones |
| Respuestas de formularios | ~8.000 | ~3 millones |
| Fotos (≈300 KB) | ~10.000 (~3 GB) | ~1 TB |

PostgreSQL maneja estos volúmenes sin problema **si se diseñan bien las tablas grandes**:

### 6.2 Particionado por mes
Las tablas que crecen sin parar y son solo de inserción se **particionan por mes** (`pg_partman`):
`eventos`, `auditoria`, `sellos_ubicacion`, `stock_movimientos`, `operaciones`, `notificaciones`.
- Las consultas por fecha solo leen los meses necesarios.
- Índices BRIN por fecha (muy livianos) + índices normales en los meses recientes.
- Archivar o borrar un mes viejo es instantáneo (se desprende la partición).

### 6.3 Ciclo de vida de los datos

| Edad | Dónde vive | Acceso |
|------|-----------|--------|
| 0–24 meses | Base principal | Inmediato |
| 2–5 años (configurable) | Archivo en almacenamiento (Parquet comprimido) | Bajo pedido, desde el panel |
| Según política de retención | Se elimina (ej. ubicaciones) | – |

Las evidencias legales (entregas, firmas, conformidades) se conservan el plazo que defina la empresa.

### 6.4 Crecimiento futuro
- Réplica de lectura para reportes cuando el volumen lo pida.
- Si una empresa muy grande lo necesitara, se puede mover a su propio proyecto (el diseño por `empresa_id` lo permite).

---

## 7. Trazabilidad

### 7.1 Tres niveles de registro

| Nivel | Responde | Tabla |
|-------|----------|-------|
| Auditoría | ¿Qué cambió exactamente? (antes / después, campo por campo) | `auditoria` |
| Eventos de dominio | ¿Qué pasó en el negocio? ("OT asignada a Juan", "herramienta devuelta dañada") | `eventos` |
| Operaciones | ¿Quién lo pidió, desde qué dispositivo, cuándo, con qué resultado? | `operaciones` |

Los tres están unidos por `operacion_id` y `correlacion_id`.

### 7.2 Cadena de origen
Cada registro guarda **de dónde viene** (`origen_tipo`, `origen_id`), formando una cadena completa:

```
Ticket #45 (encargado, local Palermo)
  └─▶ OT-000123 (correctiva)
        ├─▶ Visita: check-in 10:02 (dentro de radio) / check-out 11:40
        ├─▶ Formulario "Refrigeración v3" (no conforme: 9 °C)
        ├─▶ Solicitud S-0078 (compresor) ─▶ derivada a Compras ─▶ ingreso stock ─▶ Entrega E-0310 (firma 15:20)
        ├─▶ Movimiento de stock: consumo en OT, equipo "Cámara 2"
        └─▶ Conformidad firmada por encargado 16:05 ─▶ OT validada ─▶ Ticket #45 resuelto
```

Una función `trazar(entidad, id)` devuelve esta cadena completa (hacia atrás y hacia adelante) y el panel la muestra
como una línea de tiempo en cada ficha.

### 7.3 Identificador de correlación
Todo lo que nace de una misma acción (ej. convertir un ticket en OT, que dispara notificaciones y PDFs) comparte un
`correlacion_id`, visible en los registros de errores (Sentry) para seguir un problema de punta a punta.

---

## 8. Circularidad: procesos de ciclo cerrado

"Circular" significa que **ningún proceso queda abierto**: todo lo que empieza, termina, se verifica y deja datos que
mejoran el siguiente ciclo.

### 8.1 Cada proceso tiene apertura, cierre y verificación

| Proceso | Abre | Cierra | Verifica |
|---------|------|--------|----------|
| Ticket | Encargado lo crea | OT validada | Encargado firma conformidad / puede reabrir |
| OT | Creación / plan / ticket | Finalizada por técnico | Validada por coordinación |
| Visita | Check-in | Check-out | Panel de auditoría de ubicación |
| Solicitud | Técnico la crea | Entrega firmada o rechazo | Movimiento de stock coincide con la entrega |
| Préstamo | Retiro firmado | Devolución firmada | Pañolero confirma estado |
| Reserva de stock | Aprobación de solicitud | Entrega o cancelación | Sin reservas huérfanas |
| Ubicación provisoria | Técnico la captura | Admin la valida | – |
| Documento con vencimiento | Carga | Renovación | Alerta previa |
| Operación sin conexión | Celular la crea | Servidor la aplica | Bandeja de conflictos vacía |

### 8.2 El "vigía": detector de ciclos abiertos
Proceso programado (cada hora) que busca lo que quedó abierto y lo convierte en alertas o tareas:

- OTs finalizadas sin validar > 48 h; OTs en curso sin actividad > 24 h.
- Visitas sin check-out (cierre automático marcado).
- Préstamos vencidos; reservas de stock sin movimiento > 7 días (se liberan con aviso).
- Solicitudes estancadas en un área más de N días.
- Ubicaciones provisorias sin validar; tickets sin respuesta dentro del SLA.
- Operaciones en conflicto sin resolver; trabajos fallidos en la cola.
- Dispositivos con operaciones pendientes hace más de X horas.

Cada hallazgo se asigna a un responsable (por rol/área) y desaparece solo cuando el ciclo se cierra.

### 8.3 Realimentación (los datos mejoran el próximo ciclo)
- Equipos con muchas correctivas → **sugerencia** de aumentar la frecuencia del preventivo o revisar el plan.
- No conformidades repetidas en un formulario → sugerencia de revisar el equipo o el procedimiento.
- Consumo real de repuestos y artículos → **sugerencia de stock mínimo**.
- Tiempos reales de cada tipo de OT → mejor estimación de agenda.
- Préstamos vencidos frecuentes → ajustar plazos por defecto.

(Base natural para el futuro agente de IA, que propondrá estos ajustes para aprobación humana.)

---

## 9. Integridad y calidad de datos

- Claves foráneas en todas las relaciones; `CHECK` para rangos y estados; `NOT NULL` por defecto.
- Estados como tipos `enum` y transiciones permitidas en una tabla de reglas validada por función SQL.
- Restricciones únicas para evitar duplicados (QR, número de serie por empresa, códigos de artículo).
- Validación del contenido de formularios contra su versión, en el servidor.
- Hash en evidencias; tablas inmutables protegidas por RLS y triggers.

---

## 10. Copias de seguridad y recuperación

| Elemento | Estrategia |
|----------|-----------|
| Base de datos | Backups diarios automáticos + **recuperación a un punto en el tiempo (PITR)** en producción. Objetivo de pérdida máxima (RPO): ≤ 5 minutos. |
| Copia externa | Exportación semanal cifrada a otro proveedor (ej. Cloudflare R2), regla 3-2-1. |
| Archivos (fotos, firmas, PDFs) | **Los backups de la base no incluyen archivos**: réplica diaria del almacenamiento a otro proveedor. |
| Tiempo de recuperación (RTO) | ≤ 4 horas, con procedimiento escrito. |
| Prueba | Restauración completa en un entorno aparte cada trimestre, con registro del resultado. |

---

## 11. Observabilidad

- `pg_stat_statements`: consultas lentas revisadas cada semana; alerta si alguna supera 1 s.
- Tablero de salud: tamaño de colas, trabajos fallidos, conflictos abiertos, dispositivos con pendientes,
  tiempo medio de sincronización, errores por versión de app.
- Latido de la app cada pocos minutos (cuando hay señal): versión, pendientes, permiso de ubicación, batería baja.
- Sentry en web, app y funciones con `correlacion_id`.

---

## 12. Pruebas específicas de backend

| Prueba | Qué demuestra |
|--------|---------------|
| Idempotencia | Enviar la misma operación 3 veces produce un solo efecto |
| Sin conexión | Simular 2 días sin señal, 200 operaciones y 300 fotos → todo llega, en orden, sin duplicados |
| Cortes | Cortar la red a mitad de subida de archivos y de lotes → se reanuda y completa |
| Conflictos | Cada regla de §3.6 tiene su caso de prueba |
| Concurrencia | 50 pedidos simultáneos sobre el mismo stock → saldo correcto, sin negativos no registrados |
| Carga (k6) | 500 técnicos sincronizando + 50 usuarios en el panel → metas de §5.4 |
| Volumen | Base de prueba con datos de 5 años generados → listados y tableros dentro de las metas |
| Restauración | Restaurar backup y verificar conteos y hashes |

---

## 13. En qué fase se construye cada parte

| Fase | Componentes de este documento |
|------|-------------------------------|
| 0 | Tabla `operaciones`, `eventos` + cola (outbox), `contadores`, columna `version`, auditoría, convención de índices, particionado de `auditoria`/`eventos`, backups y observabilidad básicos |
| 1–2 | Funciones de pantalla, paginación por cursor, búsqueda, tiempo real en bandejas |
| 3 | Protocolo de sincronización completo (`seq`, `sync_bajar`, `sync_subir`), archivos reanudables, bandeja de conflictos, latido de dispositivos |
| 4 | Generación idempotente de preventivos, primeras tablas de resumen |
| 6 | Bloqueos de stock, reservas, restricción de préstamos, cadena de origen completa |
| 7 | Resúmenes de reportes, exportaciones en segundo plano, archivado |
| Continuo | Vigía de ciclos abiertos (crece con cada fase), pruebas de carga antes de cada salida a producción |
