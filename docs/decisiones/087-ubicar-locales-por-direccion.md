# ADR 087 – Ubicar los locales por su dirección

**Fecha:** 2026-12-14 · **Estado:** aceptada (pedido del dueño: "la lista tiene dirección y localidad, ¿por qué figura sin ubicación?").

## Contexto
Los locales importados o creados con dirección quedaban "sin ubicación" hasta que alguien cargara las coordenadas a
mano o fuera al local. Sin ubicación no funcionan el mapa, "Cómo llegar", el control de visitas ni el sello de
ubicación de las OT.

## Decisión
- Al **guardar** un local (planilla, "+ Nuevo local" o **Importar › Locales**) con dirección y sin coordenadas, el
  servidor busca la ubicación: primero el servicio de direcciones del Estado (**georef**, `apis.datos.gob.ar`, gratis
  y sin clave); si no la encuentra, **OpenStreetMap** (Nominatim), solo con dirección con número.
- Se usa la primera dirección del texto ("Bulnes 2772 - Av. Libertador 2410" → "Bulnes 2772") y la localidad
  (Ciudad de Buenos Aires o partido de la provincia). Resultado fuera del país: se descarta.
- La ubicación queda **provisoria** (la base lo decide, como siempre): el coordinador la valida en el local.
- Si el servicio no responde, el local se guarda igual, sin ubicación. En el modo demo no se busca (sin red).
- **Código:** `apps/web/src/lib/ubicar.ts` (con pruebas de las partes sin red).

## Consecuencias
- Los 65 locales cargados el 2026-12-14 se ubicaron así (6 corregidos a mano: calle sin número o partido mal
  reconocido); todos quedaron provisorios.
