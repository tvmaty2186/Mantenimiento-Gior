# ADR 191 – OT más simple: la misma firma del local en todos lados, sin comentarios y la app sin datos de más

**Fecha:** 2026-12-31 · **Estado:** aceptada

## Contexto
El dueño revisó cómo se completa una OT:
- La firma del local pedía cosas distintas según dónde se firmara:
  - en la app: nombre, conforme o no conforme y, si no, qué quedó mal;
  - en el panel: además **Cargo** y **Calificación** de 1 a 5;
  - en el portal: además un puntaje con estrellas.
- En la app, la OT mostraba **Datos de la OT** (mandar a la guardia, especialidad, creada, iniciada, finalizada) y
  **Técnicos asignados**. Para el técnico es redundante: es su OT.
- En **Fotos y archivos** de la app, el técnico podía **Agregar foto**. Esa sección es para que vea lo que le mandó
  el coordinador o el jefe de área. Las fotos del trabajo van en el formulario, cuando lo pide.
- La OT tenía una sección de **Comentarios**, en la app y en el panel. Para eso está la **Descripción**.

## Decisión
- **Firma del local igual en panel, portal y app:**
  - campos: **Nombre de quien firma**, **¿Quedó conforme?**, **Comentario** y la firma;
  - el **Comentario** está siempre a la vista: es opcional si quedó conforme y obligatorio si no;
  - en la app, el comentario se manda también cuando quedó conforme (`datosCierre`, con prueba);
  - se sacan **Cargo** y **Calificación** del panel y el puntaje con estrellas del portal: la acción manda `null`;
  - las conformidades viejas siguen mostrando cargo y puntaje si los tenían;
  - siguen **No hay quien firme** (app) y **Firmo escribiendo mi nombre** (panel y portal).
- **App, pantalla de la OT:**
  - sin **Datos de la OT**, sin **Técnicos asignados** y sin **Comentarios**;
  - **Fotos y archivos** es solo para ver y no aparece si la OT no tiene archivos;
  - se mantienen **Comentarios del trabajo** del cierre, los mensajes con el local y el historial.
- **Panel, ficha de la OT:** sin la sección **Comentarios** (lista y **Agregar comentario**). Se borran la acción
  `comentar` y los métodos `comentariosOrden` / `comentarOrden` del `Repositorio`.
- **Base:** no cambia. La tabla `ot_comentarios` queda sin uso desde la interfaz y conserva los comentarios
  viejos. Las columnas `cargo` y `calificacion` de las conformidades quedan para lo ya firmado.
- Las e2e de conformidad y de OT comprueban lo nuevo.
