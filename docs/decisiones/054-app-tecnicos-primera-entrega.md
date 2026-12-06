# ADR 054 – App de técnicos: primera entrega (ingreso, términos y mis OTs)

**Fecha:** 2026-12-06 · **Estado:** aceptada. Primer paso del ADR 004 (app nativa con Expo).

## Contexto
Los técnicos hoy usan el panel web desde el celular. El ADR 004 eligió una app nativa (Expo) para tener después
GPS en segundo plano, avisos push y trabajo sin señal. Hacía falta arrancar con algo chico y seguro.

## Decisión
- **`apps/mobile`**: Expo SDK 58 con Expo Router (rutas en `src/app/`, componentes en `src/components/`, lógica
  sin pantalla en `src/utils/` con pruebas vitest). Nombre "Gior Técnicos", paquete `ar.gior.tecnicos`, esquema `gior`.
- **Conexión**: `@supabase/supabase-js` con la URL y la clave pública (`EXPO_PUBLIC_SUPABASE_URL` y
  `EXPO_PUBLIC_SUPABASE_ANON_KEY`, ver `apps/mobile/.env.example`). Nunca la `service_role`. La sesión se guarda en el
  celular con `expo-sqlite` (localStorage), como recomienda Supabase. **Toda la seguridad sigue en la base (RLS)**:
  la app usa las mismas consultas y funciones que el panel con la sesión del técnico.
- **Textos**: los mismos de `@gior/ui/textos` (con sus límites de largo) y los colores del panel (`src/theme.ts`).
- **Pantallas** (cada una aparece solo cuando corresponde, con `Stack.Protected`):
  1. **Ingresar**: email y contraseña, con botón para ver la contraseña (regla 9).
  2. **Elegí la empresa**: solo si el usuario tiene más de una; la elección queda guardada.
  3. **Términos de uso**: texto en `packages/shared/src/terminos.ts` con su versión (`VERSION_TERMINOS`, una fecha).
     Al tocar **Acepto** se guarda en la tabla nueva `terminos_aceptaciones` (empresa, usuario, versión, plataforma,
     celular) con **la hora del servidor**. Es una evidencia: solo se agrega, no se cambia ni se borra. Si cambia la
     versión, la app vuelve a pedirlos.
  4. **Mis OTs**: OTs asignadas al técnico en estado Asignada, En curso, Pausada o Devuelta. Primero lo que está en
     curso o devuelto, después por prioridad y fecha. Se actualiza al volver y tirando hacia abajo.
  5. **Detalle de la OT**: datos, equipos y formularios; botones **Iniciar** / **Seguir con la OT**, **Pausar**
     (pide el motivo) y **Finalizar**. Usa `cambiar_estado_ot`, la misma función del panel (controla permiso,
     transición y versión; no deja finalizar con formularios sin enviar).
- **Tabla `terminos_aceptaciones`** (migración `20261206000800`): RLS; el técnico inserta solo su aceptación en una
  empresa de la que es miembro y ve las suyas; quien tiene `usuarios.ver` ve las de su empresa. Disparador que fuerza
  usuario y hora, inmutable y con auditoría. Prueba pgTAP `034_terminos_aceptaciones.sql` (incluye aislamiento).

## Lo que queda para las próximas entregas
Completar formularios en la app, fotos y firma, ubicación obligatoria y envío de posición (ADR 047), avisos push,
check-in/check-out, trabajo sin señal (SQLite + cola) y publicación (APK interno con EAS, después las tiendas).

## Consecuencias
- (+) Los técnicos ya pueden ver y mover sus OTs desde una app instalable; nada de seguridad nuevo en el celular.
- (−) Por ahora los formularios se completan en el panel (la app lo avisa en la OT).
- Verificación: `pnpm --filter @gior/mobile typecheck`, `pnpm --filter @gior/mobile test` y
  `npx expo export --platform web|android` dentro de `apps/mobile`.
