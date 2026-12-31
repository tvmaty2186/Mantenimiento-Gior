# ADR 200 – Lo pedido se ve en la OT y los buscadores no miran tildes

**Fecha:** 2026-12-31 · **Estado:** aceptada

## Contexto
- Desde una OT de la app el técnico pedía materiales y el pedido se creaba bien, pero la OT no mostraba nada: había que
  ir a **Mis pedidos** para saber qué se había pedido. En el panel, la ficha de la OT tampoco lo mostraba.
- Varios buscadores comparaban con la tilde incluida: "termica" no encontraba "Térmica". Había una versión de la misma
  función en cada pantalla y algunas no sacaban las tildes.

## Decisión
- **App, tarjeta Pedido de materiales de la OT:** un renglón por material, con el mismo aspecto que Materiales usados
  ("2 u · Térmica tetrapolar"), la aclaración, el estado (En preparación, En compras, Para retirar, Entregada…), el
  número del pedido y, si se entregó una parte, cuánto falta.
  - Lo pedido sin señal aparece como **Sin enviar** (la cola guarda también los renglones como se leen).
  - Al enviar un pedido desde una OT se vuelve a esa OT, con el resultado en la barra de abajo. Antes iba a Mis pedidos.
  - Con la OT sin iniciar, pausada o finalizada, la tarjeta aparece si hay algo pedido.
- **Panel, ficha de la OT:** sección **Materiales pedidos** (solo si hay), con el enlace a cada pedido.
- **Quién ve qué:** lo decide la base, como siempre (`solicitudes_ver`). El técnico ve lo que pidió o lo que es para él.
- **Un solo criterio para buscar:** `coincideTexto` y `sinTildes` en `packages/shared/src/buscar.ts`: sin tildes, sin
  mayúsculas y con las palabras en cualquier orden ("termica tetrapolar" encuentra "Térmica 4x25 A tetrapolar"). Lo usan
  la app, el panel, el portal, las tablas y las listas desplegables.
- El revisor de código (`eslint.config.mjs`) marca como error comparar con `.toLowerCase().includes(…)`.

Sin cambios en la base.

## Consecuencias
- Una pantalla nueva con buscador usa `coincideTexto`; si no, el revisor no la deja pasar.
- El buscador de la Ayuda y el de códigos (QR) siguen con su propia lógica, que ya ignoraba las tildes.
