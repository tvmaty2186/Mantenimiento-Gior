# ADR 173 – Ayuda en la barra: el manual con buscador de preguntas

**Fecha:** 2026-12-29 · **Estado:** aceptada

## Contexto
Pedido del dueño: una opción de Ayuda en la barra con el manual y un buscador de preguntas. El manual (`docs/manual`) ya explica cada
pantalla, pero solo lo veía el equipo.

## Decisión
- **Una sola fuente:** `docs/manual`. `src/lib/manual/generar.ts` lo pasa a `manual.json` (al compilar, desde `next.config.ts`, y con
  `pnpm --filter @gior/web manual`) y saca lo interno: capturas, datos demo, ADR, códigos de permiso y rutas. Una prueba controla que
  esté al día, que no quede nada interno y que toda ficha tenga su grupo (`indice.ts`).
- **Ayuda** en la barra del panel y del portal. En el panel recuerda desde qué pantalla se tocó y muestra primero ese tema.
- **Buscador** en el navegador, sin servicios de afuera ni costo: ignora tildes y palabras de relleno, conoce sinónimos ("clave" =
  "contraseña") y perdona una letra mal. Cada acción, cada renglón de pantalla y cada mensaje es una respuesta.
- Cada persona ve las fichas de lo que puede usar, según el permiso escrito en **Quién la ve**. Es para no marear, no es seguridad: el
  manual no tiene datos de la empresa. Los permisos siguen en la base.

## Consecuencias
- Escribir el manual es escribir la ayuda: ficha nueva, sumarla en `indice.ts`.
- La app de técnicos no tiene Ayuda propia todavía; sus fichas se leen desde el panel.
