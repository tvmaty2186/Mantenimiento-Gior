# Sensores IoT de ESP Design – información reunida y diseño pedido (PENDIENTE)

**Fecha:** 2026-12-21 · **Estado:** **solo información guardada, nada construido.** Todavía no se compró ningún
dispositivo: el proveedor pasó la documentación de su API para ver si se puede adaptar a Mantenimiento Gior.
Cuando se decida avanzar, se parte de este documento, se responden las preguntas de la §5 con una clave real y
recién entonces se escribe el ADR y se construye.

Archivos de esta carpeta:
- `espdesign-sensores.md` (este documento): la API resumida, lo que pidió el dueño y cómo encajaría.
- `espdesign-openapi.json`: la especificación OpenAPI **original del proveedor, copiada sin cambios** el 21/12/2026.
  Si este resumen y ese archivo no coinciden, vale el archivo.

---

## 1. De dónde salió la información

- Documentación del proveedor: `https://espdesign.com.ar/api/v1/docs`, que redirige a `.../api/v1/docs/`.
  Es una página Swagger UI que se arma con JavaScript: leída sin navegador solo muestra "API REST undefined".
- La especificación viene **dentro** de `https://espdesign.com.ar/api/v1/docs/swagger-ui-init.js`, en la clave
  `"swaggerDoc"`. De ahí se sacó `espdesign-openapi.json`.
- Título: **ESP Design API v1**, versión `1.0.0`. Descripción: "API para gestión de dispositivos ESP, estaciones de
  monitoreo, grupos y zonas". Formato OpenAPI `3.0.3`; contacto: "API Support" (sin mail ni web).
- **No se probó ninguna llamada real** porque no hay clave. Todo lo de abajo es lo que *dice* la documentación.

## 2. La API, campo por campo

### 2.1 Conexión

| Tema | Valor |
|------|-------|
| URL base | `https://espdesign.com.ar/api/v1`. La especificación pone `servers: [{ url: "/api/v1" }]`, relativa al mismo dominio. |
| Autenticación | Clave de API en la cabecera **`x-api-key`** (esquema `ApiKeyAuth`, tipo `apiKey`, `in: header`). Se exige en todos los endpoints (`security` global). |
| Alcance de la clave | Las descripciones dicen "del operador": la clave ve **solo las estaciones, grupos y zonas de su cuenta**. |
| Formato | JSON. Las respuestas buenas traen `{ "success": true, "data": [...] }`; los errores, `{ "error": "<mensaje>" }` (esquema `Error`). Algunos 400 traen `{ "success": false, "error": "ID is required" }`. |
| Códigos | `200` bien, `400` pedido mal hecho (solo en `POST /groups/{id}` y `POST /zones/{id}`), `401` sin autorización, `404` estación no encontrada (solo en `POST /devices/{id}`). |
| Avisos al sistema (webhooks) | **No hay.** La API solo se consulta: para enterarse de una alarma hay que preguntar cada tanto (*polling*). |
| Límite de pedidos | La documentación no menciona ninguno. |

### 2.2 Endpoints

| Método y ruta | Qué hace (texto del proveedor) | Parámetros |
|---|---|---|
| `GET /devices` | "Recupera todas las estaciones del operador con información detallada" | – |
| `POST /devices/{id}` | "Actualiza los datos de una estación específica" | `id` (entero, ruta); cuerpo `DeviceUpdate` |
| `GET /data` | "Recupera datos de sensores filtrados por fecha, dispositivo y otros criterios" | `from`, `to` (fecha `YYYY-MM-DD`), `limit` (entero, por defecto 100), `page` (entero, por defecto 1), `device` (entero, id de la estación), `sensor` (texto, nombre técnico del sensor). Todos en la consulta (*query*). |
| `GET /data/alarms` | "Recupera el historial de alarmas disparadas por los sensores" | `from`, **`hasta`** (fecha `YYYY-MM-DD`), `limit` (100), `page` (1), `device` (entero). **Ojo:** la fecha de fin se llama `hasta`, no `to` como en `/data`, y no hay filtro por `sensor`. |
| `GET /groups` | "Recupera todos los grupos del operador con conteo de estaciones" | – |
| `POST /groups/{id}` | "Actualiza los datos de un grupo específico" | `id` (entero, ruta); cuerpo `GroupUpdate` |
| `GET /zones` | "Recupera todas las zonas del operador con conteo de estaciones" | – |
| `POST /zones/{id}` | "Actualiza los datos de una zona específica" | `id` (entero, ruta); cuerpo `{ nombre, direccion, status }` |

Para modificar se usa `POST`, no `PUT` ni `PATCH`. Gior **no necesitaría modificar nada** del lado del proveedor:
alcanza con leer.

### 2.3 Datos que devuelve (nombres exactos)

**`Device`** (estación), de `GET /devices`:

| Campo | Tipo | Descripción del proveedor |
|---|---|---|
| `id` | entero | ID único de la estación (el que se usa en `device=`) |
| `serial` | texto | Serial del dispositivo |
| `modelo` | texto | Modelo del dispositivo |
| `zona` | entero | ID de la zona |
| `grupo` | entero | ID del grupo |
| `nombre` | texto | Nombre de la estación |
| `status` | texto | "Estado actual del dispositivo" (**no dice qué valores toma**) |
| `sensores` | lista | Cada elemento: `nombre` (nombre técnico del sensor), `nombre_visible` (nombre para mostrar), `valor` (**la unidad de medida**, no la medición, aunque el campo se llame así) |

**`DataPoint`** (lectura), de `GET /data`:

| Campo | Tipo | Descripción |
|---|---|---|
| `id` | texto | ID único del dato |
| `fecha` | texto `date-time` (ISO) | Fecha y hora del dato |
| `dispositivo` | texto | **Nombre** del dispositivo, no su id |
| `nombre` | texto | Nombre del sensor (puede ser personalizado) |
| `sensor` | texto | Nombre técnico del sensor |
| `valor` | número | Valor medido |

**`AlarmPoint`** (alarma), de `GET /data/alarms`:

| Campo | Tipo | Descripción |
|---|---|---|
| `id` | texto | ID único de la alarma |
| `fecha` | texto | Fecha y hora con formato **`dd/mm/yyyy HH:MM`**, **sin zona horaria** y sin segundos |
| `dispositivo` | texto | **Nombre** del dispositivo |
| `nombre` | texto | Nombre del sensor |
| `sensor` | texto | Nombre técnico del sensor |
| `alarma` | texto | Nombre de la alarma |
| `valor` | texto | Valor que la disparó **con la unidad** (por ejemplo "8 °C"): hay que separar número y unidad |

**`Zone`**: `id` (entero), `nombre`, `direccion`, `estaciones` (cantidad), `status` (0 inactiva, 1 activa).
**`Group`**: `id` (entero), `nombre`, `status` (0 inactivo, 1 activo), `estaciones` (cantidad).
**`DeviceUpdate`**: `nombre`, `zona`, `grupo`, `tipo` (entero, "nuevo tipo de dispositivo"; `tipo` no aparece en `Device`).
**`GroupUpdate`**: `nombre`, `status`.

### 2.4 Detalles y rarezas a tener en cuenta

1. **Nombres de parámetro distintos:** `/data` usa `from`/`to` y `/data/alarms` usa `from`/`hasta`.
2. **Dos formatos de fecha:** las lecturas en ISO; las alarmas como texto `dd/mm/yyyy HH:MM` sin zona. Hay que
   asumir la hora de Argentina (`America/Argentina/Buenos_Aires`) y confirmarlo con el proveedor.
3. **El dispositivo va por nombre** en lecturas y alarmas. Si dos estaciones se llaman igual, no se distinguen:
   conviene pedir siempre filtrando con `device=<id>`, una estación por vez.
4. **Sin total en las páginas:** no se sabe cuántos resultados hay; se pide página por página hasta que una venga
   vacía o con menos de `limit` resultados. No se sabe el máximo de `limit` que acepta.
5. **Los filtros de fecha son por día** (`YYYY-MM-DD`): no se puede pedir "desde las 10:35". Para lo nuevo se pide el
   día de hoy y se descartan los `id` ya guardados.
6. No dice en qué **orden** vienen los resultados (más nuevo o más viejo primero).
7. En `Device.sensores`, el campo `valor` es la **unidad**, no la medición.
8. Para saber la **última medición** de cada sensor no hay un endpoint propio: hay que pedir `/data` del día con
   `device=<id>` y quedarse con la más nueva de cada `sensor`.

## 3. Lo que pidió el dueño (21/12/2026, palabras suyas resumidas)

- **Sin ticket automático.** Lo que quiere es un **panel de control** de sensores.
- **Separado por locales.** Por ejemplo, entra a *Kentucky Abasto* y adentro ve todos sus dispositivos: *Cámara
  frigorífica 1*, *Cámara frigorífica 2*, *Heladera*, *Medición de tensión*. Algunos dispositivos miden **tensión
  eléctrica**, no temperatura.
- **Alerta en dos niveles:** si un sensor tira una falla o un error, **el local se marca en alerta** en el panel de
  locales; al entrar, **el dispositivo con problemas también se ve marcado**.
- **Tarjetas tipo widget** con las mediciones, por dispositivo: *Cámara 1* con Temperatura 1, Temperatura 2 y
  Temperatura 3; *Cámara 2* con Temperatura 1, 2 y 3; y así. Con **algún gráfico o con números**, pero **con una
  linda estética**.
- **Señal de Wi-Fi** de cada dispositivo, si se puede medir (por lo menos si está conectado o no).
- **Notificaciones de las alertas** a: los **técnicos asignados a ese local**, el **coordinador**, el
  **administrador** y el **supervisor regional** que tiene a cargo esos técnicos y esos locales.

## 4. Cómo encajaría en Gior (propuesta técnica, a confirmar al construir)

### 4.1 Lo que ya existe y se reusa

- **Locales y equipos:** `public.equipos` (migración `20261205000500`) ya tiene `local_id`, `modelo` y `nro_serie`.
  Cada estación de ESP Design se vincula con un equipo de Gior, así hereda el local, el QR y su historial.
- **Quién tiene cada local:** `membresia_locales` (ADR 088). Técnicos y supervisores regionales tienen locales
  asignados; coordinador y administrador ven toda la empresa. Con eso salen los destinatarios del §3 sin tablas nuevas.
- **Avisos:** `privado.notificar`, `privado.avisar_local` y `privado.avisar_con_permiso` (ADR 030), catálogo
  `packages/shared/src/avisos.ts` (habría que sumar un tipo, por ejemplo `sensores.alerta`, y que cada persona pueda
  apagarlo en Mis avisos). El push al celular sale solo por `privado.procesar_push` (ADR 061).
- **Llamadas a servicios externos desde la base:** `net.http_post` / `net.http_get` (pg_net), como el push.
- **Tareas programadas:** `pg_cron` (ver BITÁCORA §2, "Tareas programadas"), por ejemplo `gior-inmediatas` cada 5 minutos.

### 4.2 Piezas nuevas (borrador)

1. **Conexión por empresa:** guardar la clave `x-api-key` cifrada en el servidor (Supabase Vault o un secreto de
   Edge Function). **Nunca** en el panel ni en la app. Se carga desde **Mi empresa** con el campo de contraseña con
   ojo (regla 9).
2. **Tablas** (todas con `empresa_id`, RLS, auditoría y prueba pgTAP de aislamiento, regla 1):
   - `sensores_estaciones`: vínculo entre la estación del proveedor (`id`, `serial`, `nombre`, `modelo`, `zona`)
     y el `equipo_id` / `local_id` de Gior, con la lista de sensores (`nombre`, `nombre_visible`, unidad) y el orden
     o nombre en que se muestran (Temperatura 1, 2, 3...).
   - `sensores_ultimo`: la última lectura de cada sensor y la hora en que se leyó (se pisa en cada consulta; es un
     estado, no una evidencia).
   - `sensores_alarmas`: cada alarma recibida, **solo agregar** (regla 4), única por `id` del proveedor para no
     repetirla.
   - Historial para los gráficos: **no** guardar todas las lecturas (llenarían la base). Pedir `/data` al proveedor
     cuando se abre el gráfico, o guardar un resumen por hora (mínimo, máximo y promedio) si hace falta más.
3. **Consulta periódica** cada 5 minutos (pg_cron + pg_net, o un cron de Vercel o una Edge Function): `GET /devices`
   para el estado, `GET /data` del día por estación para las últimas lecturas y `GET /data/alarms` del día para
   las alarmas nuevas. Una alarma nueva marca el equipo y el local en alerta y manda el aviso.
4. **Cuándo hay alerta:** (a) alarma nueva del proveedor; (b) el dispositivo no manda datos hace más de N minutos
   (sin conexión o sin Wi-Fi); (c) `status` del dispositivo en un valor de error, cuando se sepa cuáles hay. La
   alerta se termina cuando las lecturas vuelven a estar bien, o cuando alguien la marca como vista (a definir).
5. **Pantallas del panel:**
   - **Sensores** (menú): tarjetas de locales con la cantidad de dispositivos y una **marca de alerta** roja en los
     que tienen algún problema. Arriba, los locales en alerta.
   - **Sensores › Local** (por ejemplo, Kentucky Abasto): una tarjeta por dispositivo (Cámara 1, Cámara 2,
     Heladera, Tensión), cada una con sus sensores como **números grandes con la unidad**, una **línea chica de las
     últimas horas**, la hora de la última lectura y el indicador de **conexión / Wi-Fi**. La tarjeta en alerta va
     en rojo y primera.
   - También en la ficha del equipo y, si conviene, en el portal Mi local del encargado y en la app del técnico.
   - Diseño según doc 11, controles en `apps/web/e2e/diseno.spec.ts` (regla 10), capturas a 390 px y 1440 px.
6. **Permisos nuevos** (regla 2), por ejemplo `sensores.ver` (con alcance de locales asignados) y
   `sensores.configurar` (clave y vínculos), y la migración del catálogo hecha con el generador.
7. **Modo demo** (ADR 011): datos inventados de Palermo y Belgrano con cámaras, heladera y tensión, un dispositivo
   en alerta y otro sin conexión, para las pruebas, el manual y los videos (doc 13 §4).
8. **Documentación:** ADR nuevo, fichas en `docs/manual/` y una línea en `NOVEDADES.md` (regla 12).

### 4.3 Señal de Wi-Fi

La documentación **no trae ningún campo de señal Wi-Fi** (RSSI). Opciones:
- Que el dispositivo mande la señal como un sensor más (por ejemplo un sensor `rssi` en `sensores` y en `/data`).
  Los ESP32 pueden medirla, así que depende de cómo los programe el proveedor. **Preguntarlo.**
- Si no se puede: mostrar **conectado / sin conexión** según `status` y la hora de la última lectura (por ejemplo,
  más de 15 minutos sin datos = sin conexión).

### 4.4 Destinatarios de las notificaciones (tal como lo pidió el dueño)

| Quién | Cómo sale en Gior |
|---|---|
| Técnicos asignados al local | Membresías con rol Técnico que tienen ese local en `membresia_locales` |
| Supervisor regional | Membresías con rol Supervisor regional que tienen ese local en `membresia_locales` |
| Coordinador | Rol Coordinador (ve toda la empresa) |
| Administrador | Rol Administrador (ve toda la empresa) |

Lo más prolijo es que lo decida un permiso (por ejemplo `sensores.ver`) con su alcance, como `privado.avisar_local`,
en vez de nombres de rol fijos. Cada persona puede apagar el aviso en **Mis avisos** (ADR 030).

## 5. Preguntas para el proveedor antes de construir

1. ¿Qué valores toma `status` en `GET /devices`? ¿Cuál indica falla, error o sin conexión?
2. ¿Se puede ver la **señal de Wi-Fi** (RSSI) de cada dispositivo, por ejemplo como un sensor más?
3. ¿En qué **zona horaria** vienen las fechas (`fecha` de alarmas sin zona; `fecha` de datos en ISO)?
4. ¿Cada cuánto manda datos cada dispositivo? ¿Cuál es el máximo de `limit` y hay **límite de pedidos** por minuto?
5. ¿En qué **orden** vienen `/data` y `/data/alarms`? ¿Se puede filtrar por hora y no solo por día?
6. ¿Tienen o pueden sumar **webhooks** (que nos avisen ellos de una alarma) para no consultar cada 5 minutos?
7. ¿Dónde se configuran los **umbrales** de las alarmas (por ejemplo, cámara a más de 5 °C)? ¿Desde su plataforma,
   o la API permite leerlos o cambiarlos?
8. ¿Qué **sensores** trae cada modelo? (temperatura de cámara y heladera, tensión, corriente, humedad, puerta abierta...)
   ¿Con qué nombre técnico (`sensor`) y con qué unidad?
9. ¿Una clave por cuenta (operador) alcanza para todos los locales, o hay una por zona o por grupo?
10. ¿La API distingue una alarma **activa** de una ya **resuelta** (que volvió a lo normal)?
11. ¿Tienen un entorno de pruebas o una clave de prueba con un dispositivo de muestra?

## 6. Pasos cuando se decida hacerlo

1. Conseguir una clave (de prueba o real) y cargarla como secreto de red del entorno, nunca por el chat (ADR 028).
2. Llamar a cada endpoint, guardar ejemplos reales de respuesta en esta carpeta y corregir este documento.
3. Responder las preguntas de la §5.
4. Escribir el ADR con lo decidido y construir según §4 (migraciones, permisos, repositorio demo y Supabase,
   pantallas, avisos, manual, e2e de diseño).
