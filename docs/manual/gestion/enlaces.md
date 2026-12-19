# Compartir enlaces

**Para qué sirve:** mandarle a cada persona el enlace que necesita: la app de técnicos, el portal de los locales o el panel.
**Quién la ve:** quien puede invitar personas · permiso `usuarios.invitar` · **Cómo se llega:** Configuración › Compartir enlaces (`/admin/enlaces`)

## Qué hay en la pantalla
| Elemento (texto exacto) | Tipo | Qué hace | Cuándo no aparece / está deshabilitado |
|---|---|---|---|
| Enlaces para compartir | Título | Con la ayuda "Mandá por WhatsApp, compartí o copiá el enlace que necesita cada persona." | — |
| App de técnicos | Tarjeta | "Para los técnicos: bajan la app al celular (Android). Después se actualiza sola." Enlace: `…/app` (baja la última APK) | — |
| Portal de los locales | Tarjeta | "Para los encargados de cada local: piden arreglos y ven cómo van." Enlace: `…/local` | — |
| Panel | Tarjeta | "Para quien gestiona: coordinadores, pañol, compras y administración." Enlace: `…/ingresar` | — |
| WhatsApp | Botón verde (en cada tarjeta) | Abre WhatsApp con el mensaje listo para elegir el contacto | — |
| Compartir | Botón (en cada tarjeta) | Abre el menú de compartir del celular o la computadora (WhatsApp, mail, Telegram…) | Solo en equipos que lo permiten (celulares, la mayoría) |
| Copiar enlace | Botón (en cada tarjeta) | Copia el enlace; el botón pasa a decir **Enlace copiado** | — |

## Acciones
### Mandarle la app a un técnico
1. Entrá a **Configuración › Compartir enlaces**.
2. En **App de técnicos**, tocá **WhatsApp**.
3. Elegí el contacto y mandá el mensaje.
**Resultado:** le llega "Hola, bajá la app de Mantenimiento desde este enlace: … Al instalarla, el celular te pide permitir apps de fuentes desconocidas: aceptá. Después entrás con tu usuario y contraseña."
**Captura:** `gestion/enlaces/app-whatsapp`

### Pasarle el portal a un encargado
1. En **Portal de los locales**, tocá **Copiar enlace** (o **Compartir** desde el celular).
2. Pegalo donde quieras.
**Resultado:** el botón dice **Enlace copiado**.
**Captura:** `gestion/enlaces/portal-copiado`

## Reglas
- El enlace de la app (`/app`) no cambia aunque salga una APK nueva: siempre baja la última.
- Para entrar, cada persona necesita su usuario y contraseña (Personal › Invitar).

## Datos demo
- `admin@demo.gior` ve la pantalla. `tecnico@demo.gior` no (no puede invitar).
