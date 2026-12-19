# ADR 134 – El encargado de local solo entra al portal

- Estado: Aceptada
- Fecha: 2026-12-19
- Completa: ADR 068 (portal del local) y ADR 125

## Contexto
Al ingresar, el encargado iba al portal (`/local`), pero si escribía o abría una dirección del panel (`/admin/…`)
podía ver las pantallas del sistema de gestión (con los datos que su permiso le deja ver). El dueño pidió que el
encargado de local solo pueda entrar al portal.

## Decisión
- El layout de `/admin` corta a quien `usaPortalLocal` (crea pedidos de sus locales, pero no gestiona tickets ni
  trabaja OT) y no es superadministrador: lo manda al portal.
- Va a la misma pantalla del portal si existe (`rutaDelPortal`): `/admin/tickets/<id>` → `/local/tickets/<id>`,
  `/admin/avisos` → `/local/avisos`, `/admin/avisos/configurar` → `/local/avisos/configurar`, `/admin/tickets/nuevo` → `/local/nuevo`,
  `/admin/mi-legajo` → `/local/mi-legajo`; cualquier otra, a `/local`.
- Para saber qué dirección abrió, `proxy.ts` pasa la ruta en la cabecera `x-gior-ruta` (también en modo demo).
- Las descargas de archivos (`/admin/archivos/<id>`) son rutas de servidor, no pasan por el layout: las fotos del
  pedido se siguen viendo en el portal. Los datos los sigue cuidando RLS.
- El supervisor regional (hace recorridas, ADR 114) sigue entrando al panel.

## Consecuencias
- **Cerrar o reabrir un pedido resuelto** pasa al portal: en el pedido, sección **¿Quedó bien?** con **Cerrar ticket**
  y **Reabrir** (los mismos de antes, `AccionesTicket` con `portal`; después vuelve al pedido del portal).
- El encargado ya no ve las pantallas del panel que antes le dejaba su permiso (Documentos, Locales, Equipos): lo de su
  local lo ve en el portal (Mis equipos). Documentos no tiene pantalla en el portal por ahora.
- Las pruebas e2e que entraban como encargado al panel ahora comprueban que vuelve al portal, o hacen lo mismo desde el
  portal (crear y reabrir pedidos).
- Un aviso, enlace viejo o marcador del panel lleva al encargado a su portal sin error.
- Pruebas: `portal.test.ts` (`rutaDelPortal`) y `e2e/local.spec.ts` (el encargado no entra a `/admin`).
