# ADR 174 – Papeles de los vehículos en Documentos, a mano del técnico que lo lleva

**Fecha:** 2026-12-29 · **Estado:** aceptada

## Contexto
Pedido del dueño: cargar en Documentos el seguro, la cédula verde o azul y demás papeles de los vehículos, y que el técnico que tiene el
vehículo los vea en la app, abajo del botón de tomar vehículo.

## Decisión
- `documentos.vehiculo_id`: un documento es de un vehículo **o** de un local o equipo. Categorías nuevas: cédula verde, cédula azul, VTV,
  patente y título. Vencimiento, aviso y archivos son los de siempre; el aviso dice de qué vehículo es.
- En el panel se cargan desde Documentos o desde la solapa **Documentación** del vehículo. Los permisos no cambian (`documentos.*`).
- El técnico no recibe un permiso nuevo: la base le muestra los documentos en uso del vehículo que tiene **ahora** (entrega vigente), y sus
  archivos. Al entregarlo deja de verlos.
- En la app se ve el archivo actual; de una cédula, los dos últimos (frente y dorso). Las fotos se guardan en el celular para mostrarlas
  en un control sin señal, y se borran al cambiar de vehículo, al renovarlas o al salir. Los PDF se abren con señal.

## Consecuencias
- Lo que quede guardado en un celular sin señal sigue ahí hasta que vuelva a abrir la pantalla con señal.
- Para ver PDF sin señal haría falta un visor nativo y una APK nueva.
