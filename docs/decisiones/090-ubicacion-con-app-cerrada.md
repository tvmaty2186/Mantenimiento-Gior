# ADR 090 – Ubicación del técnico con la app cerrada

**Fecha:** 2026-12-14 · **Estado:** aceptada (pedido del dueño: "la app solo comparte la ubicación con la app
abierta; la idea es que siempre transmita la ubicación cada 2 minutos"). Reemplaza la parte "solo con la app
abierta" del ADR 060.

## Decisión
- La app usa una **tarea de fondo** (`expo-task-manager` + `Location.startLocationUpdatesAsync`, tarea
  `gior-ubicacion`) que el sistema despierta cada `intervalo_seg` de la empresa (30 s a 2 min) aunque la app esté
  cerrada. En Android corre como **servicio en primer plano** con el aviso fijo "Compartís tu ubicación en el horario
  de trabajo." (Android lo exige y evita que el sistema la mate).
- La tarea se define en `apps/mobile/src/lib/tarea-ubicacion.ts`, cargado primero por la entrada `apps/mobile/index.ts`
  (antes de Expo Router), porque el sistema la arranca sin pantallas.
- Las reglas no cambian (ADR 047, 056, 060, 062): solo en el horario y días configurados, no se manda "el mismo
  lugar", y sin señal se guarda y se manda después. La lógica es una sola (`procesarPosicion`) para la tarea de fondo y
  para la app abierta; la última posición enviada y la empresa quedan guardadas en el celular.
- Permiso: hace falta **"Permitir todo el tiempo"**. Mientras falte, **Mis OTs** muestra un aviso con **Permitir
  ubicación** (si ya se rechazó, abre los ajustes). Sin ese permiso sigue andando el envío con la app abierta.
- Al tocar **Salir** o si la empresa apaga el seguimiento, la tarea se detiene.
- Cambia lo nativo (permisos `ACCESS_BACKGROUND_LOCATION`, `FOREGROUND_SERVICE_LOCATION` y el paquete
  `expo-task-manager`): la app pasa a **1.1.0** y hace falta **APK nuevo**; las APK 1.0.0 no reciben esta
  actualización por EAS Update (runtime distinto).

## Consecuencias
- Más consumo de batería en horario de trabajo (precisión "equilibrada", sin GPS fino).
- Google Play pide justificar la ubicación en segundo plano si algún día se publica allí; hoy la APK es interna.
