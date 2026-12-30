# ADR 177 – Una falla del servidor no es un rechazo, y lo rechazado se puede volver a mandar

**Fecha:** 2026-12-30 · **Estado:** aceptada · Completa el ADR 062

## Contexto
La cola de la app solo reintentaba si el error era de señal. Si el servidor fallaba un momento, lo hecho quedaba como "No se pudo enviar"
y lo único que se podía hacer era tocar **Entendido**, que lo borraba.

## Decisión
- `esPasajero` (`utils/errores.ts`) separa la falla del servidor (5xx, 429, sesión vencida, base sin conexiones o consulta cortada) del
  rechazo de la base. La falla se vuelve a intentar sola cada 30 s, sin perder el orden.
- A las 40 fallas seguidas de la misma acción (unos 20 minutos con la app abierta) queda a la vista, para no trabar lo que sigue.
- Con la sesión vencida y sin poder renovarla no se manda nada: se espera.
- Lo rechazado muestra **Volver a mandar** y **Descartar**, que pide un segundo toque. Se manda con un id nuevo, porque la base recuerda
  el rechazo de cada operación.
- Al guardar de nuevo un formulario se saca lo rechazado de ese formulario: reintentarlo pisaría lo nuevo.

## Consecuencias
- Si la base rechaza por una regla, volver a mandar da el mismo motivo hasta que se corrija la causa.
- No necesita APK nueva: llega como actualización.
