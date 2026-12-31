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
| Publicar app Android | Google Play Console | https://play.google.com/console | Cuenta personal `MATY2186` (ya pagada). Proceso, enlaces y estado en §13; textos e imágenes en `docs/google-play/` (ADR 201) |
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
  `copia-seguridad` (arma la copia cerrada que la tarea de Google baja al Drive del dueño; ADR 178).
  `cargar-logos-marcas` y `cargar-fotos-articulos`: se usaron una sola vez para cargar imágenes; no las llama nadie y
  su código no está en el repositorio. Se pueden borrar en Supabase.
- **Contraseñas:** 8 caracteres o más, y no se aceptan las fáciles de adivinar (ADR 186).
- **Extensiones:** `pgcrypto`, `pg_cron` (tareas programadas, ver la tabla más abajo), `pg_net` (avisos push).

### Datos del proyecto Vercel
- **Proyecto:** `mantenimiento-gior` · **Root Directory:** `apps/web` · Framework: Next.js · Plan: Hobby.
- **Variables de entorno:** `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` y
  `NEXT_SERVER_ACTIONS_ENCRYPTION_KEY` (solo producción; no cambiarla, ADR 168). Falta `ANTHROPIC_API_KEY` (IA de tickets).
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
  **Última:** 31/12/2026, desde `main` (`b202249`, **tickets técnicos**, ADR 202), en los canales `preview` (grupo `bb447f02`) y `production` (grupo `23772e90`): va siempre a los dos.
  Las anteriores están en §12. Al publicar otra: cambiar esta línea y pasar la vieja a §12.
  (las dos `EXPO_PUBLIC_*` son las públicas de `eas.json`; sin ellas la app queda "no configurada"). Primera
  actualización: 2026-12-07, "Sin textos de ayuda que no ayudan".
  **Otra forma (desde 2026-12-13):** el workflow `apps/mobile/.eas/workflows/actualizar-preview.yml` hace lo mismo
  en los servidores de Expo; se corre desde expo.dev (*Workflows* → *Run*, rama `main`) o con el conector de Expo.
- **Variables de EAS:** `GOOGLE_SERVICES_JSON` (archivo, secreto, preview y production) → la toma `app.config.ts`.
- **Credenciales de EAS:** clave FCM V1 de la cuenta de servicio `firebase-adminsdk-fbsvc@gior-tecnicos.iam.gserviceaccount.com`.
- **Archivo para Google Play** (`.aab`, versión 1.1.0, código 2): build `e843b15e-e368-4b04-a520-57388334fdc4`, 31/12/2026. El enlace vence el 30/01/2027; si vence, se arma otro.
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
| `gior-vehiculos` | 11:23 | Avisos de fechas de los vehículos (ADR 156) |
| `gior-atrasos` | 11:33 | Avisos de OT vencidas y de ropa o EPP para reponer (ADR 074) |
| `gior-copias` | 12:07 | Avisa si falta la copia de seguridad del día (ADR 178) |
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
4. Lo probado se une a `main`. **Unir a `main` publica solo el panel** (Vercel). Las migraciones **no** se aplican
   solas: van antes a producción, con el conector de Supabase o como dice §7, y recién después se une.
5. La app del celular se publica con EAS Update (cambios de JavaScript) o un APK nuevo (cambios nativos), con
   `eas-cli` y la llave de Expo del entorno (§2).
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
                      supabase/ (real) y demo/ (datos de prueba en memoria), un archivo por tema (ADR 197)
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

## 9. Qué está hecho, qué se decidió y qué sigue (al 2026-12-31)
**Base de lo hecho hasta mediados de diciembre** (lo posterior está en §10, ordenado por tema, y en §11):
empresas (alta por el superadministrador, ADR 034), locales con ubicación y QR,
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

**El dueño decidió (2026-12-07):** por ahora no correo propio (SMTP; las invitaciones van por WhatsApp) ni plan Pro de Supabase; no quiere dominio propio ni cuenta de Apple (la app es solo Android).

**Estado al 31/12/2026:** todo publicado hasta el ADR 197, base con todas las migraciones aplicadas (la última,
`20261231004000`), app al día por EAS y tareas programadas sin fallas. Auditoría técnica y auditoría de diseño,
terminadas. En la base figura una migración más que en el repositorio: `enlace_nueva_clave` quedó registrada dos veces
(`20261216000600` y `20261216101704`); no falta ninguna. Copias de seguridad diarias al Drive del dueño, con una recuperación completa probada el 30/12.
El sistema sigue en **modo prueba**. Las listas viejas de pendientes de diciembre se revisaron una por una: lo que no
aparece abajo ya está hecho (detalle en §11).

**Tiene fecha:**
- **31/12/2026 a la mañana:** comprobar en el Drive del dueño la primera copia automática de la madrugada.
- **Antes del 14/01/2027:** armar otra APK o publicarla en GitHub (§2.2, punto 7). Si no, `/app` deja de bajarla.
- **Fines de marzo de 2027:** repetir la prueba de recuperar una copia (`docs/copias/README.md`).

**Espera una respuesta del dueño:**
- **Validar una OT:** hoy validan el Gerente y el Jefe de área. Se le ofreció que se valide sola con la firma conforme
  del local, o que también valide el Coordinador regional en sus locales. Sin respuesta: queda como está.

**Lo hace el dueño:**
- GitHub → Settings → Code security: prender *Dependabot alerts* y *Secret scanning*.
- Cargar `ANTHROPIC_API_KEY` en Vercel si quiere la sugerencia de la IA en los tickets (ADR 099).
- Elegir quiénes integran las áreas Pañol y Compras: no tienen a nadie, y sus avisos van a quien tenga el permiso.
- Al usarlo en los locales de verdad: Vercel Pro (Hobby no permite uso comercial).

**Técnico, sin urgencia:**
- `pnpm audit`: quedan `domutils`/`css-what` (por `react-native-svg`) y `minimatch` (por Expo). No viajan en la app ni están
  en el panel; se van cuando esos paquetes se actualicen. Los demás se cerraron el 31/12 (Vitest 4.1.12 y `pnpm.overrides`
  de `node-forge`, `ws` y `js-yaml`). Expo sube de versión con la próxima APK, no por EAS: sus piezas van adentro de la APK.
- Probar en un celular real los botones de Android y el teclado (ADR 188) y los avisos del portal (ADR 125).
- Quedaron sin uso en la base `ot_comentarios` (ADR 191) y `revisiones_informe` (ADR 190); no se borran por el historial.
- Ramas viejas sin unir: comparadas el 31/12, no hay trabajo perdido. El dueño dio el visto bueno para borrarlas, pero el
  entorno de Claude no puede borrar ramas (403): se borran a mano en GitHub › Branches. Último commit de cada una, por si hiciera falta: `capturas/portal-antes` `1a9d841`, `capturas/portal-antes-salida`
  `c385978`, `capturas/portal-despues` `69fb023`, `capturas/portal-despues-salida` `176f344`, `ccr-af4587a1-2x0fhn`
  `b2ab7a6`, `claude/historial-plegable` `38604c9`, `claude/reporte-guiado` `bc57c6e`, `epp-reposicion` `6d10037`.

## 10. Para seguir desde otro chat (al 2026-12-31)
Esto es lo que vale **hoy**, ordenado por tema. El detalle de cada día, tal como se fue anotando, está en
`docs/bitacora/detalle-diciembre-2026.md`. Cada decisión tiene su ADR y cada día su renglón en §11. Lo que está
pendiente y lo que espera al dueño está en §9.

### 10.1 Cómo se trabaja con el dueño
- Siempre en castellano rioplatense, con voseo, corto y en lista.
- **No hacerle preguntas con opciones ni con botones.** Si hace falta preguntar, se pregunta en texto
  común. "Dale", "Ok" y "Seguí" quieren decir que se siga.
- **Todo va a producción sin preguntar:** migraciones, unir a `main` y actualización EAS de la app. Se le avisa
  después. El sistema está **en modo prueba**: el dueño avisa cuándo se instala con la gente. No pedirle que instale
  la app ni recordárselo.
- Ser proactivo: proponer y hacer lo que convenga. Cuidar el diseño: antes de entregar, sacar capturas a 390 y a
  1440 y mirarlas, y **hacer la tarea de punta a punta con datos**, como el técnico, con una captura por paso
  (doc 11 §13, ADR 196; en la app, con `apps/mobile/revision/`, ADR 198; en el portal, `apps/web/revision/portal.cjs`, ADR 199).
- **Antes de agregar o volver a poner un campo, buscar en los ADR si el dueño lo sacó** (ADR 199): una auditoría no da
  vuelta una decisión suya sin preguntarle. Mirar la pantalla quieta no alcanza.
- Avisos y listas: tarjetas de color con ícono, agrupadas por día, con lo no leído resaltado (ADR 161 y 182).
- **Toda lista desplegable tiene buscador**, y ningún buscador mira tildes ni mayúsculas (`coincideTexto`, ADR 200).
- El **Encargado de local es un cliente interno:** el portal le habla en palabras simples y sin datos técnicos.
- Nada de textos de ayuda que no ayudan. En el legajo, solo los datos que pidió el dueño (se sacaron DNI, domicilio y
  similares: no volver a agregarlos).
- **Nunca pedir claves por el chat.** Se guardan con el formulario seguro del entorno o en cada servicio.
- Si algo no se puede hacer desde la nube, decirle cómo conectar la herramienta.
- Al terminar cada parte, en este orden:
  1. pruebas;
  2. migración a producción;
  3. bitácora (§10 y §11) y manual;
  4. unir a `main`;
  5. revisar que Vercel quede READY;
  6. si cambió la app, actualización EAS y renglón en §2 y §12.

### 10.2 Cómo se publica cada cosa (comprobado el 31/12)
- **Base:**
  - primero `pnpm test:db` en verde;
  - después se aplica con el conector de Supabase (`execute_sql`, dentro de `begin … commit`) o con
    `scripts/produccion/aplicar_migraciones.py`;
  - con el conector, hay que anotar a mano la fila en `supabase_migrations.schema_migrations`.
  - Para cambiar una función que ya existe: `pg_get_functiondef` + `replace` + `execute`, y comparar el md5 de
    `prosrc` con la base de prueba.
- **Panel:** se publica solo en Vercel al subir a `main` (unos 5 minutos). Revisar con el conector de Vercel que el
  último de producción quede READY.
- **App:** `eas-cli update --channel preview --environment preview --platform android` desde `apps/mobile`, con la URL
  y la clave pública de `eas.json`. La llave de Expo la pone el proxy del entorno (`EXPO_TOKEN=proxy-injected`); no
  gasta minutos del plan. APK nuevo solo si cambia algo nativo (§2.2).
- **Errores automáticos:** al empezar, correr `scripts/produccion/errores_a_github.py`. Si el proxy no deja llegar a
  `api.supabase.com`, leer `public.errores_grupos` (estado `nuevo`) con el conector y los issues con `gh api`.
- **Pruebas:**
  - del panel: build demo y Playwright con `--project=flujos` (327 pruebas, ~6 min);
  - de la base: más de 1800 pruebas pgTAP.
  - Mientras se trabaja, `e2e:cambios`. **No usar prettier:** el repo no lo tiene y reformatea archivos enteros.
- **Para ver la app sin celular:**
  1. crear una ruta temporal en `apps/mobile/src/app/`;
  2. compilar con `npx expo export --platform web`;
  3. servirla con `npx serve -s` y sacar las capturas con Playwright;
  4. borrar la ruta temporal.
- Otra sesión de Claude ("auditoría técnica") trabaja en el mismo repositorio: antes de unir, siempre
  `git fetch` + `merge origin/main`.

### 10.3 Mapa por tema (qué hay y dónde está)
**Órdenes de trabajo (OT)**
- Nueva OT con técnico y local arriba. Fecha y hora van separadas; "sin hora" es 00:00 de Argentina (ADR 133).
  También se crea desde un ticket, y varios tickets entran en una OT (ADR 108 y 118).
- **App:** la OT se completa en una sola pantalla (ADR 149, `apps/mobile/src/app/ot/[id].tsx`), con:
  - los formularios en tarjetas, materiales usados, comentarios del trabajo y la firma del local y la del técnico;
  - un borrador que queda en el celular;
  - finalizar, que entra a la cola y llega a `finalizar_ot_app`.
  - Base: `cierres_ot` y `ot_materiales_usados`. El panel lo muestra en **Cierre del técnico**.
- **OT más simple (ADR 191):**
  - la firma del local es igual en la app, el panel y el portal: nombre, conforme o no, comentario (obligatorio si
    no quedó conforme) y firma;
  - ya no se piden cargo ni puntaje;
  - la OT no tiene comentarios: lo que haya que decir va en la descripción;
  - la app no muestra Datos de la OT ni Técnicos asignados, y Fotos y archivos es solo para ver;
  - tampoco hay **Comentarios del trabajo** al cerrar (ADR 193): lo que pasó va en el formulario.
- El técnico ve lo que contó el local y conversa con él desde la OT (ADR 137 y 138, `ficha_ot_app`).
- OT asignada con alarma insistente cada 2 minutos (ADR 130). Validan el Gerente y el Jefe de área.
- Recorridas con Tareas a programar y Equipos del local: generan tickets solas (ADR 114 y 115).

**Portal del local** (`/local`, el mismo enlace del panel)
- Inicio con botones, pedidos, técnicos del local y próximas visitas (ADR 128).
- Reportar un problema en una pantalla, con urgencia calculada y peligro (ADR 131 y 135; sin videos desde el ADR 153).
- Firma en tarjeta, en palabras simples (ADR 181), y WhatsApp con quien está de turno (ADR 157).
- El encargado solo entra al portal (ADR 134) y los técnicos solo a la app (ADR 136, `/solo-app`).

**App de técnicos** (Expo SDK 58, `apps/mobile`)
- Inicio con botones y burbujas (ADR 121).
- Almanaque de OT (ADR 146), Mis turnos y Mis locales.
- Pedir materiales: unidad elegida de una lista de 35, con buscador; cada pedido entra una sola vez aunque se
  reintente (ADR 189 y 192).
- Materiales (en la OT, en Pedir y en el informe): cada uno se **confirma** y queda como renglón con Editar y Quitar
  (`useRenglones`, ADR 196). Toda lista que se carga a mano usa este patrón.
- Herramientas y EPP: **Pedir más días** de un préstamo; el pañol contesta desde la ficha (ADR 195).
- Letra Atkinson, la del panel: usar `Text` y `TextInput` de `@/components/texto` (ADR 194).
- Panel: el acceso a datos está en `lib/datos/supabase/` y `lib/datos/demo/`, un archivo por tema; un método nuevo va en los dos (ADR 197).
- Índices: solo los de búsquedas medidas; el aviso de Supabase por las demás relaciones se deja a propósito (ADR 197).
- Informe diario (ADR 144): tareas propias con materiales y pedido (ADR 150 y 151) y "Tus locales" primero (ADR 189).
- Sin señal: se guarda en una cola y se vuelve a mandar (ADR 062 y 177). Botones de Android y teclado (ADR 188,
  falta probarlo en un celular real).
- Avisos en tarjetas (ADR 161), firma de entregas y devoluciones (ADR 159 y 160), y vehículos y cuadrillas (ADR 154 a
  156).

**GPS, llegadas y seguimiento**
- Posición cada 2 minutos, aunque la app esté cerrada. Se guarda 15 días (ADR 047 y 090).
- Llegadas y salidas automáticas por cercanía al local (ADR 145). Cada celular cuenta por separado (ADR 148). Ya no hay
  **Llegué / Me fui**.
- Seguimiento por técnico (ADR 152): 24 horas, turnos publicados o el horario de la empresa. Ojo: desde el 22/12, los
  30 técnicos tienen **Seguir las 24 horas** tildado para probar; después se ajusta técnico por técnico.

**Turnos y agenda**
- Planilla del mes con fichas de color (ADR 092). Los turnos se publican desde un borrador y se avisa a cada técnico
  (ADR 147).
- Agenda como almanaque (ADR 127). Feriados nacionales en `packages/shared/src/feriados.ts`.

**Pedidos, pañol y stock**
- Pedidos y entregas en una pantalla (ADR 169, `public.pedidos()`). No hay autorizaciones y se entrega aunque no
  figure stock (pedido del dueño).
- Entregas parciales (ADR 129) y mostrador del pañol (ADR 184). Herramientas con código, préstamos con firma y
  auditorías (ADR 036 y 041).
- En Gior no se controla el stock (`usa_stock` falso): el menú dice **Artículos**.
- Proveedores asignables a una OT, sin precios (ADR 164).

**Oficina (panel)**
- Inicio con lo de hoy, y Tickets y OT con pestañas (ADR 183 y 187).
- Informe diario por técnico, **sin revisión** (ADR 190).
- Reportes de gerencia y tableros (ADR 049 y 117).
- Editor de formularios nuevo (ADR 175). Ayuda con el manual (ADR 173; regenerar con `node apps/web/scripts/manual.mjs`).
- Roles (ADR 166): **Gerente** (antes Administrador), **Jefe de área** (antes Coordinador; por ahora con los mismos
  permisos que Gerente), **Coordinador regional** (antes Supervisor regional; ve a sus técnicos, ADR 132 y 165),
  Técnico y Encargado de local. En el código, buscar roles por `clave`, no por nombre.

**Seguridad, copias y calidad**
- Permisos rápidos (`privado.empresas_con` y similares, ADR 176) y política de contenido (ADR 186).
- Contraseñas fáciles rechazadas y `pnpm lint` en CI.
- Copia de seguridad diaria al Drive del dueño (ADR 178, `docs/copias/README.md`), con recuperación completa probada
  el 30/12.
- Repositorio **público** desde el 19/12 para que GitHub Actions no cobre: sin claves en el código, y los issues
  `error-automatico` también se ven.

### 10.4 Datos cargados en producción
- **Empresa Gior:** 66 locales con ubicación (59 validados contra la lista del Drive del grupo), marcas con logo,
  20 especialidades y 98 tipos de equipo.
- **Personal:** el organigrama de mantenimiento (30 personas, 17/12) más 3 técnicos nuevos (24/12). Se entra con
  usuario y **Enlace por WhatsApp**. Las cuentas sin mail son `<usuario>@sin-mail.invalid`.
- Los 3 Coordinadores regionales tienen los 66 locales: conviene achicarlos a su grupo.
- Todavía no hay usuarios con rol Encargado de local.
- **Inventario (24/12):** 600 equipos de aire y frío en 49 locales (faltan marca, modelo y número de serie),
  136 herramientas y 40 artículos.
- **Información del grupo:** carpeta "INFO - CONSULTORA GIOR" del Drive, de solo lectura (locales, horarios,
  organigramas). Las franquicias (30) no se cargan, porque no las mantiene el equipo propio. Tampoco se cargan los de
  Centro y Arquitectura.
- Datos para acomodar (los tiene el dueño): OT-000003 asignada a una cuenta de baja, depósitos "DEPOCITO" y el logo
  de la empresa sin cargar.

### 10.5 Lo que se sacó o cambió (para no rehacerlo)
- **Llegué / Me fui** → automático por GPS (ADR 145).
- **Mis OT** → Almanaque (ADR 146).
- **Videos** en el reporte → apagados (`VIDEOS_HABILITADOS = false`, ADR 153). Fotos a 1280 px.
- **Marcar revisado** el informe diario y el cuadro "Días con actividad" → sacados (ADR 190). La tabla
  `revisiones_informe` queda sin uso.
- **Comentarios de la OT** → sacados (ADR 191). La tabla `ot_comentarios` queda sin uso.
- **Comentarios del trabajo** al cerrar la OT → sacados de la app (ADR 193). `cierres_ot.comentario` queda para lo
  ya cerrado.
- **Cargo y calificación** en la firma del local → sacados (ADR 191). Las columnas quedan para lo ya firmado.
- **Autorizaciones de pedidos** → no hay (ADR 169). `/admin/entregas` lleva a Pedidos.
- **Mails desde el servidor y correo propio** → no (el dueño invita por WhatsApp). "Pedir por mail" arma el mail en el
  equipo de quien lo usa (ADR 143). Conectar el mail de la empresa no es un pedido de este proyecto.
- **Doble verificación al entrar** → decidido no hacerla (ADR 033).
- **Dominio propio, cuenta de Apple y plan Pro de Supabase** → no, por ahora (la app es solo Android).
- **`loading.tsx` en el panel** → no usar: las pantallas sin permiso responderían 200 en vez de 404 (ADR 100).
- **`next/link` directo** → no usar: va `@/componentes/Enlace`, sin precarga (ADR 101).

### 10.6 Lo que sigue abierto
- **Sensores IoT de ESP Design:** no hay nada construido ni dispositivos comprados. Ver
  `docs/integraciones/espdesign-sensores.md`. Las alarmas se configuran en Gior, no en el proveedor.
- **Descontar stock con lo que usó el técnico:** queda para cuando el técnico tenga stock propio (ADR 149).
- **Probar en celulares reales:** botones de Android y teclado (ADR 188), avisos del portal (ADR 125) y llegadas
  automáticas con un técnico en un local (ADR 145).
- Lo demás (fechas, lo que hace el dueño y lo técnico sin urgencia) está en §9.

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
| 2026-12-15 | Pruebas de Solicitudes arregladas (campo Comentario repetido y flujos que dependían del stock). Revisión como admin: panel sin errores, simulaciones en producción con rollback, hallazgos en §10 (hoy en `docs/bitacora/detalle-diciembre-2026.md`). |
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
| 2026-12-24 | **Carga de inventario y personal desde planillas** en producción: 600 equipos, 136 herramientas, 40 artículos con stock y 3 técnicos nuevos (§10.4). |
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
| 2026-12-31 | **Bitácora ordenada:** el §10 pasó a estar por tema (cómo se trabaja, cómo se publica, mapa por tema, datos cargados, lo que se sacó y lo abierto). El detalle por fecha quedó en `docs/bitacora/detalle-diciembre-2026.md`. |
| 2026-12-31 | **Sin Comentarios del trabajo** (ADR 193): la app cierra la OT sin esa tarjeta; el panel los muestra solo en OT viejas. Sin migraciones. App por EAS. |
| 2026-12-31 | **Materiales que se confirman** (ADR 196): en la OT, en Pedir y en el informe, cada material se confirma y queda como renglón. Doc 11 §13 suma el recorrido de punta a punta con datos. App por EAS. |
| 2026-12-30 | **Resto de la auditoría técnica** (ADR 186, migración `20261230007000`): pantallas que piden solo lo que muestran, política de contenido, contraseñas fáciles rechazadas, revisor de código en CI, limpieza del registro de tareas y pruebas que no fallan a la madrugada. Primera recuperación completa de una copia: salió bien. |
| 2026-12-31 | **APK nueva** (build `b7cde36d`, versión 1.1.0): `/app` baja la nueva; vence el 14/01/2027. Se arma con `eas-cli build` y la llave de Expo del entorno. |
| 2026-12-31 | **Bitácora puesta al día**: pendientes reales en §9, tareas y funciones que faltaban en §2, cómo van las migraciones en §2.3 y actualizaciones anteriores de la app en §12. |
| 2026-12-31 | **App: un pedido de materiales entra una sola vez** aunque se corte la señal (ADR 192, migración `20261231002000`, aplicada en producción); por EAS. |
| 2026-12-31 | **Pedir más días** para una herramienta prestada, desde la app (ADR 195, migración `20261231003000`, aplicada en producción), la **letra del panel en la app** (ADR 194) y herramientas de armar y probar la app al día (Vitest 4). App por EAS. |
| 2026-12-31 | **Acceso a datos por tema e índices** (ADR 197, migración `20261231004000`, aplicada en producción): los dos archivos largos del panel pasan a 21 temas cada uno, sin cambios a la vista, y seis índices medidos. Últimos puntos de la auditoría técnica. |
| 2026-12-31 | **Lo pedido en la OT y buscar sin tildes** (ADR 200): la OT de la app muestra lo pedido como lista, con su estado, y se vuelve a ella al enviar; el panel suma **Materiales pedidos** en la ficha de la OT; todos los buscadores usan `coincideTexto` y el revisor de código lo exige. Recorrido nuevo `pedir-desde-la-ot`. Sin migración. |
| 2026-12-31 | **Revisión del portal tarea por tarea** (ADR 199): Reportar un problema vuelve al ADR 157 (sin peligro, funciona ni venta; Prioridad en lista), que el ADR 181 había dado vuelta sin pedido del dueño. Arreglos: rojo que no se iba, aviso de pedido abierto del mismo equipo, firma que pide todo de una vez, pedido resuelto con "Cerrar pedido", contacto repetido. Herramienta `apps/web/revision/portal.cjs`. Por Vercel. |
| 2026-12-31 | **Revisión de la app: devolución de herramientas** (ADR 198, segunda vuelta): recorrido nuevo de pedir más días, firmar y objetar devoluciones. En entregas y devoluciones, el aviso de firma o motivo que falta sale al lado del recuadro. Por EAS. |
| 2026-12-31 | **Revisión de la app tarea por tarea** (ADR 198): herramienta `apps/mobile/revision/` (Supabase de mentira y recorridos con captura por paso). Arreglos: error crudo del GPS, orden de "Lo que sigue", estado A medias/Completo del formulario, ayuda de la OT pausada. Por EAS. |
| 2026-12-31 | **App: el teclado ya no tapa el botón de abajo** ni el casillero que se escribe (corrección del ADR 188, con captura de un celular real): la barra de Android se descontaba dos veces. Vale para todas las pantallas; por EAS. |
| 2026-12-31 | **Google Play** (ADR 201): política de privacidad pública en `/privacidad`, aviso antes del permiso de ubicación, ícono propio, menos permisos y todo lo que piden los formularios en `docs/google-play/`. App creada en Play Console y publicada en prueba interna, solo para el dueño. Prueba cerrada (grupo de Google, enlace para compartir) **enviada a revisión de Google el 31/12/2026**; todo el proceso, en §13. Se creó la empresa "Prueba Google Play" con un técnico inventado para los revisores: no borrarla. |
| 2026-12-31 | **Tickets técnicos** (ADR 202, migración `20261231005000`, aplicada en producción): el técnico reporta desde la app (Informe diario y OT, también sin señal) un problema que no puede resolver; el panel los separa con **Origen**; el coordinador regional gestiona los tickets de sus locales y crea la OT; el encargado los ve sin firmar ni cerrar. Prueba pgTAP 116 y recorrido `problema`. Por EAS. |

## 12. Actualizaciones anteriores de la app (EAS Update, canal preview)
De la más nueva a la más vieja. La última está en §2.

- 31/12/2026, desde `main` (`076c600`, **aviso de ubicación y privacidad**, ADR 201), en `preview` (grupo `58313f12`) y `production` (grupo `98127548`).
- 31/12/2026, desde `main` (`93cef92`, **lo pedido en la OT y buscar sin tildes**, ADR 200), con `eas-cli` (grupo `3260ea0b`).
- 31/12/2026, desde `main` (`a298b23`, **devolución de herramientas**, ADR 198), con `eas-cli` (grupo `a72320b3`).
- 31/12/2026, desde `main` (`553ae13`, **revisión tarea por tarea**, ADR 198), con `eas-cli` (grupo `f6d2fdf4`).
- 31/12/2026, desde `main` (`dc59f4e`, **el teclado no tapa el botón de abajo**, ADR 188), con `eas-cli` (grupo `0e6f802e`).
- 31/12/2026, desde `main` (`71355cc`, **materiales que se confirman**, ADR 196), con `eas-cli` (grupo `e04c1b7c`).
- 31/12/2026, desde `main` (`d1be703`, **pedir más días y letra del panel**, ADR 194 y 195), con `eas-cli` (grupo `bf37260b`)
- 31/12/2026, desde `main` (`7b9e454`), con `eas-cli` (grupo `92f18a5c`): repite la anterior; el mensaje dice "Pedir más días" pero no lo trae
- 31/12/2026, desde `main` (`86cbce6`, **sin comentarios del trabajo**, ADR 193), con `eas-cli` (grupo `0e584162`)
- 31/12/2026, desde `main` (`8c918a1`, **un pedido entra una sola vez**, ADR 192), con `eas-cli` (grupo `fc62171d`)
- 31/12/2026, desde `main` (`1198425`, **OT más simple**, ADR 191), con `eas-cli` (grupo `968959fc`)
- 31/12/2026, desde `main` (`010fc68`, **tus locales primero y unidad como lista**, ADR 189), con `eas-cli` (grupo `0963e5c9`)
- 31/12/2026, desde `main` (`e054608`, **botones de Android y teclado**, ADR 188), con `eas-cli` (grupo `5f2385a9`)
- 30/12/2026 (19:35), desde `main` (`4e43343`, **oficina y auditoría técnica**, ADR 183 y 186), con `eas-cli` y la llave de Expo guardada en el entorno (no gasta minutos del plan; el workflow quedó sin minutos hasta el 01/01/2027)
- 30/12/2026 (10:29), `88a11cb` (**app más fácil y avisos**, ADR 180 y 182)
- 30/12/2026 (08:27), `9013708` (**aviso de copias**, ADR 178)
- 30/12/2026 (07:51), `2076427` (**Volver a mandar**, ADR 177)
- 29/12/2026 (15:59), desde `main` (`ecd68eb`, **documentación del vehículo**, ADR 174)
- 29/12/2026 (13:52), `b1ae939` (**listas con Buscar**, ADR 171)
- 29/12/2026 (13:36), `33e1556` (**tareas para tildar**, ADR 170)
- 29/12/2026 (13:20), desde `main` (`aa807bf`, **pedidos y entregas en una pantalla**, ADR 169)
- 29/12/2026 (12:14), workflow corrido por Claude desde `main` (`8e8a795`, **observaciones al pedir desde la app y al firmar**, ADR 167)
- 29/12/2026 (11:50), `7a13758` (**observaciones en los pedidos**, ADR 167)
- 29/12/2026 (11:37), `e0d8dc0` (**proveedores y roles con nombre nuevo**, ADR 164 a 166)
- 22/12/2026 (15:53), `9008a64` (**sin videos y fotos más livianas**, ADR 153)
- 22/12/2026 (07:47), `93fe792` (seguimiento por técnico, ADR 152)
- 21/12/2026 (19:18), `24cef25` (solicitud unida a la tarea, ADR 151)
- 21/12/2026 (17:22), `d191abe` (materiales y solicitudes en el informe diario, ADR 150)
- 21/12/2026 (17:02), `7e15709` (OT en una pantalla, ADR 149)
- 21/12/2026, `339a44f` (publicar turnos e id del celular, ADR 147 y 148)
- 21/12/2026 (13:29), `271de27` (llegadas automáticas y Almanaque)
- 21/12/2026 (12:01), `539e71d` (**Informe diario**)
- 19/12/2026 (11:48), `4a71cef` (campo **Usuario o mail**)
- 19/12, la corrió Matías desde expo.dev (arreglo del checklist)

## 13. Google Play Store (todo el proceso, al 2026-12-31)
Para qué: que los técnicos instalen **Gior Técnicos** desde Play Store con un enlace, sin cargar mails uno por uno.
Los textos y respuestas exactos de cada formulario están en [`docs/google-play/README.md`](google-play/README.md); el porqué, en
[ADR 201](decisiones/201-preparar-google-play.md). Acá no van contraseñas: el repositorio es público.

### 13.1 Dónde quedamos
**Enviada a revisión de Google el 31/12/2026 a las 11:50** (hora argentina), 13 cambios juntos. Pasó las verificaciones
automáticas y espera la revisión. Google avisa que suele tardar 7 días o menos; con ubicación en segundo plano puede llevar
varias semanas. La respuesta llega por mail al dueño y a Play Console.

| Canal | Estado | Quién la instala |
|---|---|---|
| Prueba interna | Publicada (versión 2, 1.1.0), sin revisar | Solo los mails de la lista "Prueba interna Gior" (1: el dueño), hasta 100 |
| Prueba cerrada (Alpha) | **En revisión** | Cualquiera que se una al grupo de Google, en Argentina |
| Producción (abierta a todos) | No se puede pedir todavía | Cualquiera |

### 13.2 Enlaces
| Qué | Enlace |
|---|---|
| Play Console, la app | https://play.google.com/console/u/0/developers/5535015384775372616/app/4975033967583797747/app-dashboard |
| Estado de la revisión (*Descripción general de la publicación*) | https://play.google.com/console/u/0/developers/5535015384775372616/app/4975033967583797747/publishing |
| Prueba cerrada en Play Console | https://play.google.com/console/u/0/developers/5535015384775372616/app/4975033967583797747/tracks/4698594860607954215 |
| **Para la gente, paso 1:** unirse al grupo | https://groups.google.com/g/gior-tecnicos |
| **Para la gente, paso 2:** instalar (anda cuando Google apruebe) | https://play.google.com/apps/testing/ar.gior.tecnicos |
| Ficha en la tienda (desde el celular, ya unido) | https://play.google.com/store/apps/details?id=ar.gior.tecnicos |
| Prueba interna (solo mails de la lista) | https://play.google.com/apps/internaltest/4700470779041169656 |
| Descarga directa, fuera de Play Store | https://mantenimiento-gior.vercel.app/app |
| Política de privacidad | https://mantenimiento-gior.vercel.app/privacidad |
| Video de la ubicación (YouTube, "No listado") | En el documento privado de claves del dueño (Drive) |

### 13.3 Datos
- **Cuenta de desarrollador:** `MATY2186`, personal, id `5535015384775372616`. Entra con la cuenta de Google del dueño.
- **App:** paquete `ar.gior.tecnicos`, id `4975033967583797747`. Categoría Negocios, gratis, español (Latinoamérica), 18 años o más.
- **Canales:** interna `4700470779041169656`, cerrada Alpha `4698594860607954215`.
- **Archivo subido:** build de Expo `e843b15e-e368-4b04-a520-57388334fdc4` (perfil `production`, commit `076c600`), Android 7 (API 24) o más.
- **Firma:** la de Google. Por eso no se instala encima de la APK de descarga directa: hay que **desinstalar una para poner la otra**
  (antes, mandar lo pendiente, porque se pierde).
- **Grupo de Google:** "Gior Tecnicos", `gior-tecnicos@googlegroups.com`. Cualquiera puede unirse. El dueño lo administra con su cuenta.
- **Mail de contacto público:** el del dueño (lo eligió él).

### 13.4 Lo que se hizo, en orden (31/12/2026)
1. Se preparó la app (ADR 201): política de privacidad, aviso "Tu ubicación en el trabajo" antes de pedir el permiso, ícono propio,
   menos permisos, imágenes y textos. Se armó el archivo `.aab` y se publicó la actualización en los dos canales de EAS.
2. El dueño entró a su cuenta en una computadora compartida y aceptó los contratos. Se creó la app y se publicó en prueba interna.
3. El dueño pidió un enlace para compartir: se eligió **prueba cerrada con grupo de Google**. Abrirla a todos de entrada no se puede.
4. Para los revisores se creó la empresa **"Prueba Google Play"**: 2 locales, 1 equipo, 3 OT, el técnico `revisor.google` y un
   gerente sin contraseña que asignó las OT. Se comprobó que no ve nada de Gior. Tiene el seguimiento prendido las 24 horas para que vea **Permitir ubicación**.
5. Se completaron los 12 formularios de contenido. Clasificación: todas las edades (el dueño autorizó aceptar las condiciones de IARC).
6. Ficha de la tienda con textos, ícono, portada y 4 capturas. El ícono y la portada van declarados como **hechos con IA** (autorizado por el dueño).
7. El dueño creó el grupo pasando el "No soy un robot" y grabó el video. Se recortó a 16 segundos con el editor de YouTube.
8. Con su autorización se envió todo a revisión. La computadora compartida se borró: para volver a entrar hay que iniciar sesión otra vez.

### 13.5 Lo que sigue
1. **Llega el mail de Google.** Si rechaza o pide algo: leer el motivo en Play Console, corregir y reenviar.
2. **Si aprueba:** comprobar los dos enlaces en un celular y pasárselos al dueño. Él decide a quién y cuándo.
3. **Cada persona:** se une al grupo e instala, las dos cosas con la **misma cuenta de Google** del celular. Si tenía la APK, primero la desinstala.
4. **Para abrirla a todos:** 12 personas anotadas en la prueba cerrada durante 14 días seguidos y después **Solicitar acceso a producción**
   ([regla](https://support.google.com/googleplay/android-developer/answer/14151465?hl=es-419)). Tiene otra revisión.

### 13.6 Para no tropezar
- **No borrar** la empresa "Prueba Google Play", sus usuarios, el video de YouTube, el grupo ni la página `/privacidad`: Google los usa en cada revisión.
- Si cambia la clave de `revisor.google`, cambiarla también en Play Console (*Contenido de la app → Detalles de acceso*).
- **"No se puede descargar"** en la prueba interna: le pasó al dueño a la hora de publicarla, con la APK ya desinstalada. Lo más probable es la
  demora de la primera publicación ([puede tardar horas](https://support.google.com/googleplay/android-developer/answer/9845334?hl=es-419)); **no está confirmado**: falta volver a probar.
- El nombre "ar.gior.tecnicos (unreviewed)" es normal hasta que Google la revise.
- Si se cambia qué datos guarda la app o cómo usa la ubicación, actualizar la política, *Seguridad de los datos* y las declaraciones de permisos.
- **Actualizaciones:** los cambios comunes van por EAS a `preview` y `production` y llegan solos, sin pasar por Google. Solo un cambio nativo pide otro `.aab`,
  subirlo a la prueba cerrada y otra revisión.
- **iPhone:** Google Play no sirve; es otro proceso, con Apple, que no se empezó.
