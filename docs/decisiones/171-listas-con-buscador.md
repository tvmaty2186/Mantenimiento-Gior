# ADR 171 – Todas las listas desplegables tienen buscador

**Fecha:** 2026-12-29 · **Estado:** aceptada · Amplía la ADR 058

## Contexto
El dueño, al prestar una herramienta entre más de 60: "siempre que tenga listas de selección desplegable, debo poder buscar". Había dos
clases de lista: `Desplegable` (con Buscar) y `Selector`, un `<select>` del navegador sin Buscar, en unos 70 lugares.

## Decisión
- `Selector` se sigue escribiendo como un `<select>` con sus `<option>`, pero se dibuja con el `Desplegable`. El `<select>` real queda
  oculto y guarda el valor: los formularios y las acciones no cambian.
- Vale para **todas**, también las cortas: una sola forma de elegir en todo el sistema.
- Abre parada en la opción elegida; la lista va suelta (`suelta`) para que no la recorten las tablas ni las ventanas.
- No se usa `<select>` directo en las pantallas.
- En la app, la pregunta "Lista desplegable" suma Buscar; la opción elegida nunca se esconde.

## Consecuencias
- En las pruebas, `elegirOpcion()` reemplaza a `selectOption()` y el valor elegido está en `data-valor`.
