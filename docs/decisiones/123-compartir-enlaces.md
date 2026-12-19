# ADR 123 – Compartir enlaces y enlace fijo de la APK

**Fecha:** 2026-12-19 · **Estado:** aceptada (pedido del dueño: "en el panel en algún lado poné la opción de compartir
link de APK o del panel de los locales… sí, poné la opción de copiar o compartir").

## Contexto
No había dónde buscar el enlace de la APK ni el del portal de los locales. El archivo de la APK que da Expo vence a
los 14 días y cambia con cada compilación.

## Decisión
- Pantalla **Configuración › Compartir enlaces** (`/admin/enlaces`, permiso `usuarios.invitar`): tarjetas **App de
  técnicos** (`/app`), **Portal de los locales** (`/local`) y **Panel** (`/ingresar`), cada una con **WhatsApp**
  (mensaje listo, sin número), **Compartir** (menú del equipo, si existe `navigator.share`) y **Copiar enlace**.
- `/app` (ruta del panel, `apps/web/src/app/app/route.ts`) redirige a la APK: a la última "versión" de GitHub con el
  archivo `gior-tecnicos.apk` (no vence; el repositorio es público) si existe; si no, al archivo de Expo de
  `apps/web/src/lib/enlaces.ts` (`APK_EXPO`).
- Las versiones de GitHub las sube el dueño (esta sesión de Claude no puede crearlas): ver la bitácora §2.2.

## Consecuencias
- (+) Un solo enlace para los técnicos, que no cambia con cada APK nueva.
- (−) Mientras la APK no esté en GitHub, al compilar una nueva hay que actualizar `APK_EXPO`.
- Pruebas: `apps/web/e2e/enlaces.spec.ts` y la pantalla en `diseno.spec.ts`. Manual: `gestion/enlaces.md`.
