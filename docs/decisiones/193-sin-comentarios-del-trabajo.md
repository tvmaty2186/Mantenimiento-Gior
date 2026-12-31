# ADR 193 – La OT se cierra sin "Comentarios del trabajo"

**Fecha:** 2026-12-31 · **Estado:** aceptada

## Contexto
Después del ADR 191, al cerrar una OT en la app quedaba la tarjeta **Comentarios del trabajo** ("Qué hiciste y cómo
quedó"). Era un campo fijo de toda OT, opcional. El dueño pidió sacarlo: lo que pasó en el trabajo va en el
formulario de la OT, y lo que opina el local va en el comentario de la firma.

## Decisión
- **App:**
  - se saca la tarjeta;
  - el borrador del cierre ya no tiene `comentario`;
  - `datosCierre` no lo manda (hay una prueba que lo comprueba).
- **Base:** no cambia. `finalizar_ot_app` sigue aceptando un `comentario` opcional y `cierres_ot.comentario` queda
  para lo que ya se cerró.
- **Panel:** **Cierre del técnico** muestra los comentarios del trabajo solo si la OT tiene uno (las cerradas antes).
- Sigue el **Comentario** de quien firma por el local (ADR 191).
