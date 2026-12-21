# ADR 148 – Llegadas y salidas por celular: otro celular con la misma cuenta no marca la salida

**Fecha:** 2026-12-21 · **Estado:** aceptada · **Corrige:** ADR 145 (llegadas y salidas automáticas por GPS).

Aviso del dueño (21/12): "Nahuel Orona llegó a Mantenimiento Billinghurst · 13:37" y a los 3 minutos "Nahuel Orona se
fue … después de 3 min.", pero "el técnico no se fue, está acá".

## Qué pasó
La cuenta de Nahuel estaba abierta en **dos celulares** (uno se registró ese día a las 13:40). Uno estaba quieto en el
local y, quieto, la app casi no manda posiciones (ADR 056). El otro iba en viaje a 5,7 km. Todas las posiciones
llegaban como si fueran de la misma persona: una del celular que viajaba (13:41, a 5,7 km) quedó como "posible salida"
y la siguiente del mismo celular (13:44, a 3 km) la confirmó. Además, "mismo lugar" (ADR 056) comparaba con la última
posición de cualquiera de los dos celulares.

## Decisión
- La app manda con cada posición un **identificador del celular** (`p_dispositivo` de `registrar_ubicacion`; se crea
  la primera vez y queda guardado). Se guarda en `ubicaciones_tecnico.dispositivo`.
- **"Mismo lugar" y "muy seguido"** se miran por celular.
- **La visita queda en manos del celular con el que llegó** (`presencia_tecnicos.dispositivo`). Solo ese celular puede
  marcar la salida. Cualquier celular puede confirmar que sigue ahí. Mientras un celular espera confirmar una llegada,
  las posiciones lejanas de otro no se la borran.
- **Un salto imposible no es una salida:** si para estar ahí tuvo que ir a más de 100 km/h desde la última vez en el
  local, es un error del GPS y no cuenta.
- **Sin ubicación (45 minutos):** se cuenta desde la última posición del celular de la visita.
- Sin identificador (versiones viejas de la app) funciona como antes.

## Consecuencias
- Una cuenta en dos celulares ya no inventa salidas. Igual conviene que cada técnico use su propia cuenta: el mapa
  de seguimiento sigue mostrando las posiciones de los dos.
- La marca equivocada del 21/12 queda en el historial (las marcas no se borran); al volver a confirmar que está ahí se
  abre una llegada nueva.
- Migración `20261221000500_presencia_por_celular.sql`, prueba `087_presencia_por_celular.sql`. La app necesita la
  actualización; la base se aplica antes que la app (la app nueva manda un dato que la base vieja no conoce).
