# ADR 199 – Revisión del portal del encargado tarea por tarea, y vuelta al reporte corto del ADR 157

**Fecha:** 2026-12-31 · **Estado:** aceptada

## Contexto
Después de la app (ADR 198), se recorrió el portal del encargado (Mi local) haciendo cada tarea en el celular, con una
captura por paso: reportar un problema, firmar un trabajo, cerrar o reabrir un pedido resuelto, seguir un pedido,
técnicos, equipos, visitas, avisos y cambiar de local.

En medio de la revisión, el dueño avisó que **Reportar un problema** tenía preguntas que se habían sacado. Tenía razón: el
ADR 157 (24/12, pedido del dueño) dejó solo equipo, especialidad, el texto, **Prioridad en una lista**, fotos y contacto,
y sacó peligro, funciona y afecta la venta. El ADR 181 (30/12), que salió de una auditoría de diseño, volvió a poner
**¿Funciona?**, **¿Hay peligro?** y **¿Afecta la venta?** y calculó la prioridad con las respuestas. Nadie lo había
pedido, y contradecía una decisión del dueño que nadie revisó.

## Decisión
- **Reportar un problema vuelve al ADR 157:**
  - se sacan las tres preguntas;
  - vuelve **Prioridad** (Baja, Media, Alta, Urgente; Media de entrada) en una lista con buscador, con la ayuda "Urgente:
    hay peligro o el local no puede trabajar.";
  - el servidor guarda la prioridad elegida (`reportarProblema`).
  Lo demás del ADR 181 (estados en palabras simples, firmar arriba, fotos con un toque) sigue. Los pedidos hechos entre
  el 30 y el 31/12 con esas respuestas se siguen viendo completos.
- **Regla de proceso:** antes de agregar o volver a poner un campo, una pregunta o un botón, se busca en los ADR si el
  dueño lo sacó. Una auditoría no da vuelta una decisión del dueño sin preguntarle (doc 11 §13).
- **Lo que encontró la revisión, y se arregló:**
  - **Reportar:** "Escribí qué pasa." seguía en rojo después de escribir. Ahora el campo deja de marcarse apenas se corrige
    (también el teléfono).
  - **Reportar:** si el equipo elegido ya tiene un pedido abierto, avisa "Este equipo ya tiene un pedido abierto: …" con
    **Ver ese pedido**, para no repetirlo (pasaba al reportar desde la ficha de un equipo con falla).
  - **Firmar un trabajo:** con **Hay un problema** sin comentario y sin firma, avisaba solo la firma; al firmar, recién
    pedía el comentario. Ahora dice todo de una vez, cada aviso al lado de su parte, y lleva a lo primero que falta.
  - **Pedido resuelto sin firma:** decía "Trabajo terminado" en la lista y en el pedido, igual que uno cerrado, y al
    cerrarlo seguía diciendo "Tu pedido quedó: Terminado.", sin que se notara el cambio. Ahora dice "Terminaron: cerralo
    si quedó bien"; el botón es **Cerrar pedido** (en el portal no se dice "ticket") y al cerrarlo, "Listo, cerraste el
    pedido. Gracias.".
  - **Lo que contaste:** el contacto salía dos veces. Ahora una sola.
- **Herramienta:** `apps/web/revision/portal.cjs` hace estos recorridos contra el panel en modo demo, sin tocar producción.

## Consecuencias
- `prioridadDelReporte` (`@gior/shared`) queda sin uso en el portal; se deja porque la usan las pruebas y la base sigue
  marcando Urgente un pedido con peligros (`peligro_urgente`).
- Las pruebas de punta a punta del portal y del despacho eligen la prioridad en la lista y verifican que las tres
  preguntas no estén.
