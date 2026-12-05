# 04 – Arquitectura

## 1. Vista general

```
                    ┌────────────────────────────┐
  Administración ─▶ │  Panel web (Next.js)       │──┐
  Encargados     ─▶ │  Portal encargados (PWA)   │  │   HTTPS
                    └────────────────────────────┘  │
                                                    ▼
                    ┌────────────────────────────────────────────────┐
                    │ Supabase                                        │
                    │  • PostgreSQL + RLS (seguridad por filas)       │
                    │  • Auth (usuarios, invitaciones)                │
                    │  • Storage privado (fotos, archivos, firmas)    │
                    │  • Edge Functions (push, PDFs, tareas programadas)│
                    │  • Cron (generación de preventivos, alertas)    │
                    └────────────────────────────────────────────────┘
                                                    ▲
                    ┌────────────────────────────┐  │
  Técnicos       ─▶ │ App móvil (Expo / React    │──┘
                    │ Native) + base local       │
                    └────────────────────────────┘
                               ▲
                               │ push (Expo Push → FCM / APNs)
```

## 2. Tecnologías elegidas

| Capa | Tecnología | Motivo |
|------|-----------|--------|
| Lenguaje | TypeScript (estricto) | Un solo lenguaje en web, app y validaciones; errores detectados antes de ejecutar |
| Panel y portal web | Next.js (App Router) + React | Estándar del mercado, buen soporte, hosting simple |
| Componentes UI | Tailwind CSS + shadcn/ui | Accesibles, consistentes y fáciles de modificar |
| Formularios UI | React Hook Form + Zod | Validación compartida cliente/servidor |
| Backend | Supabase (PostgreSQL gestionado) | Base relacional robusta, RLS, auth, storage y funciones en un solo servicio |
| App móvil | Expo (React Native) | App nativa Android/iPhone, push confiable, cámara, GPS en segundo plano, sin conexión |
| Base local (app) | SQLite (expo-sqlite) + cola de sincronización | Trabajo sin conexión |
| Mapas | Google Maps Platform o Mapbox (geocodificación + mapas) | Dirección → coordenadas, mapas en panel y app |
| PDFs | Generación en servidor (Edge Function) | Comprobantes de entrega, remitos, formularios |
| Notificaciones | Expo Push Notifications (FCM/APNs) + email (Resend o similar) | Push visible y silencioso; emails transaccionales |
| Monorepo | pnpm + Turborepo | Código compartido entre web y app |
| Hosting web | Vercel | Despliegue automático por rama, previews por PR |
| Pruebas | Vitest, pgTAP, Playwright, Maestro (app) | Unitarias, base de datos/RLS, extremo a extremo |
| Monitoreo | Sentry | Errores en web, app y funciones |
| CI/CD | GitHub Actions | Pruebas y despliegue automáticos |

Las decisiones y sus alternativas están en [decisiones/](decisiones/).

## 3. Estructura del repositorio

```
Mantenimiento-Gior/
├── apps/
│   ├── web/                 Next.js: /admin (panel), /local (portal encargados), /api
│   └── mobile/              Expo: app de técnicos
├── packages/
│   ├── shared/              Esquemas Zod, tipos, catálogo de permisos, tipos de campo,
│   │                        motor de formularios (definición + validación), recurrencias
│   ├── acciones/            Acciones de negocio (crear OT, asignar, entregar…) usadas por web, API y agente IA
│   ├── ui/                  Componentes compartidos del panel
│   └── db/                  Tipos generados de la base y cliente tipado
├── supabase/
│   ├── migrations/          Migraciones SQL versionadas (tablas, RLS, funciones, triggers)
│   ├── tests/               Pruebas pgTAP (RLS, funciones)
│   ├── functions/           Edge Functions (push, ubicación a demanda, PDFs, cron)
│   └── seed.sql             Datos de ejemplo para desarrollo
├── docs/                    Este documento de ingeniería
├── .github/workflows/       CI/CD
├── CLAUDE.md                Contexto y reglas para Claude Code
└── turbo.json, pnpm-workspace.yaml, package.json
```

## 4. Componentes clave

### 4.1 Seguridad en la base de datos
Toda regla de acceso vive en PostgreSQL mediante RLS y la función `tiene_permiso(...)` (ver doc 06).
Aunque alguien llame a la API directamente, la base solo devuelve lo que su rol permite.

### 4.2 Capa de acciones de negocio (`packages/acciones`)
Cada operación importante (crear OT, asignar técnico, cambiar estado, registrar entrega, derivar solicitud) es una
función con: validación Zod → verificación de permiso → transacción → auditoría → notificaciones.
La usan el panel, la API pública futura y el agente de IA. Evita duplicar reglas.

Operaciones que deben ser atómicas (ej. entrega + movimiento de stock + asignación de herramienta) se implementan
como **funciones SQL** (RPC) para ejecutarse en una sola transacción.

### 4.3 Motor de formularios (`packages/shared/formularios`)
- La **definición** del formulario (secciones, campos, configuración, condiciones) es un JSON validado por un esquema.
- Cada tipo de campo es un módulo con: esquema de configuración, validación de respuesta, componente web y componente móvil.
  Agregar un tipo nuevo = agregar un módulo, sin tocar el resto.
- Las respuestas se validan contra la **versión** exacta del formulario en el servidor.

### 4.4 Sincronización sin conexión (app)

> Diseño completo en [10 – Backend y manejo de datos](10-backend-y-datos.md).

- Datos asignados al técnico se descargan a SQLite.
- Cada acción hecha sin conexión se guarda en una cola con un UUID generado en el celular.
- Al volver la señal se envía en orden; el servidor es idempotente (si recibe el mismo UUID dos veces, no duplica).
- Fotos y archivos se suben por separado con reintentos.

### 4.5 Ubicación
- `expo-location` para posición puntual con precisión alta; registra precisión y bandera de ubicación simulada (Android).
- Distancia al local calculada en el **servidor** (fórmula de Haversine o PostGIS) para no confiar en el celular.
- **Consulta a demanda:** el panel llama a una Edge Function → se crea un registro `consultas_ubicacion` (pendiente) →
  se envía push de datos silencioso al dispositivo → una tarea en segundo plano de la app obtiene la posición y la envía →
  el panel recibe el resultado en tiempo real (Supabase Realtime). Si vence el tiempo, se muestra la última ubicación conocida.
- Limitaciones a tener en cuenta: en iPhone, si el usuario cierra la app a la fuerza, el push silencioso no la despierta;
  en Android, algunos fabricantes restringen tareas en segundo plano (se guía al técnico a excluir la app de la optimización de batería).

### 4.6 Tareas programadas
- Diario: generar OTs preventivas próximas, alertas de vencimientos (OTs, documentos, EPP), stock bajo mínimo.
- Cada pocos minutos: reintentos de notificaciones, expiración de consultas de ubicación.

### 4.7 Archivos
- Bucket privado `archivos` (ADR 038). Ruta `{empresa_id}/{entidad}/{id}/{uuid}.{ext}`; políticas de Storage
  atadas a los mismos permisos que la entidad (por ahora documentos). Registro inmutable en `public.archivos`.
- Se sube desde el servidor con la sesión del usuario (tipo real por contenido, hasta 4 MB, SHA-256) y se abre con
  una URL firmada de 60 segundos (`/admin/archivos/{id}`).

## 5. Entornos

| Entorno | Uso | Datos |
|---------|-----|-------|
| Local | Desarrollo (Supabase CLI en Docker) | Datos de ejemplo (seed) |
| Staging | Pruebas antes de producción; previews de Vercel | Datos ficticios |
| Producción | Uso real | Datos reales, backups diarios |

## 6. Integración futura: agente de IA

- Usa la API de Claude con *tool use* sobre las acciones de `packages/acciones`.
- Se autentica como usuario de servicio con rol "Agente IA" (permisos limitados, sin clave de servicio).
- Escribe en el hilo de mensajes de tickets y crea **propuestas** que un coordinador aprueba.
- Todas sus acciones quedan en auditoría con la marca `actor_tipo = 'agente_ia'`.
