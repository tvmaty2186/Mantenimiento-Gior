# ADR 068 – Portal de encargados (`/local`)

**Fecha:** 2026-12-13 · **Estado:** aceptada (pedido del dueño: "la app de los encargados")

## Contexto
El encargado del local usaba el mismo panel que administración, con el menú reducido (ADR 017). Para reportar
un problema tenía que entrar a Operación › Tickets › Nuevo ticket y llenar un formulario pensado para la
computadora. El doc 11 §9.3 pide para el encargado: un botón grande "Reportar un problema", reportar en menos de
60 segundos y 3 pantallas, ver el estado de sus pedidos y firmar la conformidad.

## Decisión
- **Portal web para el celular** dentro del mismo panel (`apps/web`, rutas `/local`), no una app aparte: se abre
  desde el navegador, se puede "Agregar a la pantalla de inicio" (manifiesto `/manifest.webmanifest`) y se
  actualiza solo con cada publicación. No necesita APK ni tienda.
- **Quién entra:** `usaPortalLocal(permisos)` en `apps/web/src/lib/portal.ts`: puede crear tickets en sus
  locales, pero no gestiona tickets ni ejecuta OTs. Al ingresar (y al abrir `/`) va a `/local`; el resto, al
  panel. Puede seguir usando el panel (avisos, documentos) y el logo del panel lo devuelve al portal.
- **Inicio:** botón grande **Reportar un problema**, **Para firmar** (tickets con OT terminada que esperan su
  conformidad), **Mis pedidos** y **Terminados** (plegado).
- **Reportar:** paso 1 local (si tiene más de uno) y equipo con botones grandes, **Escanear el equipo** (QR) o
  **No sé cuál es**; paso 2 qué pasa, descripción opcional, urgencia con 4 botones y hasta 3 fotos (se achican en el
  celular). La especialidad la elige administración. Urgente se marca "Inmediata"; el resto, "Programada".
- **QR del equipo:** si el encargado escanea la etiqueta con la cámara del celular, `/e/<código>` lo lleva a
  reportar con ese equipo ya elegido.
- **Pedido:** estado, datos, firma de conformidad (mismo componente que el panel), fotos y archivos, y mensajes.
- Sin tablas ni migraciones nuevas: usa `crear_ticket`, `subir_archivo` y la conformidad que ya existen; la base
  sigue decidiendo qué ve y qué puede hacer (RLS).
- La cabecera de seguridad pasa de `camera=()` a `camera=(self)` para que funcione el lector de QR del navegador.

## Consecuencias
- (+) El encargado reporta desde el celular en 2 pantallas, con fotos, sin capacitación.
- (+) Una sola base de código: lo que se arregla en el panel sirve para el portal.
- (−) No tiene avisos push propios todavía (necesita claves Web Push / VAPID); se entera por la campanita y el mail.
- Pendiente: Web Push para encargados; cerrar o reabrir el pedido desde el portal (hoy desde el panel).
