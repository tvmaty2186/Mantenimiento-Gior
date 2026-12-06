# ADR 061 – Avisos push en la app de técnicos

**Fecha:** 2026-12-06 · **Estado:** aceptada (paso 2 de la app, bitácora §10)

## Contexto
La base ya arma los avisos de cada persona (`notificaciones`, ADR 027 y 030) y deja el evento
`notificacion.creada` en la bandeja de salida, pero nadie los mandaba al celular. El técnico se enteraba de una OT
nueva solo si abría la app.

## Decisión
- **Tabla `dispositivos_push`** (empresa_id, usuario_id, token de Expo, plataforma, activo). RLS: cada uno ve solo
  los suyos; no se escribe directo. La app la llena con `public.registrar_dispositivo_push(empresa, token,
  plataforma)` al entrar (con empresa y términos aceptados) y la da de baja con `public.quitar_dispositivo_push(token)`
  al tocar Salir. Un celular es de quien entró último: registrar el token desactiva el de otra persona.
- **Envío desde la base con pg_net**: al insertar una notificación (`push_estado = 'pendiente'`), el trigger
  `privado.enviar_push()` manda un pedido asíncrono a `https://exp.host/--/api/v2/push/send` con un mensaje por
  celular activo (canal Android `avisos`, prioridad alta para urgencias, `data` con `enlace` y `entidad_id`). pg_net
  sale después del commit: si la transacción se deshace, no se manda nada. Sin celular queda `sin_dispositivo`.
- **Revisión cada minuto** (`privado.procesar_push()`, pg_cron `gior-push`): lee la respuesta de Expo
  (`net._http_response`), marca `entregada` o `error`, desactiva los celulares con `DeviceNotRegistered` y reintenta
  los `pendiente` durante una hora. Las notificaciones viejas (anteriores a este cambio) quedan con `push_estado` null.
- **App**: `expo-notifications`. Pide el permiso del sistema una sola vez; con la app abierta el aviso igual se
  muestra; al tocarlo abre la OT (`rutaDeAviso`: entidad `ordenes_trabajo` o enlace `/admin/ordenes/<id>`) y si no,
  Mis OTs. Sin `projectId` de EAS (desarrollo) no pide token y no hace nada.
- Sin clave de acceso de Expo: el envío no la necesita mientras la cuenta no active "enhanced push security". Si se
  activa, la clave va en Vault (nunca en el código).

## Consecuencias
- (+) El técnico se entera al instante de OTs asignadas, urgentes, devueltas o canceladas, y de sus entregas.
- (+) Respeta las preferencias de avisos de cada persona (ya filtradas en `privado.notificar`).
- (−) Funciona solo en el APK (Expo Go en Android no recibe push) y necesita en EAS el `projectId` y la clave de
  Firebase (FCM v1) del proyecto Android: es parte del paso del APK.
- Pruebas: `supabase/tests/database/038_avisos_push.sql` (el stub de pruebas simula pg_net) y
  `apps/mobile/src/utils/avisos.test.ts`. Migración `20261206001200_avisos_push.sql`.
