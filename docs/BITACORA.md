# Bitácora del proyecto – Mantenimiento Gior

Este documento es para quien tenga que arreglar o seguir el sistema y no estuvo desde el principio.
Responde: **qué es, cómo está hecho, dónde está alojado cada cosa, con qué cuentas y cómo se trabaja.**
El detalle de cada tema está en `docs/` (índice en `docs/README.md`) y cada decisión en `docs/decisiones/` (ADR).

> **Claves y contraseñas: NO están en este documento ni en el repositorio.** Viven en cada servicio
> (Supabase, Vercel, GitHub, Expo, Firebase), en el entorno de Claude Code (secretos de red, §2.1) o en el gestor de
> contraseñas del dueño. Acá solo se dice *dónde* están.

---

## 1. Qué es
Sistema de gestión de mantenimiento para locales gastronómicos. Tres partes:
1. **Panel web** (hecho): administración, órdenes de trabajo, tickets, planes preventivos, stock, GPS, etc.
2. **App de técnicos** (ADR 054 a 064): celular Android con Expo, en `apps/mobile`. APK interno armado con EAS (§2.2).
3. **Portal de los locales** (`/local`, ADR 068, 125 y 128): el encargado (o el supervisor regional) entra con usuario y
   contraseña a un inicio con botones: Pedidos, Técnicos (referente y quién está hoy), Mis equipos, Próximas visitas, Avisos y Mi legajo.

Multi-empresa: cada empresa cliente está aislada de las demás por la base de datos (no por la pantalla).

## 2. Dónde está cada cosa (alojamiento y cuentas)

| Qué | Servicio | Dónde | Cuenta |
|-----|----------|-------|--------|
| Código fuente | GitHub (repositorio **público** desde el 19/12) | https://github.com/tvmaty2186/Mantenimiento-Gior | `tvmaty2186` (dueño) |
| Base de datos, usuarios, autenticación | Supabase | https://supabase.com/dashboard/project/mzzpqkwwnkpaykokwikq | Entra con GitHub (`tvmaty2186`) |
| Panel web publicado | Vercel | https://mantenimiento-gior.vercel.app | Entra con GitHub; proyecto `mantenimiento-gior` |
| App del celular (compilar, APK, actualizaciones) | Expo / EAS | https://expo.dev/accounts/maty2186/projects/gior-tecnicos | `maty2186`, entra con GitHub |
| Avisos push en Android | Firebase (Google) | https://console.firebase.google.com/project/gior-tecnicos | Cuenta de Google del dueño |
| Publicar app Android | Google Play Console | https://play.google.com/console | Cuenta personal `MATY2186` (ya pagada) |
| Mapas | OpenStreetMap | https://tile.openstreetmap.org | Sin cuenta (gratis) |
| Errores del sistema para arreglar | GitHub Issues | https://github.com/tvmaty2186/Mantenimiento-Gior/issues?q=label%3Aerror-automatico | Etiqueta `error-automatico` (ADR 064) |
| Quién programa | Claude Code (en la nube) | https://claude.ai/code | Cuenta de Claude del dueño (ver §2.1) |

### Datos del proyecto Supabase
- **Nombre:** `mantenimiento gior` · **ID (project ref):** `mzzpqkwwnkpaykokwikq`
- **Región:** `us-east-1` (Estados Unidos, Virginia) · **PostgreSQL 17**
- **URL de la API:** `https://mzzpqkwwnkpaykokwikq.supabase.co`
- **Plan:** Free (sin copias propias; van al Drive del dueño, ADR 178).
- **Contraseña de la base:** la generó el dueño al crear el proyecto (gestor de contraseñas). Se puede cambiar en
  Project Settings → Database → Reset password.
- **Claves de la API:** Project Settings → API. La `anon`/publishable es pública (la protege RLS).
  La `service_role`/secret **nunca** va en el panel, la app ni el repositorio.
- **Autenticación** (Authentication → URL Configuration / Sign In):
  - Site URL: `https://mantenimiento-gior.vercel.app`; URL permitidas: `https://mantenimiento-gior.vercel.app/**`.
  - **Registro abierto desactivado**: nadie se crea una cuenta solo. Las cuentas se crean invitando desde el panel
    (Configuración → Usuarios) o en Authentication → Users → Add user.
  - Los mails (invitación, elegir contraseña) salen con el texto en inglés de Supabase: para cambiarlos a español
    hace falta un SMTP propio (ej. Resend). El correo incluido manda **2 mails por hora** como máximo.
- **Edge Functions:** `invitar` (manda las invitaciones; ADR 032).
  `avisos-web` (avisos al navegador del celular, Web Push; ADR 125): la llama la base con la clave compartida.
  Secretos en **Vault**: `avisos_web_url`, `avisos_web_clave`, `avisos_web_vapid_publica`, `avisos_web_vapid_privada`
  (las VAPID las genera la función; nadie las ve).
  - Contraseñas de 8 caracteres o más.
- **Extensiones:** `pgcrypto`, `pg_cron` (tareas programadas, ver la tabla más abajo), `pg_net` (avisos push).

### Datos del proyecto Vercel
- **Proyecto:** `mantenimiento-gior` · **Root Directory:** `apps/web` · Framework: Next.js · Plan: Hobby.
- **Variables de entorno:** `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`.
  Opcionales: `GIOR_URL_PUBLICA` (dirección para los QR), `NEXT_PUBLIC_MAPA_TESELAS` (otro proveedor de mapas).
  **Nunca** cargar `GIOR_MODO_DEMO` en producción (el panel se niega a arrancar).
- **Unido a GitHub** (`tvmaty2186/Mantenimiento-Gior`, rama de producción `main`): cada cambio en `main` se publica
  solo; las otras ramas generan una vista previa. Si se desconecta: GitHub → Settings → Applications → Vercel →
  Configure → que tenga acceso a `Mantenimiento-Gior`; luego Vercel → Settings → Git → conectar el repositorio.
  Ojo: **no** unirlo a `gior-videos` (es el repositorio de los videos).
- Hobby es para uso no comercial: cuando se use en los locales de verdad, pasar a Pro.

### Datos del proyecto Expo (app de técnicos)
- **Proyecto:** `@maty2186/gior-tecnicos` · **ID:** `8e514392-dd1d-49fd-ab74-6a15bfd90c51` (en `apps/mobile/app.json`,
  `extra.eas.projectId`) · Paquete Android: `ar.gior.tecnicos` · Plan gratis (los builds esperan en cola, 20–30 min).
- **Unido a GitHub** con carpeta base `apps/mobile`: los builds se disparan desde la rama `main`.
- **Perfiles** (`apps/mobile/eas.json`): `preview` = APK de instalación directa (canal `preview`); `production` =
  paquete para Google Play (canal `production`). Ambos traen la URL y la clave **pública** de Supabase.
- **Firma del APK (keystore):** la generó y la guarda Expo (Credentials → Android). No se pierde ni se baja.
- **Actualizaciones (EAS Update, ADR 064):** `runtimeVersion` = versión de la app; URL `https://u.expo.dev/<id>`.
  Lo que no toca código nativo llega solo con `eas update --channel preview` (o `production`); si se agrega un
  paquete nativo, subir `version` en `app.json` y armar APK nuevo.
  Comando que usa Claude (desde `apps/mobile`, con la llave de Expo del entorno):
  `EXPO_TOKEN=proxy-injected EXPO_PUBLIC_SUPABASE_URL=… EXPO_PUBLIC_SUPABASE_ANON_KEY=… npx eas-cli update --channel preview --environment preview --platform android --message "…" --non-interactive`
  Si esa llave no está en el entorno: correr el workflow `actualizar-preview.yml` con el conector de Expo
  (`workflow_run` con el SHA exacto del commit). Usa `image: latest` porque la imagen por defecto trae Node 18 y pnpm 8.
  Última: 31/12/2026, desde `main` (`1198425`, **OT más simple**, ADR 191), con `eas-cli` (grupo `968959fc`). Antes: 31/12/2026, desde `main` (`010fc68`, **tus locales primero y unidad como lista**, ADR 189), con `eas-cli` (grupo `0963e5c9`). Antes: 31/12/2026, desde `main` (`e054608`, **botones de Android y teclado**, ADR 188), con `eas-cli` (grupo `5f2385a9`). Antes: 30/12/2026 (19:35), desde `main` (`4e43343`, **oficina y auditoría técnica**, ADR 183 y 186), con `eas-cli` y la llave de Expo guardada en el entorno (no gasta minutos del plan; el workflow quedó sin minutos hasta el 01/01/2027). Antes: 30/12/2026 (10:29), `88a11cb` (**app más fácil y avisos**, ADR 180 y 182). Antes: 30/12/2026 (08:27), `9013708` (**aviso de copias**, ADR 178). Antes: 30/12/2026 (07:51), `2076427` (**Volver a mandar**, ADR 177). Antes: 29/12/2026 (15:59), desde `main` (`ecd68eb`, **documentación del vehículo**, ADR 174). Antes: 29/12/2026 (13:52), `b1ae939` (**listas con Buscar**, ADR 171). Antes: 29/12/2026 (13:36), `33e1556` (**tareas para tildar**, ADR 170). Antes: 29/12/2026 (13:20), desde `main` (`aa807bf`, **pedidos y entregas en una pantalla**, ADR 169). Antes: 29/12/2026 (12:14), workflow corrido por Claude desde `main` (`8e8a795`, **observaciones al pedir desde la app y al firmar**, ADR 167). Antes: 29/12/2026 (11:50), `7a13758` (**observaciones en los pedidos**, ADR 167). Antes: 29/12/2026 (11:37), `e0d8dc0` (**proveedores y roles con nombre nuevo**, ADR 164 a 166). Antes: 22/12/2026 (15:53), `9008a64` (**sin videos y fotos más livianas**, ADR 153). Antes: 22/12/2026 (07:47), `93fe792` (seguimiento por técnico, ADR 152). Antes: 21/12/2026 (19:18), `24cef25` (solicitud unida a la tarea, ADR 151). Antes: 21/12/2026 (17:22), `d191abe` (materiales y solicitudes en el informe diario, ADR 150). Antes: 21/12/2026 (17:02), `7e15709` (OT en una pantalla, ADR 149). Antes: 21/12/2026, `339a44f` (publicar turnos e id del celular, ADR 147 y 148). Antes: 21/12/2026 (13:29), `271de27` (llegadas automáticas y Almanaque). Antes: 21/12/2026 (12:01), `539e71d` (**Informe diario**). Antes: 19/12/2026 (11:48), `4a71cef` (campo **Usuario o mail**). Antes: 19/12, la corrió Matías desde expo.dev (arreglo del checklist).
  (las dos `EXPO_PUBLIC_*` son las públicas de `eas.json`; sin ellas la app queda "no configurada"). Primera
  actualización: 2026-12-07, "Sin textos de ayuda que no ayudan".
  **Otra forma (desde 2026-12-13):** el workflow `apps/mobile/.eas/workflows/actualizar-preview.yml` hace lo mismo
  en los servidores de Expo; se corre desde expo.dev (*Workflows* → *Run*, rama `main`) o con el conector de Expo.
- **Variables de EAS:** `GOOGLE_SERVICES_JSON` (archivo, secreto, preview y production) → la toma `app.config.ts`.
- **Credenciales de EAS:** clave FCM V1 de la cuenta de servicio `firebase-adminsdk-fbsvc@gior-tecnicos.iam.gserviceaccount.com`.
- Primer APK: build `c2be1d68-71cb-4861-8780-6ca5b9c6d8d5` (2026-12-07). Ver builds en *Builds* del proyecto.

### Datos del proyecto Firebase (solo para los avisos push)
- **Proyecto:** `gior-tecnicos` (número `976038292206`) · **App Android:** `ar.gior.tecnicos`
  (`1:976038292206:android:75a0f1af2bab5b1525e1ff`). No se usa nada más de Firebase (ni base ni login).
- Recorrido de un aviso: la base crea la notificación → tarea `gior-push` (pg_cron cada minuto, pg_net) la manda al
  servicio de Expo → Expo la entrega por Firebase (FCM) al celular (ADR 061).
- Si hay que rehacer la clave: Firebase → Configuración del proyecto → Cuentas de servicio → Generar nueva clave
  privada, y subirla en Expo → Credentials → Android → FCM V1 (o pedírselo a Claude con una llave de Google).

### Tareas programadas en la base (pg_cron, Supabase)
| Tarea | Cuándo (UTC) | Qué hace |
|---|---|---|
| `gior-inmediatas` | cada 5 min | Despacho de OTs y tickets (ADR 029) |
| `gior-push` | cada minuto | Manda los avisos push al celular (ADR 061) |
| `gior-ot-preventivas` | 9:05 | Crea las OTs de los planes preventivos |
| `gior-vencimientos` | 11:17 | Avisos de documentos por vencer (ADR 030) |
| `gior-prestamos` | minuto 23 de cada hora | Préstamos de herramientas vencidos (ADR 036) |
| `gior-auditorias` | minuto 41 de cada hora | Auditorías de herramientas (ADR 041) |
| `gior-purgar-ubicaciones` | 7:17 | Borra posiciones GPS de más de 15 días (ADR 047) |
| `gior-limpiar-registro` | 6:41 | Borra el registro de estas tareas de más de 14 días (ADR 186) |
| `gior-purgar-errores` | 6:29 | Borra casos de errores de más de 90 días (ADR 064) |
| `gior-presencia` | cada minuto | Confirma llegadas y salidas a locales por GPS y cierra las visitas sin ubicación en 45 min (ADR 145) |

### 2.1 Cómo se construye: Claude Code y sus conexiones
Todo el código, las pruebas, la base y las publicaciones los hace **Claude Code** en una sesión en la nube
(https://claude.ai/code), con el repositorio clonado. El dueño da las indicaciones desde el chat (también desde el
celular). Lo que Claude usa:

| Herramienta | Para qué | Cómo se conectó |
|---|---|---|
| GitHub (`gh` y git) | Código, ramas, unir a `main`, issues de errores | App de Claude en GitHub, repositorio `tvmaty2186/Mantenimiento-Gior` |
| Supabase | Aplicar migraciones y consultar producción (`scripts/produccion/*.py`) | Conector de Supabase + llave guardada en el entorno para `api.supabase.com` |
| Vercel | Ver que el panel quede publicado (READY) | Llave guardada en el entorno para `api.vercel.com` |
| Expo | Armar APK (conector de Expo) y, con `eas-cli`, variables y credenciales | Conector de Expo + llave (token de Expo, nombre `Claude`) guardada para `api.expo.dev` |
| Google / Firebase | Crear la app Android en Firebase y la clave FCM | Token de 1 hora del **OAuth Playground** (https://developers.google.com/oauthplayground, scopes `cloud-platform` y `firebase`) guardado para `firebase.googleapis.com` e `iam.googleapis.com`. Vence solo: para repetir, sacar uno nuevo igual |
| PostgreSQL 16 + pgTAP (en el contenedor) | `pnpm test:db` antes de tocar producción | Viene en el contenedor |
| Chromium + Playwright | Pruebas de pantallas y diseño | Desde 2026-12-13 el contenedor de Claude no deja bajar el navegador: esas pruebas corren en GitHub Actions (CI) en cada envío |

**Cómo se dan las llaves sin pasarlas por el chat:** Claude muestra un formulario seguro ("credencial de red") y la
llave queda guardada en el **entorno** de Claude Code (claude.ai/code → entorno "Predeterminado" → secretos de red).
Claude nunca ve el valor: la red se lo agrega a cada pedido. Para cambiar o borrar una: configuración del entorno.

**Si algo pide una cuenta del dueño** (Google, Firebase, Expo…) Claude no lo limita: pide una llave por el
formulario seguro, o desde la compu se puede usar la extensión **Claude in Chrome** (https://claude.ai/chrome) para
que Claude maneje el navegador con las cuentas abiertas. Desde el celular no hay extensión.

### 2.2 Cómo se creó la app de técnicos (paso a paso, 2026-12-06/07)
1. Código en `apps/mobile` con Expo SDK 58 y Expo Router (ADR 054 a 063); se prueba con `npx expo export`.
2. `eas.json` con perfiles `preview` y `production`.
3. El dueño creó el proyecto en expo.dev (`gior-tecnicos`) y lo unió a GitHub con carpeta `apps/mobile`.
4. Claude puso el `projectId` y la URL de actualizaciones en `app.json` y disparó el build `preview` con el conector
   de Expo → APK descargable (link en *Builds*; instalar permitiendo "fuentes desconocidas").
5. Avisos push: el dueño guardó un token de Expo y uno de Google (OAuth Playground). Con eso Claude agregó la app
   Android al proyecto de Firebase `gior-tecnicos`, subió `google-services.json` como variable `GOOGLE_SERVICES_JSON`,
   creó la clave FCM V1 y la cargó en las credenciales de Expo, y armó un APK nuevo.
6. De ahí en más: arreglos con `eas update` (llegan solos); APK nuevo solo si cambia algo nativo.
7. **Enlace fijo para bajar la APK (ADR 123):** `https://mantenimiento-gior.vercel.app/app`. Lleva a la última versión
   de GitHub que tenga el archivo `gior-tecnicos.apk`; si no hay ninguna, al archivo de Expo de
   `apps/web/src/lib/enlaces.ts` (`APK_EXPO`, vence a los 14 días). Para publicar una APK en GitHub (lo hace el dueño:
   Claude no puede crear versiones): GitHub › repositorio › *Releases* › *Draft a new release* › etiqueta `app-1.1.0`
   › adjuntar el APK renombrado **gior-tecnicos.apk** › *Publish release*. Cada APK nueva: una versión nueva igual.

### 2.3 Proceso de trabajo y cómo replicar el proyecto (para dentro de años)
**Resumen en una línea:** la base de datos es **PostgreSQL en Supabase** (proyecto "mantenimiento gior", región
us-east-1, Postgres 17); el panel web está publicado en **Vercel** (mantenimiento-gior.vercel.app); la app de
técnicos se compila con **Expo / EAS** (APK Android) y los avisos push salen por **Firebase**. El código vive en
**GitHub**. Todo lo programa **Claude Code** en la nube.

**Cómo se trabaja (proceso productivo):**
1. El dueño pide algo por el chat (texto o voz). Claude lee esta bitácora, `CLAUDE.md` y los docs.
2. Claude programa en el repositorio clonado y prueba en su computadora de la nube: `pnpm typecheck`, `pnpm test`
   (unitarias), `bash scripts/test-db.sh` (base y seguridad con pgTAP) y `GIOR_MODO_DEMO=1 pnpm --filter @gior/web build`.
3. Las pruebas de pantallas (Playwright) corren en **GitHub Actions** en cada envío.
4. Lo probado se une a `main`. **Unir a `main` publica solo**: Vercel arma el panel y la CI aplica las
   migraciones nuevas a Supabase. Por eso lo que trae migraciones se deja en una rama hasta revisarlo.
5. La app del celular se publica con EAS Update (cambios de JavaScript) o un APK nuevo (cambios nativos).
6. Cada cambio deja: un ADR en `docs/decisiones/` si es una decisión, la ficha del manual y `NOVEDADES.md` si cambia
   la pantalla, y una línea en el historial de esta bitácora.

**Para replicarlo desde cero:**
1. Clonar `https://github.com/tvmaty2186/Mantenimiento-Gior` e instalar Node 22 y pnpm (`corepack enable`), luego
   `pnpm install`.
2. Probar sin cuentas: `GIOR_MODO_DEMO=1 pnpm --filter @gior/web dev` (datos de ejemplo, usuarios `@demo.gior`,
   contraseña `demo1234`).
3. Base nueva: crear un proyecto en Supabase y aplicar `supabase/migrations/` en orden (`supabase db push`). Las
   tareas automáticas (pg_cron) y el bucket de archivos vienen en las migraciones. Ver `docs/12-puesta-en-marcha.md`.
4. Panel: crear un proyecto en Vercel desde el repositorio, carpeta `apps/web`, con las variables de
   `docs/12-puesta-en-marcha.md` (dirección y llave pública de Supabase; las llaves no se escriben acá).
5. App: `apps/mobile` con Expo; `eas build -p android --profile preview` arma el APK. Para push, un proyecto de
   Firebase con la app Android y la clave FCM V1 cargada en Expo (§2, Firebase).
6. Si un servicio deja de existir: la base es PostgreSQL estándar (se puede llevar a cualquier Postgres con
   `pg_dump`), el panel es Next.js (corre en cualquier servidor Node) y la app es React Native.

## 3. Lenguajes y herramientas

| Capa | Tecnología |
|------|------------|
| Lenguaje | **TypeScript** (estricto) en todo el código; **SQL** (PostgreSQL) en la base |
| Panel web | **Next.js 16** (App Router, componentes de servidor), **React 19** |
| Estilos | **Tailwind CSS v4**, tipografía Atkinson Hyperlegible Next, íconos lucide-react |
| Validación | **zod 4** (mismas reglas en panel, app y servidor; ADR 120) |
| Base de datos | **PostgreSQL** en **Supabase** (Auth, API, RLS) |
| Conexión a la base | `@supabase/supabase-js` + `@supabase/ssr` (sesión en cookies) |
| Mapas | **Leaflet** + OpenStreetMap |
| Excel | `read-excel-file` / `write-excel-file` (importar y exportar) |
| QR | `qrcode` (etiquetas de equipos) |
| Monorepo | **pnpm** (workspaces) + **Turborepo** · Node.js 22 |
| Pruebas | **vitest** (unitarias), **pgTAP** (base de datos y seguridad), **Playwright** + **axe** (pantallas, diseño y accesibilidad) |
| CI | **GitHub Actions** (`.github/workflows/ci.yml`) |
| App móvil | **Expo SDK 58 / React Native + Expo Router** (ADR 004 y 054), en `apps/mobile` |
| App: paquetes clave | `expo-updates` (actualizaciones), `expo-notifications` (push), `expo-location`, `expo-camera`, `expo-image-picker`, `expo-sqlite` (guardado local sin señal), `expo-device` |
| Compilar la app | **EAS Build** (APK en la nube de Expo) y **EAS Update** (actualizaciones), con `eas-cli` |
| Avisos push | Servicio de push de **Expo** + **Firebase Cloud Messaging (FCM V1)**; desde la base con **pg_net** |
| Tareas automáticas | **pg_cron** en Supabase (ver tabla de tareas en §2) |
| Errores | Tabla `errores_grupos` + script `scripts/produccion/errores_a_github.py` → GitHub Issues (ADR 064) |
| Scripts de producción | **Python 3** (`scripts/produccion/`), sin claves adentro |

## 4. Estructura del repositorio
```
apps/web            Panel (Next.js). Pantallas en src/app/admin/*, login en src/app/ingresar
  src/lib/datos     Acceso a datos: interfaz Repositorio con 2 versiones:
                      supabase.ts (real) y demo.ts (datos de prueba en memoria)
  e2e/              Pruebas Playwright (flujos + controles de diseño en todos los anchos)
apps/mobile         App de técnicos (Expo). Pantallas en src/app, conexión en src/lib (ADR 054)
scripts/produccion  Aplicar migraciones y consultar la base de producción (sin claves adentro)
packages/shared     Reglas compartidas: permisos.ts (catálogo), formularios.ts, ubicacion.ts, validaciones
packages/ui         Sistema de diseño (Boton, Campo, TablaDatos...) y TODOS los textos (src/textos/es-AR.ts)
supabase/migrations Cambios de la base, en orden (única forma de cambiarla)
supabase/tests      Pruebas pgTAP (database/) y entorno mínimo para correrlas sin Supabase (stub/)
docs/               Documento de ingeniería (01 a 13), decisiones (decisiones/ADR 001 a 056) y manual (manual/)
.github/workflows   ci.yml (pruebas en cada cambio) y publicar-base.yml (aplicar migraciones a Supabase)
CLAUDE.md           Reglas obligatorias para trabajar en el proyecto (también para Claude Code)
```

## 5. Arquitectura (en pocas palabras)
- El **panel** corre en Vercel. Las pantallas se arman en el servidor y leen/escriben la base con la sesión
  de la persona (nunca con la clave `service_role`).
- **La seguridad está en la base**, no en las pantallas: todas las tablas tienen **RLS** (Row Level Security) y las
  políticas usan la función `privado.tiene_permiso(permiso, empresa, local)`. Si alguien saltea el panel, igual no ve
  nada que no le corresponda (ADR 002 y 003).
- **Evidencias inmutables** (auditoría, eventos, firmas, entregas, ubicaciones, movimientos de stock): solo se
  agregan, nunca se editan ni se borran (ADR 006).
- **Auditoría**: cada tabla tiene un trigger que anota quién cambió qué y cuándo.
- **Bandeja de salida de eventos** (ADR 008): los cambios importantes dejan un evento para procesos aparte (por
  ejemplo, el envío de push a la app).
- **Modo demo** (ADR 011): el panel puede funcionar sin Supabase con datos de prueba en memoria. Solo para desarrollo.

## 6. Base de datos, roles y permisos
- **71 tablas** en `public`, todas con RLS. Funciones internas en el esquema `privado`.
- Historial de migraciones aplicadas: tabla `supabase_migrations.schema_migrations` (17 al 2026-12-05).
- **Superadministrador** (`usuarios.es_superadmin`): ve todas las empresas y crea empresas. Se marca una sola vez con SQL:
  ```sql
  update public.usuarios set es_superadmin = true
  where id = (select id from auth.users where email = 'EMAIL-DE-LA-PERSONA');
  ```
- **Roles configurables** por empresa desde el panel (Configuración → Roles), con alcance: toda la empresa,
  solo los locales asignados o solo lo propio. Plantillas que trae cada empresa nueva:
  Administrador, Coordinador, Técnico, Encargado de local, Pañol / Suministro, Compras, Solo lectura.
- **Catálogo de 55 permisos** (`packages/shared/src/permisos.ts`), por módulo: locales, equipos, usuarios, roles,
  formularios, órdenes, planes, tickets, agenda, técnicos (incluye `tecnicos.consultar_ubicacion`), visitas, turnos,
  solicitudes, stock, artículos, herramientas, entregas, documentos, reportes, auditoría, configuración.
- Protecciones: no se puede quitar el último administrador ni darse permisos de más (prueba pgTAP 004).

## 7. Cómo se hacen las cosas más comunes

**Crear una empresa:** en el panel, como superadministrador, **Configuración → Empresas → Nueva empresa**
(nombre, CUIT opcional y email del primer administrador, que recibe el mail de invitación). ADR 034.

**Agregar una persona:** en el panel, **Configuración → Usuarios → Invitar** (email, rol y locales). Le llega un
mail de Supabase que la lleva a `/bienvenida` para elegir su contraseña (ADR 032). Si no llega: "Reenviar mail"
en su ficha. El mail lo manda la Edge Function `invitar` (Supabase → Edge Functions).

**Publicar la Edge Function `invitar`** (después de cambiar `supabase/functions/invitar/index.ts`):
`supabase functions deploy invitar --project-ref mzzpqkwwnkpaykokwikq`, o la API de gestión
(`POST /v1/projects/{ref}/functions/deploy?slug=invitar`). La clave de servicio la pone Supabase sola.

**Cambiar la base:** crear una migración NUEVA en `supabase/migrations/<fecha>_<nombre>.sql` (nunca editar una
publicada), con su prueba pgTAP. Para aplicarla en Supabase:
- con el flujo **GitHub → Actions → Publicar base de datos** (requiere los secretos `SUPABASE_ACCESS_TOKEN`,
  `SUPABASE_PROJECT_REF`, `SUPABASE_DB_PASSWORD` ), o
- con la Supabase CLI: `supabase link --project-ref mzzpqkwwnkpaykokwikq` y `supabase db push`.
- con el script del repo (lo que se viene usando): `python3 scripts/produccion/aplicar_migraciones.py` desde la raíz.
  Usa la API de gestión de Supabase; la clave sale de `SUPABASE_ACCESS_TOKEN` o, en Claude Code en la nube, de la
  credencial guardada en el entorno para `api.supabase.com` (nunca se escribe en el chat ni en el repo).
  Consultas sueltas: `echo "select …;" | python3 scripts/produccion/consulta.py` (entra como dueño: saltea RLS).
  **Orden:** pruebas de la base en verde → aplicar la migración → unir a `main` (Vercel publica el panel solo).

**Publicar el panel a mano** (solo si hace falta sin pasar por `main`), desde una copia limpia del código:
```bash
git archive HEAD | tar -x -C /tmp/gior && cd /tmp/gior
vercel link --project mantenimiento-gior   # o copiar .vercel/project.json
vercel deploy --prod
```

**Probar en la compu:** `pnpm install`, `pnpm typecheck`, `pnpm test`, `pnpm test:db` (necesita PostgreSQL 16 + pgTAP).
Panel sin Supabase: `GIOR_MODO_DEMO=1 pnpm --filter @gior/web build` y `... start`; usuarios `admin@demo.gior`,
`coordinador@demo.gior`, `tecnico@demo.gior`, `tecnico2@demo.gior`, `encargado@demo.gior`, contraseña `demo1234`.
Pantallas: `pnpm --filter @gior/web e2e`.

**Probar la app de técnicos** (`apps/mobile`, ADR 054): copiar `apps/mobile/.env.example` como `apps/mobile/.env`
con la URL del proyecto y la clave **pública** (anon/publishable) de Supabase (Settings → API). Luego, dentro de
`apps/mobile`: `npx expo start` y abrir con Expo Go en el celular, o `npx expo start --web`. Revisar:
`pnpm --filter @gior/mobile typecheck` y `... test`. Para el APK interno: cuenta Expo (`maty2186`) con
`eas build -p android --profile preview` (las dos variables `EXPO_PUBLIC_*` se cargan en EAS → Environment variables).

**Si algo falla en producción:** Vercel → proyecto → Logs (errores del panel); Supabase → Logs (base y Auth);
Supabase → Table Editor / SQL Editor para mirar datos (cuidado: el SQL Editor entra como dueño y saltea RLS).

## 8. Reglas de trabajo (resumen de CLAUDE.md)
1. Toda tabla nueva: `empresa_id`, RLS, políticas con `privado.tiene_permiso`, auditoría y prueba de aislamiento.
2. Permisos nuevos en `permisos.ts` + migración generada (`pnpm --filter @gior/shared gen:sql-permisos`).
3. Nunca desactivar RLS, usar `service_role` en el cliente, editar migraciones publicadas ni borrar pruebas.
4. Textos en español rioplatense (voseo), cortos. Contraseñas siempre con botón para verlas.
5. Pantallas: botones en una línea, nada encimado, todo el ancho, tablas estilo Excel (doc 11).
6. Cada decisión nueva: un ADR y actualizar `docs/` en el mismo cambio.
7. Ramas separadas y CI como árbitro (doc 09 §8).

## 9. Qué está hecho, qué se decidió y qué sigue (al 2026-12-15)
**Hecho (panel + base, publicado):** empresas (alta por el superadministrador, ADR 034), locales con ubicación y QR,
equipos y etiquetas QR, áreas, roles y permisos, constructor de formularios, órdenes de trabajo, tickets, agenda,
técnicos con especialidades y turnos, planes preventivos automáticos, tablero de indicadores, documentos con
vencimiento, conformidad firmada, exportar/importar Excel, stock y movimientos, seguimiento GPS en horario laboral,
sitios, entregas a técnicos con aviso al llegar, avisos (campanita), mapa con "Buscar técnico cerca", despacho de OTs
y tickets (ADR 029), "Mis avisos" (ADR 030), usuarios e invitaciones por mail (ADR 032), solicitudes de ropa, EPP,
herramientas, repuestos y compras (ADR 035), herramientas con código, préstamos con firma y "Qué tiene cada técnico"
(ADR 036), archivos en Storage (ADR 038), marca del sistema, empresas y locales (ADR 039 y 040), auditorías de
herramientas con foto, GPS y revisión del pañol (ADR 041), historial de cambios (ADR 042), fotos y archivos en tickets y OTs (ADR 043), "Mi empresa" (ADR 044), informe de trabajo de la OT en PDF (ADR 045), diferencias de auditorías (ADR 046), GPS cada 2 minutos y 15 días guardado (ADR 047), tipo de auditoría automático (ADR 048), reportes de gerencia por local y por técnico (ADR 049), listas grandes sin el corte de 1000 filas (ADR 050), formularios con "para qué se usa", sugerencias y "dónde se usa" (ADR 051), plan en varios locales (ADR 052), comprobante de entrega y ticket en PDF (ADR 053), app de técnicos: ingreso, términos y mis OTs (ADR 054), formularios en la app con fotos, firma, GPS y QR (ADR 055), GPS sin repetir el mismo lugar (ADR 056), Inicio ordenado de lo general a lo particular (ADR 057) y luego con lo diario más Configuración (ADR 059), listas desplegables con "+ Crear" y Sugeridos / Otros en todas las planillas del panel (ADR 058), sello de ubicación en las acciones de la OT y seguimiento desde la app (ADR 060), avisos push en la app (ADR 061), trabajo sin señal en la app (ADR 062), auditorías de herramientas en la app (ADR 063), portal del encargado **Mi local** para el celular (ADR 068), app de técnicos con pedir materiales, A mi cargo y Cómo llegar (ADR 069), calendario preventivo del año (ADR 070), control de visitas (ADR 071), reposición de ropa y EPP y avisos diarios de atrasos y planes desde la fecha realizada (ADR 072, 074 y 075), OT correctiva desde las fallas de un formulario (ADR 073), repuestos usados en cada OT y por local (ADR 076), hoja de etiquetas QR por local (ADR 077), aviso de herramientas a cargo al desactivar (ADR 078), agenda con arrastrar y soltar (ADR 079), importar artículos de stock desde Excel (ADR 080), etiquetas QR de herramientas (ADR 081), fechas siempre dd/mm/aaaa y hora de 24 h en panel y app (ADR 082), entregas en mano con confirmación y firma del técnico en la app, y control de stock opcional por empresa (ADR 083: sin control, el menú dice Artículos), botón Volver y barra de arriba en todas las pantallas del panel y la app (ADR 084), marca, localidad, razón social y CUIT de cada local (ADR 085), "+ Nuevo …" en todas las listas de cosas que se pueden crear (ADR 086), ubicación de los locales buscada sola por la dirección (ADR 087; los 65 locales del grupo ya están en el mapa, provisorios), todo el personal por rol, supervisor regional y administrativo, y personal de cada local (ADR 088; en producción quedaron cargadas 20 especialidades: Albañilería, Pintura, Durlock, Herrería, Carpintería, Cerrajería, Vidriería, Electricidad, Electrónica, Plomería, Destapaciones, Gas, Refrigeración, Aire acondicionado, Campanas y extracción, Equipos gastronómicos, Mecánica, Techos e impermeabilización, Seguridad contra incendio y Tareas generales), mapa de seguimiento con técnicos arriba, filtros y locales que piden asistencia o tienen tareas (ADR 089), ubicación del técnico cada 2 minutos con la app cerrada (ADR 090, app 1.1.0: necesita APK nuevo), editar y eliminar desde las listas y tablas (ADR 091), planilla mensual de turnos con fichas de color (ADR 092: `/admin/turnos` es la planilla del mes; la semana quedó en `/admin/turnos/semana`; migración `20261214000300_fichas_turno.sql`), legajo de cada persona con invitación por mail o WhatsApp e ingreso con nombre de usuario (ADR 093: migración `20261214000400_legajos.sql` y Edge Function `invitar` nueva); el 15/12 se sacaron del legajo los datos personales sensibles (migración `20261215000100_legajo_sin_datos_personales.sql`), llegué / me fui en la app con llegadas y salidas en Control de visitas (ADR 094, migración `20261215000200_visitas_local.sql`), ubicación en vivo: el panel le pide la ubicación al celular del técnico (ADR 095, migración `20261215000300_pedidos_ubicacion.sql`), solicitudes v2: tipos y áreas configurables con integrantes, aprobación opcional por tipo, reserva de stock al llegar al pañol, descuento al entregar (para retirar o en mano), pasar a otra área y fotos (ADR 096, migración `20261215000400_solicitudes_v2.sql`), entregar herramientas con código desde una solicitud con firma (ADR 097, migración `20261215000500_herramientas_desde_solicitud.sql`), fotos, archivos y firma de formularios también desde el panel, todo en Storage, y fotos visibles en las respuestas (ADR 098), agente de IA para tickets: sugerencia de especialidad, urgencia, técnico y respuesta que aplica una persona (ADR 099, migración `20261215000600_agente_ia.sql`; necesita `ANTHROPIC_API_KEY` en Vercel), ingreso con nombre de usuario que pide la contraseña y corta tras varios intentos, sin mostrar el mail (ADR 102, migración `20261215000700_ingreso_con_usuario.sql`).

**Decidido no hacer:** doble verificación al entrar (ADR 033). Editar el link (dominio) desde el panel: es riesgoso
(Vercel, Supabase Auth y los mails dependen de él) y se configura una sola vez cuando haya dominio propio.

**Decidido con el dueño (falta hacerlo):**
- Foto solo con cámara en las auditorías: se garantiza en la app (en la web del celular no se puede forzar).

**Sigue, en este orden:**
1. ~~Archivos y fotos en Supabase Storage~~ (hecho, ADR 038: documentos). Falta sumar fotos de OTs, tickets y formularios.
2. ~~Marca: sistema, empresas y locales~~ (hecho, ADR 039 y 040).
3. ~~Auditorías de herramientas~~ (hecho, ADR 041, web para el celular).
4. App de técnicos (Expo): ~~ingreso, términos y mis OTs~~ (ADR 054), ~~formularios con fotos, firma, GPS y QR~~ (ADR 055). ~~GPS obligatorio y envío de posición~~ (ADR 060, con la app abierta), ~~avisos push~~ (ADR 061), ~~sin señal~~ (ADR 062), ~~auditorías~~ (ADR 063). ~~check-in/out~~ (ADR 094), ~~seguimiento en segundo plano y el APK~~ (ADR 090).
5. ~~Reportes en PDF y Excel por local y técnico~~ (hecho, ADR 049); ~~comprobantes de entregas, herramientas y tickets en PDF~~ (ADR 053).
6. Agente de IA (al final).

**Listas desplegables (ADR 058), lo que falta:** ~~técnico y asignación de OT~~, ~~Nueva OT, Nuevo ticket y Nuevo
plan con "Guardar y volver"~~, ~~el resto de las planillas (documento, entrega, stock, herramientas, solicitud, turno,
usuario)~~; ~~sacar de Inicio lo que se carga "de pasada" y dejarlo en su pantalla madre y en Configuración~~ (ADR 059).

**Pendientes de las revisiones del 2026-12-06** (`docs/revisiones/`: UX, diseño y usuario inexperto; lo ya corregido
está tachado en cada informe o anotado en los ADR 058 y 059):
1. ~~Asignar técnico **al crear** la OT~~ (hecho: lista Técnicos en Nueva OT).
2. ~~Fechas: los campos de fecha siguen el idioma del navegador (en uno en inglés se ven mm/dd y AM/PM)~~ (hecho, ADR 082: siempre dd/mm/aaaa y 24 h); ~~Reportes
   ignora sin aviso una fecha mal escrita y le falta "Este mes"~~ (hecho).
3. ~~Solicitudes: mostrar la unidad del artículo al cargar la cantidad~~ (hecho, también en entregas); ~~falta el stock~~ (hecho: "En stock: N" en la lista, para quien ve el stock).
4. ~~Dar de alta personas desde Técnicos~~ (botón "Sumar persona"); ~~falta desde la ficha del local (encargado)~~ (hecho: "Sumar encargado").
5. ~~Mismo nombre para lo mismo: Prestar/Entregar, Atención/Urgencia/Prioridad~~ (hecho: "Prestar o asignar", "Cuándo se atiende"); errores que digan el porqué concreto
   (~~con qué turno se pisa~~, hecho).
6. ~~Menú de arriba con el mismo orden y grupos que Inicio y Configuración~~ (hecho: grupo Materiales, "Ver todo").
7. ~~"+ Nuevo sitio" en las listas de sitios~~ (hecho, en "Dónde retira"); ~~en Cargar turno, sugerir técnicos primero~~ (hecho).
8. ~~Lo buscado pasa al nombre en "+ Nueva especialidad"~~ (hecho); ~~aviso "Guardaste el equipo" al volver~~ (hecho).
9. ~~`Selector` común con la misma flecha que el desplegable~~ (hecho); ~~el buscador del desplegable anunciado como
   "Buscar en <campo>"~~ (hecho).
10. ~~Auditorías: etiquetas que no se contradigan ("Perdida" + "Bien") y orden estable al revisar~~ (hecho); ~~mapa del
    seguimiento con referencias legibles~~ (hecho: leyenda arriba y nombre con tipo al pasar el mouse).

**Plan pedido por el dueño el 15/12 ("Dale hace todo"), en este orden:** 1. ~~llegué / me fui~~ (ADR 094);
2. ~~ubicación en vivo~~ (ADR 095); 3. ~~solicitudes v2~~ (ADR 096); 4. ~~entregar
herramientas desde una solicitud~~ (ADR 097); 5. ~~revisar que todas las fotos de formularios queden en Storage~~ (ADR 098); 6. agente de IA.

**Otros pendientes:** ~~solicitudes v2~~ (hecho, ADR 096; falta elegir tipo y subir fotos desde la app);
herramientas: ~~etiqueta QR imprimible~~ (hecho, ADR 081), ~~entregar herramientas desde una solicitud~~ (hecho, ADR 097), vencimiento y reposición de EPP,
~~aviso al desactivar un técnico que tiene cosas a cargo~~ (hecho, ADR 078).

**El dueño decidió (2026-12-07):** por ahora no correo propio (SMTP; las invitaciones van por WhatsApp) ni plan Pro de Supabase; no quiere dominio propio ni cuenta de Apple (la app es solo Android).

**Solo lo puede hacer el dueño:** correo propio (SMTP, ej. Resend) para que los mails no caigan en spam y no haya
límite de envíos; plan Pro de Supabase para copias de seguridad diarias; dominio propio (opcional); cuenta de
desarrollador de Apple (solo para publicar en iPhone).

## 10. Para seguir desde otro chat (al 2026-12-31)
**OT más simple (31/12, ADR 191):** firma del local igual en app, panel y portal (nombre, conforme, comentario, firma; sin cargo ni calificación). Sin sección Comentarios en la OT (panel y app; `ot_comentarios` queda sin uso). En la app, sin Datos de la OT ni Técnicos asignados; Fotos y archivos solo para ver. Sin migraciones. App por EAS.
**Sin revisión de informes (31/12, ADR 190):** se sacó del panel todo lo de "Marcar revisado" (Inicio, Informes diarios, informe del técnico, Repositorio). La tabla `revisiones_informe` queda sin uso en la base. También se sacó el cuadro **Días con actividad** del informe del técnico.
**Informe diario, tus locales primero (31/12, ADR 189):** `localesParaElegir` en `utils/visitas.ts`; el informe carga `misLocales` y muestra esos locales bajo **Tus locales**; al buscar, todos. La caché de locales de la empresa pasó a `localesEmpresa.` (chocaba con Mis locales). **Unidad como lista** (`SelectorUnidad`) en materiales usados, cierre de OT y pedir; 35 unidades en `@gior/shared`; migración `20261231001000_unidad_en_pedido.sql` (el pedido guarda la unidad elegida; prueba 112). Por EAS.
**App: botones de Android y teclado (31/12, ADR 188):** `lib/teclado.ts` (`useTeclado`, `avisarCampoEnfocado` desde `Campo`), `utils/teclado.ts` con prueba; `Pantalla` y `HojaInferior` dejan lugar al teclado y bajan hasta el campo; las cinco listas sin `Pantalla` suman `insets.bottom`; los Modal con `navigationBarTranslucent`. Por EAS, sin APK nuevo. Falta probarlo en un celular real.
**Resto de la auditoría técnica (30/12, ADR 186):** migración `20261230007000`, prueba 111. Las pantallas piden con `FiltroOrdenes`/`FiltroTickets` (`lib/pedir.ts`); política de contenido en `proxy.ts` y `lib/politica-contenido.ts` (lo que se cargue de otra dirección se suma ahí); contraseñas fáciles rechazadas (`packages/shared/src/contrasena.ts`); `pnpm lint` en CI (`eslint.config.mjs`). Órdenes y Tickets: lo cerrado, por fechas (90 días de entrada).
**Avisos de seguridad de paquetes (30/12):** los graves de `pnpm audit` (`node-forge`, `domutils`, `tinypool`) son de las herramientas de compilar y probar la app; ninguno está en el panel. Se van al subir Expo y Vitest.
**Copia de seguridad probada de punta a punta (30/12):** se bajó del Drive la copia real, se abrió con la frase y se cargó en una base vacía: mismas filas que producción en las tablas comparadas, 267 relaciones sanas, claves de acceso iguales y las 72 fotos. Repetir cada tres meses.
**Arreglos de la auditoría de diseño (30/12, ADR 180 a 184):** 99 hallazgos en cinco tandas (ramas `claude/ux-tanda*`). Unidas las tres primeras: **ADR 180** app (barra fija con el paso que sigue en la OT, franja "Sin señal · datos de las HH:MM", pedido de materiales en la cola, lo vencido primero, modo sol); queda sin hacer la fuente Atkinson y "pedir más días" en herramientas, y `crear_solicitud` no es idempotente (un pedido de la cola puede duplicarse). **ADR 181** portal en palabras simples (quién va y cuándo arriba, firmar en tarjeta). **ADR 182** avisos en tarjetas en panel y portal (`componentes/avisos/ListaAvisos.tsx`, `dibujoDeAviso` en `@gior/shared`: todo aviso nuevo del catálogo necesita ahí su color y dibujo) y un solo criterio de colores (`packages/ui/src/estados.ts`, doc 11 §3.3); migración `20261230003001` aplicada en producción, prueba 107. **ADR 185** (30/12): "Urgente para asignar", "Sin técnico disponible" y "Sin atender" ya dicen qué es el trabajo, con el local y el código abajo (migración `20261230006001`, aplicada en producción; prueba 019). **Tanda 4** (oficina, ADR 183, unida el 30/12): Inicio con lo de hoy, Tickets y OT con pestañas (abren en Pendientes), acción que sigue arriba en las fichas, encabezado más bajo con Salir en el menú de la persona, campanita con los últimos 8 avisos, turnos mes y semana coherentes y **Marcar revisado** en el informe diario (`public.revisiones_informe`, solo INSERT; migración `20261230004001` aplicada en producción, prueba 110). Lo que quedó a medias se completó en el **ADR 187** (30/12): en el celular **Filtrar y ordenar** en hoja inferior (`HojaInferior`) y **Más ▾** en el encabezado de página (opción `mas`); Seguimiento con mapa al 70 %, panel de técnicos a la izquierda, **Capas ▾** sobre todos los mapas y tramos al lado; Pedidos con "Entregar 5 m" y **Más ▾**; Reportes con barras "OT por local" en CSS. Sin migraciones. **Tanda 5** (configuración y pañol, ADR 184): abajo.
**Mostrador del pañol y oficina más directa (30/12, ADR 184, tanda 5):** `/admin/herramientas/entregar` (`Mostrador.tsx`), firma en el mostrador y **Deshacer devolución**, stock con varios renglones, importador que toma las filas buenas y deja bajar las que fallan, alta de técnico en un paso, fichas de local y equipo con pestañas (`componentes/PestanasFicha.tsx`, `?ver=`) y `TablaDatos` de a 200 filas. Funciones `entregar_herramientas`, `devolver_herramienta_firmada`, `deshacer_devolucion` y `mover_stock_varios`; migración `20261230005001` aplicada en producción el 30/12, prueba 109. La app no cambia.
**Copias de seguridad (30/12, ADR 178):** función `copia-seguridad`, migración `20261230000200`, prueba 108; programa de Google `docs/copias/Copias.gs`; abrir y recuperar en `docs/copias/README.md`. El código de conexión se crea a mano y sirve una vez. **Instaladas y comprobadas el 30/12** (primera copia en Drive con el tamaño justo); la primera automática es la madrugada del 31/12.
**Permisos rápidos (30/12, ADR 176):** migración `20261230000100`, prueba 107. Reglas de lectura con `privado.empresas_con`, `locales_con`, `ots_con` y `mis_empresas`. **Volver a mandar en la app (ADR 177):** `esPasajero` en `utils/errores.ts`, `reintentada` y `conFalla` en `utils/cola.ts`. Salieron de la auditoría técnica del 30/12; de ella quedan pendientes: copias de seguridad (el dueño elige dónde), pantallas que traen todas las OT y los tickets, limpieza del registro de tareas programadas y revisión automática de código.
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

**Cómo se trabaja con el dueño:** no hacer preguntas ni mostrar diálogos (tiene dislexia); avanzar solo con lo que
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

## 11. Historial
| Fecha | Qué se hizo |
|-------|-------------|
| 2026-12-04 | Plan, documento de ingeniería y Fase 0 (monorepo, base, permisos, login, CI). |
| 2026-12-04/05 | Módulos del panel (ADR 012 a 026). |
| 2026-12-05 | GPS, sitios, entregas y avisos (ADR 027); mapa con puntos de interés y técnicos cerca. |
| 2026-12-05 | Cuentas creadas: Supabase, Vercel, Expo (Google Play ya existía). |
| 2026-12-05 | Base publicada en Supabase (17 migraciones, pg_cron, Auth sin registro abierto). Panel publicado en Vercel (ADR 028). |
| 2026-12-05 | Primer usuario (dueño) creado y marcado superadministrador; empresa **Gior** creada con él como Administrador. |
| 2026-12-05 | Código pasado a la rama `main` (la rama de trabajo era `ccr-3d797079-lplndv`). |
| 2026-12-05 | Despacho de tareas (ADR 029): migración `20261205001800_despacho.sql` y tarea programada `gior-inmediatas` (cada 5 min). |
| 2026-12-05 | Avisos por persona (ADR 030): migración `20261205001900_avisos.sql`, tarea programada `gior-vencimientos` (todos los días 08:17). El rol Encargado ve las OTs de sus locales. |
| 2026-12-05 | Usuarios e invitaciones (ADR 032): migración `20261205002000_usuarios_invitaciones.sql`, Edge Function `invitar`, página `/bienvenida`, URL permitida en Auth. |

| 2026-12-05 | Vercel unido a GitHub (estaba unido por error a `gior-videos`): `main` se publica sola. |
| 2026-12-05 | Alta de empresas desde el panel (ADR 034): migración `20261205002100_alta_empresas.sql`. |
| 2026-12-05 | Solicitudes de ropa, EPP, herramientas, repuestos y compras (ADR 035): migración `20261205002200_solicitudes.sql`. |
| 2026-12-05 | Herramientas con código, asignaciones y préstamos (ADR 036): migración `20261205002300_herramientas.sql`, tarea programada `gior-prestamos` (cada hora, minuto 23). |
| 2026-12-05 | Herramientas: el alta pide dónde se guarda y no cómo se entrega; cambiar de lugar (ADR 037): migración `20261205002400_herramientas_lugar.sql`. |
| 2026-12-05 | Archivos en Supabase Storage (ADR 038): migración `20261205002500_archivos.sql`, bucket privado `archivos` (4 MB). Primer uso: archivos de documentos. |
| 2026-12-05 | Marca del sistema (ADR 039): migración `20261205002600_marca.sql`, bucket público `marca` (logos, 1 MB). Pantalla Configuración › Marca. |
| 2026-12-05 | Logo de empresa e imagen de local (ADR 040): migración `20261205002700_marca_empresas_locales.sql`. |
| 2026-12-05 | Decididos con el dueño: marca editable (sistema, empresa, local), auditorías de herramientas y el orden de trabajo (ver §9). |
| 2026-12-06 | Auditorías de herramientas (ADR 041): migraciones `20261206000100_catalogo_permisos.sql` (permiso `herramientas.auditar`) y `20261206000200_auditorias_herramientas.sql`, tarea programada `gior-auditorias` (cada hora, minuto 41). Pantalla Personal › Auditorías. |
| 2026-12-06 | Historial de cambios (ADR 042): pantalla Configuración › Historial, sin cambios en la base. |
| 2026-12-06 | Fotos y archivos en tickets y OTs (ADR 043): migración 20261206000300 aplicada en producción. |
| 2026-12-06 | "Mi empresa" (ADR 044): el administrador cambia el logo de su empresa. Sin cambios en la base. |
| 2026-12-06 | Informe de trabajo de la OT para imprimir o guardar como PDF (ADR 045). Sin cambios en la base. |
| 2026-12-06 | Diferencias de una auditoría de herramientas (ADR 046). Sin cambios en la base. |
| 2026-12-06 | GPS cada 2 minutos y 15 días guardado (ADR 047): migración 20261206000400 aplicada en producción, tarea diaria gior-purgar-ubicaciones (pg_cron). |
| 2026-12-06 | Tipo de auditoría automático por técnico (ADR 048): migración 20261206000500 aplicada en producción. |
| 2026-12-06 | Reportes de gerencia por local y por técnico, Excel y PDF (ADR 049). Sin migraciones. |
| 2026-12-06 | Listas grandes (ADR 050): se piden de a 1000 filas; migración 20261206000600 (índices por fecha) aplicada en producción. |
| 2026-12-06 | Formularios por uso y sugerencias (ADR 051): migración 20261206000700 aplicada en producción. |
| 2026-12-06 | Plan en varios locales o por tipo de equipo (ADR 052). Sin migraciones. |
| 2026-12-06 | Comprobante de entrega y ticket en PDF (ADR 053). Sin migraciones. |
| 2026-12-06 | App de técnicos, primera entrega (ADR 054): `apps/mobile` (Expo SDK 58) y migración `20261206000800_terminos_aceptaciones.sql`. |
| 2026-12-06 | Formularios en la app (ADR 055): migración `20261206000900_adjuntos_respuestas.sql` (los adjuntos de una respuesta tienen que ser de esa OT). |
| 2026-12-06 | GPS sin repetir el mismo lugar (ADR 056): migración `20261206001000_gps_mismo_lugar.sql` (50 m por defecto, una cada 30 min si está quieto). |
| 2026-12-06 | Inicio ordenado de lo general a lo particular (ADR 057). Sin migraciones. |
| 2026-12-06 | Listas desplegables con "+ Crear" y Sugeridos / Otros (ADR 058), piloto: ficha del técnico y asignación de OT. Sin migraciones. |
| 2026-12-06 | ADR 058, segunda entrega: Nueva OT, Nuevo ticket y Nuevo plan con "+ Nuevo local / equipo" ("Guardar y volver") y "+ Nueva especialidad". Sin migraciones. |
| 2026-12-06 | ADR 058, tercera entrega: documento, turno, entrega, movimiento de stock, herramientas, solicitud y usuario con el desplegable. Sin migraciones. |
| 2026-12-06 | Inicio con 14 botones de uso diario + Configuración; Reportes, Turnos y Auditorías dentro de su pantalla madre (ADR 059). Sin migraciones. |
| 2026-12-06 | Pendientes de las revisiones (ADR 058/059): técnicos al crear la OT, menú con grupo Materiales, "+ Nuevo sitio", "Sumar encargado", stock al pedir, atajos de Reportes, auditorías y mapa más claros, nombres parejos. Sin migraciones. |
| 2026-12-06 | ADR 060: la app guarda dónde está el técnico al iniciar, pausar y finalizar (historial de la OT con distancia al local) y manda su posición en el horario de seguimiento. Nueva OT con Equipos al lado de Local. Migración `20261206001100_sello_ubicacion_ot.sql`. |
| 2026-12-06 | ADR 061: avisos push a la app (tabla `dispositivos_push`, envío con pg_net al servicio de Expo, revisión cada minuto). Migración `20261206001200_avisos_push.sql`. |
| 2026-12-06 | ADR 062: la app trabaja sin señal (guarda lo último, cola de acciones y formularios con fotos, se manda sola e idempotente con `sincronizar_estado_ot`); el historial marca "Sin señal". Migración `20261206001300_app_sin_conexion.sql`. |
| 2026-12-06 | ADR 063: auditorías de herramientas en la app (foto solo con cámara, préstamos por confirmar). Sin migraciones. |

> Mantener esta bitácora al día: cada vez que cambie dónde está algo, una cuenta o un servicio, se anota acá.
| 2026-12-07 | ADR 064: actualizaciones automáticas y **Buscar actualizaciones** en panel y app (expo-updates), reporte de errores de panel, app y servidor (pantalla Configuración › Errores, script `errores_a_github.py` a issues de GitHub). Migración `20261207000100_reporte_errores.sql`, tarea `gior-purgar-errores`. |
| 2026-12-07 | Proyecto de Expo `@maty2186/gior-tecnicos` y primer APK interno (perfil preview). Firebase y FCM V1 configurados por API para los avisos push. |
| 2026-12-07 | Datos de prueba en producción: usuario técnico `tecnico.prueba@gior.com.ar` ("Técnico de Prueba", rol Técnico de Gior; la contraseña se le pasó al dueño por el chat), "Local de prueba" y OT-000001 "PRUEBA: revisar heladera del salón" asignada a él. Borrar o desactivar cuando se empiece a usar en serio. |
| 2026-12-07 | APK con avisos push (build `256ecd08-7fa1-4f6d-8522-7c2c651b523c`). App: menús ☰ y ⋮ (ADR 065), publicados por actualización automática. |
| 2026-12-07 | ADR 066: campanita de avisos con cantidad sin leer y **Confirmo que lo leí** en la app. Migración `20261207000200_lectura_notificaciones.sql` (constancias inmutables `notificacion_lecturas`, función `confirmar_lectura_notificacion`). Publicado por actualización automática. |
| 2026-12-07 | ADR 067: **Mi perfil** y credencial digital con foto y QR en la app; página pública `/c/<código>` en el panel. Migración `20261207000300_perfil_credencial.sql` (bucket privado `fotos-perfil`, tabla `fotos_perfil`, `membresias.credencial`). Paquete `qrcode` en la app (solo JavaScript). Arreglado el error automático #1 (canal sin versiones publicadas). |
| 2026-12-13 | ADR 068: portal del encargado `/local` (Mi local): reportar un problema en 2 pantallas con equipo (lista, QR o "no sé"), urgencia y hasta 3 fotos; Para firmar, Mis pedidos y Terminados; el QR del equipo abre el pedido. Sin migraciones. Manifiesto para agregar a la pantalla de inicio; cabecera `camera=(self)` para el lector de QR. Manual `encargados/portal.md`. |
| 2026-12-13 | ADR 069: app de técnicos con **Pedir materiales** (desde la OT o el menú), **Mis pedidos**, **A mi cargo** y **Cómo llegar**. Sin migraciones; llega por actualización automática. |
| 2026-12-13 | ADR 070: **Calendario preventivo** del año en el panel (Planes › Calendario del año): qué preventivos tocan cada mes. Sin migraciones. |
| 2026-12-13 | ADR 071: **Control de visitas** (Seguimiento › Control de visitas): por técnico, cuántas acciones de la app hizo lejos del local y horas trabajadas en el local; detalle de lo hecho lejos. Usa el sello de ubicación del ADR 060. Sin migraciones. |
| 2026-12-13 | ADR 073: **Crear OT correctiva** desde las respuestas de un formulario con fallas: Nueva OT con local, prioridad Alta, título y descripción armados. Sin migraciones. |
| 2026-12-13 | ADR 076: **Repuestos usados en cada OT**: el egreso de stock se carga a una OT (botón **Registrar repuesto** en la ficha), se ve en la OT y en la ficha del artículo, y Reportes suma los repuestos por local. Sin migraciones (la columna `ot_id` ya existía). |
| 2026-12-13 | ADR 077: **Hoja de etiquetas QR** por local (ficha del local › Imprimir etiquetas): una etiqueta por equipo activo, lista para A4. Sin migraciones. |
| 2026-12-13 | ADR 078: aviso en la ficha de una persona si tiene **herramientas a cargo** (antes o después de desactivarla). Sin migraciones. |
| 2026-12-13 | ADR 079: en la **Agenda**, arrastrar una OT a otro día (mantiene hora y técnico; corre el vencimiento). Sin migraciones. |
| 2026-12-13 | ADR 080: **Importar** también carga el catálogo de artículos de stock desde Excel (todo o nada, códigos únicos). Sin migraciones. |
| 2026-12-13 | ADR 081: **Etiquetas de herramientas** para imprimir (todas o una), con QR a la ficha. Sin migraciones. |
| 2026-12-13 | ADR 072 (unido a main el 13/12 con el sí del dueño): reposición de ropa y EPP. Migración `20261213000100_epp_reposicion.sql` (columna `articulos.reposicion_dias`, función `epp_tecnicos`). Panel: campo en el artículo e insignias en Qué tiene cada técnico. App: sección en A mi cargo. Para publicarla: unir la rama a main (la integración continua aplica la migración). |
| 2026-12-13 | ADR 074 (unido a main el 13/12 con el sí del dueño): avisos diarios a las 8:33 de OT vencidas sin terminar y de ropa o EPP para reponer. Migración `20261213000200_avisos_atrasos.sql` (función `privado.avisar_atrasos`, tarea pg_cron `gior-atrasos`). |
| 2026-12-13 | ADR 075 (unido a main el 13/12 con el sí del dueño): planes que cuentan la próxima fecha desde el día en que se hizo. Migración `20261213000300_planes_desde_realizada.sql` (columna `desde_realizada`, funciones `privado.proxima_realizada` y `privado.crear_ot_plan`, disparador `plan_desde_realizada`). |
| 2026-12-13 | ADR 072, 074 y 075 unidos a main (commit `6d10037`). Las 3 migraciones se aplicaron en la base real con el conector de Supabase (`execute_sql`, cada una en una transacción y anotada en `supabase_migrations.schema_migrations`), porque el workflow *Publicar base de datos* no tiene los secretos `SUPABASE_*` y el proxy de Claude no llega a `api.supabase.com`. La app de técnicos se actualiza con el workflow de EAS `actualizar-preview.yml`. |
| 2026-12-14 | APK 1.1.0 (build `46359857-5942-479c-9309-8e0baa01d6ac`, perfil preview): ubicación cada 2 minutos con la app cerrada (ADR 090). Se instala encima de la anterior y hay que elegir "Permitir todo el tiempo". |
| 2026-12-14 | ADR 091 y 092: editar y eliminar desde las listas; planilla mensual de turnos con fichas de color. Migración `20261214000300_fichas_turno.sql`. |
| 2026-12-14 | ADR 093: legajo, invitación por mail o WhatsApp e ingreso con nombre de usuario. Migración `20261214000400_legajos.sql`, Edge Function `invitar` v2, actualización EAS de la app (grupo `426d05f1`). Issues #2 y #3 (Tablero con PGRST200 tras una migración) cerrados: `aplicar_migraciones.py` ahora recarga el esquema de la API. |
| 2026-12-15 | Legajo sin datos personales sensibles (pedido del dueño). Migración `20261215000100_legajo_sin_datos_personales.sql`. |
| 2026-12-15 | Revisión de errores automáticos: ninguno nuevo ni abierto (5 grupos, todos resueltos o ignorados; issues #1 a #3 cerrados). El script no llega a `api.supabase.com` desde la nube: se revisó con el conector de Supabase. Sin cambios de código. El mail de la empresa (SMTP) queda descartado por ahora. |
| 2026-12-15 | ADR 094: llegué / me fui en la app (lista de locales por cercanía, Me fui, sin señal va a la cola) y sección Llegadas y salidas en Control de visitas. Migración `20261215000200_visitas_local.sql` (tabla `visitas_local` solo INSERT y `marcar_visita`). Actualización EAS de la app. |
| 2026-12-15 | ADR 095: ubicación en vivo. En Seguimiento GPS, **Pedir ubicación** manda un push silencioso y la app contesta sola (también con cada envío del seguimiento). Migración `20261215000300_pedidos_ubicacion.sql` (tabla `pedidos_ubicacion`, `pedir_ubicacion` y `responder_pedidos_ubicacion`). Actualización EAS de la app. |
| 2026-12-15 | ADR 099: agente de IA para tickets. En la ficha del ticket, **Sugerencia de la IA**: propone especialidad, urgencia, atención, técnico y borrador de respuesta; una persona la aplica o la descarta. Tabla `propuestas_ia`, funciones `registrar_propuesta_ia` y `resolver_propuesta_ia`, auditoría con `actor_tipo = 'agente_ia'`. Migración `20261215000600_agente_ia.sql`. Usa la API de Claude solo si está `ANTHROPIC_API_KEY` en Vercel. Sin cambios en la app. |
| 2026-12-15 | Pruebas de Solicitudes arregladas (campo Comentario repetido y flujos que dependían del stock). Revisión como admin: panel sin errores, simulaciones en producción con rollback, hallazgos en §10. |
| 2026-12-15 | ADR 102: ingreso con nombre de usuario seguro. `ingresar_con_usuario(usuario, contraseña)` devuelve el mail solo con la contraseña correcta; corta tras 5 fallas por usuario o 30 por IP en 15 minutos; se borró `email_para_ingresar`. Migración `20261215000700_ingreso_con_usuario.sql`. Panel y app actualizados (EAS Update preview). |
| 2026-12-15 | ADR 098: revisión de fotos de formularios. Todo lo que se sube (app, panel, Mi local, auditorías) va al bucket `archivos` con registro y SHA-256; en producción no había nada fuera de Storage. Nuevo: en **Completar formulario** del panel se pueden cargar fotos, archivos y la firma (se sube como PNG), y las respuestas muestran las fotos y la firma. Sin migración ni cambios en la app. |
| 2026-12-15 | ADR 097: entregar herramientas con código desde una solicitud. En la ficha de una solicitud de herramienta "En el pañol", **Prestar o asignar** (herramienta disponible, asignación o préstamo, devolver antes de, firma). La asignación queda unida a la solicitud (`asignaciones_herramienta.solicitud_id`); con todas entregadas pasa a Entregada. Migración `20261215000500_herramientas_desde_solicitud.sql`. Sin cambios en la app. |
| 2026-12-15 | ADR 096: solicitudes v2. Tipos de pedido y áreas configurables (Solicitudes › Tipos y áreas), aprobación opcional y local obligatorio por tipo, integrantes del área reciben los avisos, reserva de stock al llegar al pañol (`stock_reservas`, el disponible la descuenta), descuento al entregar (para retirar al firmar, en mano al registrar), Pasar a otra área y fotos en la solicitud. Migración `20261215000400_solicitudes_v2.sql`. Sin cambios en la app (sigue pidiendo por categoría). |
| 2026-12-16 | Invitar: **Por WhatsApp** primero y elegido de entrada (ADR 093). Se quitó de la bitácora el pedido del mail de la empresa (era de otra conversación). Sin migraciones. |
| 2026-12-16 | ADR 100: el panel responde al tocar (barra de carga, `getClaims`, consultas en paralelo). Sin migraciones. |
| 2026-12-16 | Arreglo del ADR 100: sin sesión, `/` y `/admin` daban error 500 (empresas se pedía en paralelo y el rol anónimo no puede leerla). Ahora manda a ingresar; la demo falla igual que Supabase y la prueba lo controla. |
| 2026-12-16 | ADR 101: sin precarga automática de pantallas (Locales casi no abría: 130+ pedidos al abrirla). Sin migraciones. |
| 2026-12-15 | Prueba del panel web como usuario real, todas las pantallas. Informe en Claude Doc: https://claude.ai/artifact/WSeAobswdBumyg4xdvAMxV. Datos de prueba marcados "PRUEBA" e inactivos. Sin cambios de código ni migraciones. |
| 2026-12-16 | ADR 103: arreglos de las fallas del informe de prueba (eliminar escribiendo el nombre, Personal único, tablas con buscador e inactivos ocultos, Depósitos en el menú, errores con título, Sector/Especialidad/Prioridad/Para validar, tablero con enlaces, turnos con Deshacer, solicitudes no se aprueban solas, historial hasta 1.000). Migración `20261216000100_solicitud_aprueba_otro.sql`. EAS Update de la app (texto Para validar). |
| 2026-12-16 | ADR 104: parte 2 del informe de prueba, primer lote de cosas incómodas (estados de tickets y OT con texto claro, botones Crear…, turnos con nombre de ficha, baja de herramienta con casilla, despacho manual, teléfono por WhatsApp). Sin migraciones. |
| 2026-12-16 | ADR 104 lote 2: barra más corta, Cambiar contraseña en Mi legajo, asignar arriba en OT sin técnico, ejemplos en gris claro, seguimiento "Hoy 17:59" y "Cargando mapa…", entregas con categoría del artículo. Sin migraciones. |
| 2026-12-16 | ADR 105: solo técnicos en las listas de técnicos y GPS, feriados en turnos y agenda, eliminar para siempre lo que nunca se usó y quitar archivos. Migraciones `20261216000200_tecnico_sin_admin.sql` y `20261216000300_eliminar_sin_uso.sql`. EAS Update de la app (textos). |
| 2026-12-16 | ADR 106: marcar en el mapa (locales y sitios), importar herramientas y personal (invitaciones sin mandar), roles con casillas por módulo. Sin migraciones. EAS Update de la app (textos). |
| 2026-12-16 | ADR 107: Sitios y Depósitos en una sola lista (cada sitio de tipo Depósito o Pañol tiene su depósito). Migración `20261216000400_sitio_con_deposito.sql`. EAS Update de la app (textos). |
| 2026-12-16 | ADR 108: OT desde el ticket con técnico y fecha, asignación al elegir, técnico en planes, unidades en lista e historial más claro. Migración `20261216000500_plan_con_tecnico.sql`. EAS Update de la app (textos). |
| 2026-12-16 | ADR 109: enlace para elegir clave nueva para cualquier persona activa (estaba trabado quien abría el enlace sin elegir clave), sin ver la clave y nunca para cuentas con más poder. Guardar un usuario ya no deja la pantalla en blanco. Migración `20261216000600_enlace_nueva_clave.sql`. Sin cambios en la app. |
| 2026-12-16 | Ubicaciones de los 59 locales de la lista de direcciones validadas y 13 direcciones corregidas (datos en producción, sin migraciones ni cambios de código). |
| 2026-12-16 | Organigrama: planilla de personal lista para importar (faltan teléfonos). Sin cambios en el sistema. |
| 2026-12-16 | ADR 110: Importar › Personal sin mail ni teléfono (los perfiles se crean igual, el enlace va después por WhatsApp). Sin migraciones ni cambios en la app. |
| 2026-12-17 | Personal del organigrama cargado en producción: 30 personas (Loubiere y Reggi Administrador; Pandolfo, Peroncello y Casco Coordinador; 25 técnicos con locales por grupo y especialidades). Sin cambios de código. |
| 2026-12-18 | Roles según organigrama: Loubiere y Reggi Coordinador (con Pañol y Compras); Pandolfo, Peroncello y Casco Supervisor regional con todos los locales. Sin cambios de código. |
| 2026-12-18 | ADR 112: crear un usuario con contraseña (Invitar › Con contraseña) y **Poner contraseña** en la ficha de la persona. Edge Function `invitar` versión 3. Sin migraciones. |
| 2026-12-19 | ADR 119: las 23 reglas RLS que calculaban el usuario por cada fila ahora lo calculan una vez por consulta (`(select auth.uid())`). Migración `20261219000600_rls_auth_uid_una_vez.sql`, aplicada en producción; el aviso de Supabase desapareció. Sin cambios visibles. |
| 2026-12-19 | Limpieza chica de la auditoría: se borraron 3 funciones sin uso (`resumenTurno`, `MODALIDAD_HERRAMIENTA`, `reiniciarDemo`). Corregidos en el informe dos avisos falsos (dependencias de Tailwind y enlaces de arriba de las fichas). Sin cambios visibles. |
| 2026-12-19 | Auditoría técnica completa del panel (`docs/revisiones/2026-12-19-auditoria-tecnica.md`): sin errores activos; el CI de GitHub no corre por un pago fallido de la cuenta. |
| 2026-12-19 | Formularios: "Tipos de equipo" pasa de casillas a lista con buscador (eran 80 casillas). |
| 2026-12-19 | ADR 118: varios tickets del mismo local en una OT (nueva o una que no empezó), desde el ticket y desde la OT. Migración `20261219000500_tickets_en_una_ot.sql`. App: especialidad y urgencia de Trabajos a programar muestran su texto (EAS Update). Planilla de turnos: el día de hoy se veía blanco sobre gris si caía fin de semana. |
| 2026-12-19 | App: arreglo del checklist (las opciones Bien / Mal / No aplica no mostraban el texto en Android). Solo JavaScript: llega con EAS Update. |
| 2026-12-19 | ADR 117: Tablero por local (tabla y tablero de cada local) e indicadores de cada técnico, con submenús en Tablero y Técnicos. Sin migraciones. |
| 2026-12-18 | ADR 116: jerarquía de roles (cada uno gestiona y da solo roles menores; arregla el cambio de rol desde el panel). Migración `20261219000400_jerarquia_roles.sql`. Coordinador de Gior con permisos de usuarios. |
| 2026-12-18 | ADR 115: eliminar una recorrida sin terminar (queda cancelada). Migración `20261219000300_eliminar_recorrida.sql`. Rol Coordinador de Gior con recorridas, completar OT y cargar equipos. |
| 2026-12-18 | ADR 114: recorridas de local (preguntas Tareas a programar y Equipos del local que generan tickets, Nueva recorrida, permiso `recorridas.iniciar`). Migraciones `20261219000100_catalogo_permisos.sql` y `20261219000200_recorridas.sql`. Formularios **Mantenimiento preventivo de equipo** y **Recorrida general del local** publicados en producción. 80 tipos de equipo de gastronomía sumados. Logos de Dandy, Puny, Sunny y Güerrín cargados. |
| 2026-12-18 | ADR 113: logo de cada marca de locales (Locales › Marcas y logo en la tabla de locales). Migración `20261218000100_logos_marcas.sql`. Logos de Kentucky, Sbarro, Chicken Chill y Capochetta cargados en producción. |
| 2026-12-17 | ADR 111: tipos de equipo en una lista gestionable (pantalla Tipos de equipo, Tipo del equipo como lista, formularios e importación con la lista). Migración `20261217000100_tipos_equipo.sql`. Sin cambios en la app. |
| 2026-12-19 | Repositorio público (Actions gratis, CI de nuevo en marcha); app de técnicos actualizada por EAS desde `main`. |
| 2026-12-19 | ADR 120: zod 3 → zod 4 (arregla la vulnerabilidad alta de la auditoría). |
| 2026-12-19 | ADR 121: inicio de la app de técnicos con botones y burbujas, Mis turnos y Mis locales. ADR 122: Seleccionar todos en las listas múltiples. Migración aplicada en producción y app actualizada por EAS. |
| 2026-12-19 | Panel: en Nueva entrega y Nuevo pedido, los carteles rojos de un renglón se borran al corregirlo (parecía trabado con "Elegí un artículo o escribí qué es"). Sin migraciones. |
| 2026-12-19 | ADR 123: Configuración › Compartir enlaces (app de técnicos, portal de los locales y panel, con WhatsApp, Compartir y Copiar enlace) y `/app`, enlace fijo de la APK. Sin migraciones. |
| 2026-12-19 | ADR 124: pruebas del panel rápidas. `e2e:cambios` corre solo lo cambiado (~1 min); la tanda completa baja de 20 a ~10 min (diseño de a 4) y en GitHub va en dos trabajos a la vez. Arreglada una prueba de Solicitudes que fallaba de a ratos. |
| 2026-12-19 | ADR 125: portal de encargados (avisos y legajo adentro, técnico y día, terminados con buscador, avisos al celular, Buscar actualizaciones). Migración `20261219000800_portal_encargados.sql` y Edge Function `avisos-web` en producción. |
| 2026-12-19 | Ingreso: **Usuario o mail** (el usuario primero), teclado común en el celular y mensajes que hablan de usuario. Se sigue pudiendo entrar con el mail. Sin migraciones; actualización EAS de la app publicada el 19/12 (11:48). |
| 2026-12-19 | Revisión del repositorio, el manual y la bitácora: `main` al día, CI en verde, base de producción con todas las migraciones, sin errores automáticos nuevos ni issues abiertos, todas las fichas nombradas en NOVEDADES existen. Corregidos datos viejos de la bitácora. |
| 2026-12-19 | CI también en las ramas `claude/**` y solo con lo que corresponde a lo cambiado (documentos solos: nada; si cambia el propio CI o algo compartido, todo); al unir a `main` no se repite si ese commit ya pasó en la rama; todas las noches corre todo. Sin migraciones. |
| 2026-12-19 | ADR 126: listas desplegables múltiples con más de 5 elegidas muestran las primeras 4 y "+N más" (cuadro con desplazamiento y "Ver menos"); "Todos (N)" si están todas. Errores automáticos del 18/12 marcados como resueltos. Sin migraciones. |
| 2026-12-19 | ADR 127: la Agenda pasa a ser un almanaque (Mes, Semana, Día) con estado al día, marcas Vencida/Atrasada, buscador, filtros, Atrasadas de antes, Sin fecha programada y Cambiar día en el celular; arregla las OT invisibles de técnicos fuera de la lista y el ruido de "Sin turno". Sin migraciones. |
| 2026-12-19 | ADR 128: portal de los locales con inicio de botones (Pedidos, Técnicos con referente y estado de hoy, Mis equipos, Próximas visitas, Avisos, Mi legajo) y Cambiar local. Migración `20261219000900_portal_locales.sql` aplicada en producción. |
| 2026-12-19 | ADR 129: entregas parciales de solicitudes. Entregas › **Pedidos para entregar** (Falta, En camino, Entregado, Entregar); en la solicitud, Cantidad a entregar por renglón y sus entregas. Migración `20261219001000_entregas_parciales_solicitud.sql` aplicada en producción. |
| 2026-12-19 | ADR 129 en la app de técnicos: Mis pedidos con "Te dieron · Para retirar · Falta" por renglón. Migración `20261219001200_cantidades_mis_solicitudes.sql` aplicada en producción y actualización EAS publicada. |
| 2026-12-19 | ADR 130: la OT asignada suena como alarma (canal `ot-asignada`, prioridad alta), no se puede apagar, insiste cada 2 minutos y a los 5 avisa a quien asigna (`ot.sin_confirmar`). Migración `20261219001100_avisos_ot_insistentes.sql`. Necesita APK nueva para No molestar. |
| 2026-12-19 | APK 1.1.0 nueva (build `8718b682-cc22-4828-840f-2caec3ad6777`, perfil preview) con el permiso de No molestar para la alarma de OT (ADR 130). `/app` apunta a ella. Se instala encima de la anterior. |
| 2026-12-19 | ADR 131: reporte guiado del portal (dónde, qué pasa, peligro con qué hacer ya, cómo los afecta con urgencia calculada, fotos, horario y contacto) y, en el ticket, **Lo que contó el local** e **Historial del equipo**. Migración `20261219001300_reporte_guiado.sql` aplicada en producción. |
| 2026-12-19 | ADR 132: técnicos a cargo del supervisor regional (Personal › ficha y columna; ve OT, pedidos, Agenda y reportes de sus técnicos; el técnico arranca con los locales del supervisor). Migración `20261219001400_tecnicos_a_cargo.sql`. |
| 2026-12-19 | Nueva OT: técnico y local arriba, el primero filtra al otro; formulario, fecha y técnico obligatorios; fecha y hora separadas, "sin hora" en toda la interfaz y la app (ADR 133). Sin migración; app por EAS. |
| 2026-12-19 | Aviso "Te asignaron la OT" sin "00:00" en una OT sin hora (ADR 133): migración `20261219001500_aviso_ot_sin_hora.sql`, aplicada en producción con el conector de Supabase. |
| 2026-12-19 | ADR 134, 135 y 136: el encargado solo entra al portal; Reportar un problema en una sola pantalla con el local elegido y hasta 2 videos cortos subidos directo a Storage (migración `20261219001600_videos_reporte.sql`, prueba pgTAP 078); los técnicos solo entran a la app (`/solo-app`). Terminado el trabajo de la sesión "Alertas de solicitudes en admin" cortada por el límite de uso. Sin EAS. |
| 2026-12-19 | El técnico ve en la app lo que mandó el local: peligro, contacto con Llamar, fotos y videos (ADR 137). Migración `20261219001700_pedido_de_ot_app.sql`, prueba pgTAP 079; app por EAS. |
| 2026-12-19 | La misma OT en el panel y en la app (mismas secciones) y mensajes y fotos entre el técnico y el local, con avisos en los dos sentidos (ADR 138). Migración `20261219001800_ficha_ot_app.sql`, prueba pgTAP 080; app por EAS. |
| 2026-12-19 | Ficha de la solicitud: tabla **Lo pedido** clara, Acciones arriba, sin avisos de stock cuando la empresa no lo usa; el administrador aprueba su propia solicitud si no hay otro administrador (ADR 140). Migración `20261219002100_admin_aprueba_su_solicitud.sql`, prueba pgTAP 082. Sin EAS. |
| 2026-12-19 | ADR 139: **Eliminar para siempre** en la ficha de una persona (cuenta cerrada, historial intacto); **Email** editable en el legajo (también el propio y en la app, **Editar mis datos**); nombre y apellido en el mapa. Migraciones `20261219001900` y `20261219002000`, Edge Function `invitar` v4. |
| 2026-12-19 | Entregas › Pedidos para entregar muestra también las solicitudes nuevas con Aprobar; el técnico saca o elige fotos al pedir materiales en la app (ADR 141). Migración `20261219002200_pedidos_para_entregar_con_nuevas.sql`, prueba pgTAP 083; app por EAS. |
| 2026-12-21 | Nueva entrega muestra arriba las solicitudes activas (Pedidos para entregar) y el formulario queda como "Entregar algo sin solicitud"; Solicitudes va antes que Entregas en Inicio y el menú (ADR 142). Sin migraciones ni EAS. |
| 2026-12-21 | Solicitud › Pasar a otro sector › **Pedir por mail**: se eligen los artículos y cantidades; borrador `.eml` para Outlook con el PDF adjunto, mail sin PDF (`mailto:`) o solo el PDF, todo armado en el navegador con `pdf-lib` (ADR 143). Sin migraciones ni EAS. |
| 2026-12-21 | Pedir por mail: **Para (mail)** recuerda las direcciones usadas en esa PC y las sugiere al escribir (ADR 143). |
| 2026-12-21 | **Informe diario** del técnico (ADR 144): en la app, botón en Inicio con las OT y llegadas del día y **Agregar tarea** (dónde y qué hizo, hoy o ayer); en el panel, ficha del técnico › **Informe diario** por día con **Días con actividad**. Migraciones `20261221000100` y `20261221000200`, prueba pgTAP 084; app por EAS. |
| 2026-12-21 | **Llegadas y salidas automáticas por GPS** (ADR 145): sin botones Llegué / Me fui; la base las detecta (2 min cerca de un local, salida a más de 200 m, sin ubicación a los 45 min), avisa a coordinadores y administrador y las muestra en el **Recorrido** al final del informe diario. **Activar avisos** en el panel. Migración `20261221000300` aplicada en producción y tarea `gior-presencia`. |
| 2026-12-21 | App: **Almanaque** en lugar de Mis OT (ADR 146): el mes con las OT de cada día, hechas y por hacer. |
| 2026-12-21 | Actualización de la app publicada por EAS (13:29) con las llegadas automáticas y el Almanaque; tarea `gior-presencia` andando en producción. |
| 2026-12-21 | **Publicar turnos** (ADR 147): el coordinador arma en borrador y toca **Publicar turnos**; los técnicos lo ven en la app y a quien le cambió algo le llega un aviso con los días. Migración `20261221000400` aplicada en producción. |
| 2026-12-21 | **Arreglo de llegadas y salidas** (ADR 148): con la cuenta abierta en dos celulares el sistema avisaba "se fue" sin que el técnico se moviera; ahora la salida la marca solo el celular con el que llegó y un salto del GPS no cuenta. Migración `20261221000500` aplicada en producción. |
| 2026-12-21 | Panel: pantalla **Informes diarios** (todos los técnicos de un día, con OT, tareas y recorrido) y botón en Inicio en lugar de **Nueva recorrida** para coordinadores y administrador (ADR 144, agregado). |
| 2026-12-21 | Migraciones `20261221000400` y `20261221000500` aplicadas en producción; app publicada por EAS (17:49) desde `339a44f` con el id de celular. El dueño autorizó aplicar todo sin preguntar. |
| 2026-12-21 | Panel: **Entregas** más fácil de leer (columnas en orden de lectura, sin columnas vacías, **Entregas cargadas** con título) y **Turnos** con la parte de arriba inmovilizada y autofiltro/orden en la columna Técnico. |
| 2026-12-21 | Panel: se sacó el recuadro **De guardia ahora** de Turnos (pedido del dueño). |
| 2026-12-21 | **La OT se completa en una sola pantalla de la app** (ADR 149): formularios integrados, comentarios, materiales usados, pedido, firma del local (o motivo) y del técnico; Finalizar revisa todo y manda el cierre (`finalizar_ot_app`, tablas `cierres_ot` y `ot_materiales_usados`, migración `20261222000100`). En el panel, **Cierre del técnico**. Miniaturas de fotos y videos. |
| 2026-12-21 | **Informe diario con Materiales usados y Solicitudes** al final (app y panel) y **materiales y Pedir materiales en las tareas propias** del técnico (ADR 150, migración `20261222000200`, aplicada en producción; app por EAS). |
| 2026-12-21 | **Sensores IoT de ESP Design: información guardada para más adelante** (`docs/integraciones/`): API del proveedor resumida campo por campo y copiada sin cambios, el panel de sensores que pidió el dueño y las preguntas para el proveedor. No se construyó nada: todavía no se compraron los dispositivos. |
| 2026-12-21 | **La solicitud pedida desde una tarea propia queda unida a la tarea** (ADR 151, migración `20261222000300`, aplicada en producción; app por EAS). |
| 2026-12-22 | **Horario de seguimiento por técnico**: según sus turnos publicados, el de la empresa si no tiene turnos, o las 24 horas con el tilde de su ficha (ADR 152, migración `20261222000400`, aplicada en producción; app por EAS). |
| 2026-12-22 | **Sin videos por ahora y fotos más livianas** (ADR 153, migración `20261222000500`, aplicada en producción; app por EAS): el reporte del local solo acepta fotos; las fotos pesan la mitad. |
| 2026-12-22 | Sensores IoT (pendiente): **las alarmas se configuran en Gior** con reglas propias sobre las mediciones, no se toman del proveedor (`docs/integraciones/espdesign-sensores.md` §4.5). |
| 2026-12-24 | **Cuadrillas de técnicos** (ADR 154, migraciones `20261224000100` y `20261224000200`, aplicadas en producción; app por EAS): las arma coordinación desde Técnicos o los propios técnicos en la app, con confirmación; las tareas quedan en el informe de todos. |
| 2026-12-24 | **Cuadrillas en vivo y vehículos** (ADR 155, migraciones `20261224000300` y `20261224000400`, aplicadas en producción; la app salió con ADR 156): pantalla con los locales dibujados y mapa, para ver dónde está cada cuadrilla y mover técnicos arrastrando; lista de vehículos, que se eligen cada día desde el panel o la app. |
| 2026-12-24 | **Reportar un problema más corto y WhatsApp desde el portal** (ADR 157, migración `20261224000500`, aplicada en producción): menos preguntas, prioridad en lista, y el local le escribe al técnico en turno o al supervisor regional. |
| 2026-12-24 | **Entrega de vehículos entre técnicos** (ADR 156, migración `20261224000600`, aplicada en producción; app por EAS): control al recibir, historial de quién lo tuvo, pendientes automáticos y a mano que van con el vehículo, y multas que le llegan a quien lo llevaba. |
| 2026-12-24 | **Todo lo que recibe el técnico lo firma en su app** (ADR 159, migración `20261224001100`, aplicada en producción; app por EAS): herramientas y retiros en pañol ya no se firman en el panel. |
| 2026-12-24 | **La devolución de herramientas también se firma en la app** (ADR 160, migración `20261224001200`, aplicada en producción; app por EAS): el pañol la registra y la herramienta queda libre en el momento. |
| 2026-12-24 | **Avisos de la app rediseñados** (ADR 161, migración `20261224001300`, aplicada en producción; app por EAS): tarjetas con color, solapas, títulos que dicen qué pasó y botón directo. |
| 2026-12-24 | **Cuadrillas en vivo: ordenar y filtrar la lista de técnicos** por nombre, estado y cuadrilla (`FiltrosTecnicos.tsx`, con el `MenuAutofiltro` de las tablas). El orden queda en el navegador; los filtros no, porque los datos cambian solos. |
| 2026-12-24 | **Revisión de ortografía** de panel, portal, app, mensajes de la base y manual. Plural de siglas sin "s" (las OT) y CUIT en mayúscula. En producción se corrigieron con SQL nombres y direcciones con faltas (sitios, locales, un artículo y un formulario); queda en el Historial como Sistema. |
| 2026-12-24 | **Historiales cerrados** en todas las fichas del panel y en la OT de la app (ADR 162): se abren tocando el título; cerrado se ve el motivo, el último comentario o **Falta la firma**. Sin migración. |
| 2026-12-24 | **El mapa tapaba el menú** y la barra de arriba al bajar la página: los dos mapas del panel (`Mapa`, `ElegirEnMapa`) quedan en su propia capa (`isolate`). Prueba en `seguimiento.spec.ts`. |
| 2026-12-24 | **Prueba completa del panel y arreglos** (ADR 158, migración `20261224001000`): 10 puntos y los detalles corregidos; el formulario obligatorio en Nueva OT queda por regla del dueño. Migración aplicada en producción; app por EAS (un texto). |
| 2026-12-24 | **Retoque después de volver a probar en el sistema publicado** (ADR 158, sin migración): las listas entran enteras en 1366 px (OT, solicitudes, herramientas, personal, tablero por local, indicadores), en el celular la barra de arriba va en un renglón (solo el logo) y el Historial nombra todos los registros y permisos con palabras de pantalla. |
| 2026-12-24 | **Carga de inventario y personal desde planillas** en producción: 600 equipos, 136 herramientas, 40 artículos con stock y 3 técnicos nuevos (§10). |
| 2026-12-24 | **Foto opcional de artículos y herramientas** (ADR 163, migración `20261224001400`, aplicada en producción; app por EAS): la herramienta toma sola la última foto de la auditoría; se ve en fichas, tablas, al pedir y en la app. |
| 2026-12-24 | **Fotos de referencia cargadas en 39 de los 41 artículos** (solo datos de producción): de Wikimedia Commons, con autor y licencia en el nombre del archivo. Varias se comparten (correas, térmicas tetrapolares, motores) y no siempre son de la marca. Sin foto: Válvula minisip (no se sabe qué es) y Tubo LED verde 9W. Se cargaron con la Edge Function temporal `cargar-fotos-articulos`, ya desactivada (se puede borrar desde el panel de Supabase). |
| 2026-12-29 | **Proveedores y asignación del supervisor regional** (ADR 164 y 165, migraciones `20261229000100` a `000300`, aplicadas en producción; app por EAS). De paso, la agenda se lee bien cuando hoy es feriado. |
| 2026-12-29 | **Roles con nombre nuevo** (ADR 166, migración `20261229000400`): Gerente, Jefe de área y Coordinador regional. En producción, el Jefe de área quedó con los mismos permisos que el Gerente. |
| 2026-12-29 | **Descripción u observaciones** en Nueva solicitud, siempre habilitada, también con un artículo elegido (ADR 167, migración `20261229000500`). |
| 2026-12-29 | **Publicar ya no corta a quien está cargando algo** (ADR 168): clave `NEXT_SERVER_ACTIONS_ENCRYPTION_KEY` en Vercel (Production) y, si igual falla, el formulario conserva lo escrito. |
| 2026-12-29 | **Observaciones también en Nueva entrega y en Pedir materiales de la app** (ADR 167, migración `20261229000600`): pasan del pedido a la entrega, y el técnico las ve antes de firmar. |
| 2026-12-29 | **Pedidos y entregas en una sola pantalla** (ADR 169, migración `20261229000700`): sin autorizaciones, **Entregar** en un toque aunque no figure stock, depósito automático, Deshacer, y lo que se retira lo cierra el técnico con su firma. |
| 2026-12-29 | **Tareas para tildar** en los formularios (ADR 170, migración `20261229000800`): tareas numeradas que se tildan al hacerlas, en panel y app. |
| 2026-12-29 | **Todas las listas desplegables con Buscar** (ADR 171): `Selector` se dibuja como el `Desplegable`. |
| 2026-12-29 | Ficha del pedido: **se quitó Pasar a otro sector** (ADR 172); queda **Pedir por mail**. |
| 2026-12-29 | **Ayuda** en la barra del panel y del portal (ADR 173): el manual con buscador de preguntas. |
| 2026-12-29 | **Papeles de los vehículos** en Documentos y en la app del técnico que lo tiene (ADR 174, migraciones `20261229000900` y `001000`). |
| 2026-12-29 | **Editor de formularios nuevo** (ADR 175): tres pestañas, tarjetas, tipo de pregunta que se puede cambiar, se guarda solo y tiene Deshacer. |
| 2026-12-30 | **Permisos más rápidos** (ADR 176, migración `20261230000100`): se calculan una vez por consulta; nadie ve nada distinto. **App: Volver a mandar** (ADR 177): una falla del servidor se reintenta sola y lo rechazado se puede volver a mandar; por EAS. |
| 2026-12-30 | **Arreglos de la auditoría de diseño**: app de técnicos más fácil (ADR 180), portal del encargado en palabras simples (ADR 181), avisos en tarjetas y un solo criterio de colores (ADR 182, migración `20261230003001`); app por EAS. |
| 2026-12-30 | **Mostrador del pañol y oficina más directa** (ADR 184, migración `20261230005001`): entregar varias herramientas con firma en el momento, deshacer una devolución, stock con varios renglones, importador que carga lo que está bien, alta de técnico en un paso y fichas con pestañas. |
| 2026-12-30 | **Oficina con lo de hoy y campanita** (ADR 183, migración `20261230004001`): Inicio con lo que hay que hacer, listas con pestañas, fichas con la acción arriba, encabezado más bajo, campanita con los últimos avisos y Marcar revisado en el informe diario. |
| 2026-12-30 | **Urgentes sin código** (ADR 185, migración `20261230006001`): los avisos a quien asigna dicen qué es el trabajo, no el número de OT. |
| 2026-12-30 | **Oficina completa** (ADR 187): Filtrar y ordenar en el celular, mapa de Seguimiento más grande con técnicos al costado y Capas, Más en Pedidos y gráfico por local en Reportes. |
| 2026-12-31 | **App: botones de Android y teclado** (ADR 188): nada queda tapado por los botones de navegación y la pantalla sube para ver el campo arriba del teclado; por EAS. |
| 2026-12-31 | **Informe diario: tus locales primero** (ADR 189): al elegir dónde se hizo la tarea, primero los locales a cargo del técnico; los demás, con Buscar local. Unidad de los materiales como lista con Buscar (migración `20261231001000`). Por EAS. |
| 2026-12-31 | **Los informes diarios no se revisan** (ADR 190): fuera la tarjeta de Inicio, la columna Revisado y Marcar revisado; sin el cuadro Días con actividad. |
| 2026-12-31 | **OT más simple** (ADR 191): la misma firma del local en app, panel y portal; sin comentarios en la OT; la app sin Datos de la OT ni Técnicos asignados, y Fotos y archivos solo para ver. |
| 2026-12-30 | **Resto de la auditoría técnica** (ADR 186, migración `20261230007000`): pantallas que piden solo lo que muestran, política de contenido, contraseñas fáciles rechazadas, revisor de código en CI, limpieza del registro de tareas y pruebas que no fallan a la madrugada. Primera recuperación completa de una copia: salió bien. |
| 2026-12-31 | **APK nueva** (build `b7cde36d`, versión 1.1.0): `/app` baja la nueva; vence el 14/01/2027. Se arma con `eas-cli build` y la llave de Expo del entorno. |
