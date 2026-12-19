# ADR 131 – Reportar un problema en una sola pantalla

- Estado: Aceptada
- Fecha: 2026-12-19
- Reemplaza en parte: ADR 068 (pedido del local en dos pasos)

## Contexto
En el portal de los locales, **Reportar un problema** tenía dos pasos: primero elegir el local y el equipo y tocar
**Siguiente**, y recién después escribir qué pasa. El dueño pidió ver el formulario completo para cargar lo que se
sepa y avanzar rápido: el encargado muchas veces no sabe qué equipo es, y el paso previo lo frenaba.

## Decisión
- Una sola pantalla con todo: ¿En qué local? (solo si tiene más de uno), ¿Qué pasa?, ¿Qué equipo?, Descripción,
  urgencia, fotos y **Enviar pedido**.
- **¿Qué equipo?** es opcional y viene en **No sé cuál es**. Abajo queda **Escanear QR** (QR), que elige
  el local y el equipo sin salir de la pantalla. Al cambiar de local se borra el equipo elegido.
- El servidor no cambia: ya aceptaba el pedido sin equipo (`equipoId` vacío) y exige el local.
- Los atajos siguen igual: el QR de la etiqueta y **Reportar un problema** desde la ficha del equipo abren la pantalla
  con el equipo ya elegido.

## Consecuencias
- Menos toques: un pedido sin equipo es escribir ¿Qué pasa? y enviar.
- Se pierde el empujón a elegir el equipo antes; lo compensa la ayuda del campo y el QR a mano.
- Pruebas: `apps/web/e2e/local.spec.ts` (sin paso Siguiente, equipo elegido de la lista y sin equipo).
