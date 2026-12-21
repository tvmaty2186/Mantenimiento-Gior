# ADR 145 – Llegadas y salidas automáticas por GPS, con aviso a la gestión y Recorrido en el informe diario

**Fecha:** 2026-12-21 · **Estado:** aceptada (corregida por ADR 148: la salida la marca el celular con el que llegó) · **Reemplaza en parte:** ADR 094 (Llegué / Me fui a mano) · **Se apoya en:** ADR 047/095 (ubicación), ADR 130 (avisos), ADR 144 (informe diario).

Pedido del dueño (21/12): "No estoy conforme con el botón Llegué / Me fui… Si ya tenemos la ubicación en tiempo
real, que el sistema se dé cuenta solo cuando ingresó y que le notifique a los coordinadores y al administrador
(por ejemplo, a Damián cuando Nahuel llegó a Kentucky Abasto) y cuando se fue. Y que quede en el informe diario, al
final: el recorrido, a qué hora entró a cada local y a qué hora salió."

## Decisión
- **El técnico no marca nada.** Se sacan de la app el botón **Llegué a un local**, **Me fui** y la pantalla de
  elegir local. En Inicio queda solo, para leer, "(local) · Estás en (hh:mm)" mientras está en un local.
- **La base detecta sola** con cada posición que guarda la app (`ubicaciones_tecnico`, trigger `presencia`):
  - **Llegada:** la posición cae a `distancia_m` de Seguimiento (100 m) o menos de un local activo de la empresa (se
    descuenta el error del GPS, hasta 50 m). Se confirma si sigue ahí **2 minutos** después; así no cuenta pasar
    por la puerta. La hora que queda es la primera posición cerca.
  - **Salida:** con una llegada abierta, la posición queda a más de 200 m (radio + 100 m de margen) y se confirma a
    los 2 minutos. La hora que queda es la primera posición afuera.
  - Como la app no manda nada mientras el técnico está quieto (ADR 047), una tarea cada minuto
    (`privado.revisar_presencias`, pg_cron `gior-presencia`) confirma lo que quedó pendiente después de **3 minutos**
    sin posiciones nuevas.
  - **Sin ubicación:** si con una llegada abierta el celular no manda nada en **45 minutos** (la app manda una señal
    cada 30 aunque esté quieto), se cierra la visita con la última hora en que se lo vio en el local y queda marcada
    como "sin ubicación" (celular apagado, sin batería, app cerrada a la fuerza).
  - No cuentan las posiciones simuladas ni las de muy mala precisión (más de 150 m).
- **Estado intermedio** en `privado.presencia_tecnicos` (una fila por técnico: candidato, última posición, última vez
  dentro). Es interno: sin acceso desde la API.
- **`visitas_local` suma `origen`** (`manual`, `gps`, `sin_ubicacion`); sigue siendo solo INSERT. Las llegadas que
  estaban abiertas al pasar al sistema nuevo se cerraron con `sin_ubicacion` un segundo después. `marcar_visita`
  queda para celulares viejos que tengan una marca en la cola sin conexión.
- **Avisos nuevos** (grupo Gestión de tareas, para quien tiene `tecnicos.consultar_ubicacion`: Administrador y
  Coordinador): **Un técnico llegó a un local** ("Nahuel llegó a Kentucky Abasto" – "Llegó a las 10:05."),
  **Un técnico se fue de un local** ("Se fue a las 11:20, después de 1 h 15 min.") y **Un técnico dejó de mandar su
  ubicación**. Al tocarlos abre el informe diario de ese técnico y ese día. No se avisa lo que tiene más de una hora
  (se detectó tarde) ni el corte por falta de ubicación fuera del horario de seguimiento.
- **Avisos en el panel:** como el administrador y los coordinadores no usan la app, la página **Avisos** del panel
  muestra arriba **Avisos en esta PC o celular** con **Activar avisos** (Web Push, ADR 130), para que les llegue
  aunque no tengan el panel abierto.
- **Recorrido** al final del informe diario (panel y app; reemplaza a "Llegadas y salidas"): por local, **Llegó**,
  **Se fue** (o **Sigue ahí** hoy, o **Sin ubicación desde las hh:mm**) y **Tiempo** ("45 min", "1 h 05 min").
  En el panel, en celular la tabla pasa a lista. Se arma en `@gior/shared` (`armarRecorrido`).

## Consecuencias
- El técnico no tiene que acordarse de nada y la gestión se entera al momento.
- Si un local no tiene el punto en el mapa, no se detecta (en producción, 65 de 66 locales lo tienen).
- Con la app cerrada a la fuerza o el celular apagado, la visita se cierra sola a los 45 minutos y se avisa.
- Dos locales a menos de 100 m: cuenta el más cerca.

## Pruebas
pgTAP `085_llegadas_automaticas.sql` (pasar por la puerta no cuenta, confirmación por la tarea de cada minuto,
salida, sin ubicación, avisos solo a la gestión, informe con origen, tabla interna sin acceso, aislamiento entre
empresas); `@gior/shared` `informe.test.ts` (armarRecorrido, duracionCorta); e2e del informe del panel con **Recorrido**.
