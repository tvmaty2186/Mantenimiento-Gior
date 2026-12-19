# ADR 126 – Muchas opciones elegidas: las primeras y "+N más"

**Fecha:** 2026-12-19 · **Estado:** aceptada (pedido del dueño, con captura de **Locales a cargo** con 66 locales:
"malísimo que se sume todo lo seleccionado abajo del campo, te llena toda la pantalla").

## Contexto
`Desplegable` con `multiple` mostraba una etiqueta con ✕ por cada opción elegida, debajo del campo. Con
**Seleccionar todos** (ADR 122) en Locales a cargo, 66 etiquetas ocupaban varias pantallas y tapaban el resto de la ficha.
Pasaba en toda lista múltiple del panel (locales a cargo, tipos de equipo, técnicos, especialidades...): es el mismo
componente. La app de técnicos no usa esta lista (sus preguntas de opción múltiple son casillas).

## Decisión
- Hasta 5 elegidas: igual que antes, todas como etiquetas.
- Más de 5: se ven las primeras 4 y un botón **+N más** (ej.: **+62 más**). Al tocarlo se ven todas dentro de un
  cuadro de alto fijo (unos 3 renglones de etiquetas) con desplazamiento, y abajo **Ver menos**. Cada etiqueta sigue
  con su ✕.
- Si están elegidas todas las opciones, el campo dice **Todos (66)** en lugar de "Elegiste 66".
- Vale para toda lista múltiple del panel; no cambia lo que se guarda.

## Consecuencias
- (+) El campo ocupa como mucho 2 renglones de etiquetas, elija lo que elija.
- (−) Para quitar una opción que no está entre las primeras hay que tocar **+N más** o desmarcarla en la lista.
- Pruebas: `apps/web/e2e/desplegables.spec.ts` (20 tipos de equipo: "Todos (N)", 4 etiquetas, +N más, alto máximo, quitar una, Ver menos) y `apps/web/e2e/usuarios.spec.ts`.
- Manual: `gestion/usuarios.md` y NOVEDADES.
