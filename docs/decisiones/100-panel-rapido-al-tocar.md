# ADR 100 – El panel responde al instante al tocar un botón

**Fecha:** 2026-12-16 · **Estado:** aceptada (reclamo del dueño: "voy a la pantalla de inicio y cuando toco los
botones, no activa o activa muy lento").

## Problema
- Ninguna sección tenía `loading.tsx`: al tocar un botón, la pantalla anterior quedaba quieta hasta que el
  servidor terminaba la nueva. Parecía que el toque no había andado.
- Cada pantalla hacía unos 7 viajes a Supabase uno detrás de otro antes de dibujar: `getUser` en el proxy, otro
  `getUser` en la sesión, perfil, empresas, permisos, marca y los últimos 100 avisos solo para contar los sin leer.

## Decisión
- `src/app/admin/loading.tsx` y `src/app/local/loading.tsx` con `componentes/Cargando.tsx` (bloques grises y
  "Cargando…" para lectores de pantalla). Next lo muestra apenas se toca y además deja precargar la pantalla.
- `getClaims` en lugar de `getUser` (proxy y sesión): el proyecto firma con claves asimétricas (ES256), así que el
  token se verifica en el servidor sin ir a Auth. La baja de una persona sigue cortando el acceso por
  `usuarios.activo` y RLS.
- Sesión, empresas y cookies en paralelo; marca y campanita en paralelo; la campanita solo cuenta
  (`avisosSinLeer`, `count` sin traer filas).

## Consecuencias
- Respuesta visible inmediata en cada toque y menos espera total por pantalla.
- Un token robado sigue valiendo hasta que vence (1 h), igual que antes en las pantallas que no llamaban a Auth.
