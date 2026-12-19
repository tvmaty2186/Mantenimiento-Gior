# ADR 125 – Portal de encargados: todo adentro, técnico y día, terminados y avisos al celular

**Fecha:** 2026-12-19 · **Estado:** aceptada (pedido del dueño: "Dale con las 5" sobre la revisión del portal).
Completa el ADR 068 (portal del encargado).

## Decisión
1. **Todo dentro del portal.** La campanita abre `/local/avisos` (con **Mis avisos** en `/local/avisos/configurar`) y el
   ícono de persona abre `/local/mi-legajo`. Antes llevaban a `/admin/...` y el encargado salía del portal. Las pantallas
   comparten componentes con el panel (`componentes/avisos/*`, `componentes/legajo/MiLegajo.tsx`). Quien usa el portal y
   entra a `/admin/mi-legajo` (por ejemplo, desde la invitación) va a `/local/mi-legajo`.
   Los avisos llevan al pedido: `destinoAviso` (`lib/portal.ts`) cambia `/admin/tickets/<id>` por `/local/tickets/<id>`
   y `/admin/ordenes/<id>` por el pedido de esa OT (el encargado no ve las OT). Vale también para `/admin/avisos/ir/<id>`.
2. **Terminados con buscador.** En el inicio quedan los 3 últimos y **Ver todos**; `/local/terminados` muestra todos,
   de a 20, con **Buscar** (título, código, local, equipo o descripción; sin importar tildes ni mayúsculas).
3. **Técnico y día en el pedido.** Sección **Técnico y día**: Quién va, Cuándo, Llegó y Terminó. Sale de
   `public.visita_del_pedido(ticket)` (`security definer`, `search_path = ''`): quien ve el ticket
   (`tickets.ver` con su alcance) ve número, estado, fechas y nombres de los técnicos de su OT; nada si está cancelada.
4. **Avisos en este celular (Web Push).** En Avisos, **Activar avisos** / **Desactivar avisos**:
   - El navegador se suscribe con el service worker `public/sw.js` y la clave pública VAPID
     (`public.clave_publica_avisos_web()`); la suscripción se guarda con `public.registrar_suscripcion_web` en
     `suscripciones_avisos_web` (empresa, RLS, auditoría, versión; cada uno ve solo las suyas; se escribe solo con funciones).
   - Cada notificación nueva dispara `privado.avisos_web_al_crear_notificacion`: si la persona tiene navegadores, pide
     por `pg_net` a la Edge Function **`avisos-web`** que la mande. La función cifra y firma con `web-push`, y da de
     baja los navegadores que ya no existen (404/410). Al tocar el aviso se abre `/admin/avisos/ir/<id>` → el pedido.
   - Secretos en **Supabase Vault**: `avisos_web_url`, `avisos_web_clave` (clave compartida base ↔ función) y las claves
     VAPID, que **genera la propia función** la primera vez (`{"preparar": true}` → `public.guardar_vapid_web`): la
     privada no la ve nadie. Sin Vault, `pg_net` o los secretos, no sale nada y el aviso sigue en la campanita.
   - La función se publica con `verify_jwt = false`: la autoriza la clave compartida, que valida la base.
   - iPhone: solo con Mi local agregado a la pantalla de inicio (iOS 16.4 o más); la pantalla lo dice.
5. **Buscar actualizaciones** al pie del portal (ADR 064), con el mismo componente del panel.

Migración `20261219000800_portal_encargados.sql`; prueba pgTAP `071_portal_encargados.sql` (visita solo para quien ve
el ticket, aislamiento de suscripciones, secretos y envío). El entorno de pruebas suma un Vault de mentira.

## Consecuencias
- (+) El encargado no se pierde en el panel, sabe quién va y cuándo, encuentra pedidos viejos y se entera sin abrir Mi local.
- (−) Web Push sin reintentos: si la función no responde, ese aviso solo queda en la campanita.
- (−) Una consulta más al abrir un pedido con OT.
- Manual: `docs/manual/encargados/portal.md`. Rehacer el video del portal.
