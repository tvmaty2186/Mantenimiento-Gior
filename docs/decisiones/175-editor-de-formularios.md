# ADR 175 – Editor de formularios: tarjetas limpias, tres pestañas y guardado solo

**Fecha:** 2026-12-29 · **Estado:** aceptada

## Contexto
El dueño pidió que crear formularios se parezca a Google Forms: preguntas bien separadas, pantalla limpia y el tipo de dato elegido
al lado de la pregunta. En el editor anterior cada pregunta mostraba cinco botones, el tipo se elegía primero entre veintiún botones
y después no se podía cambiar, y había que acordarse de guardar. Aprobó la maqueta y el orden de las pestañas.

## Decisión
- **Tres pestañas, en este orden:** Configuración (especialidad, para qué se usa, versiones, eliminar), Preguntas y Dónde se usa.
  Un formulario sin preguntas abre en Configuración; uno armado, en Preguntas. La pestaña va en la dirección (`?ver=`).
- **Tarjetas:** una columna sobre fondo suave. Solo la tarjeta elegida muestra controles; las demás se ven como las va a ver quien
  completa. Nombre, descripción y título de sección se escriben ahí mismo.
- **Tipo de pregunta** en una lista con íconos, grupos y buscador, que se cambia cuando sea. `cambiarTipoCampo` (`@gior/shared`)
  conserva el texto, la ayuda, Obligatoria, la condición y las opciones; quita solo las condiciones de otras preguntas que ya no valen.
- **Se guarda solo** el borrador, 1,5 s después de dejar de escribir y al salir. **Publicar** sigue aparte: nadie ve los cambios antes.
  Lo que falta escribir se guarda como "Pregunta sin título" (`completarBorrador`) y se abre vacío (`abrirBorrador`): se puede dejar a
  medio armar, pero no publicarlo así. Lo que la base no acepta (p. ej. un mínimo mayor que el máximo) se marca y no se guarda.
- **Deshacer** (hasta 50 pasos) en lugar de preguntar antes de eliminar.
- **Ordenar** arrastrando (mouse o dedo), con las flechas del teclado o desde los tres puntos. Sin biblioteca nueva.
- **Excepción a ADR 026:** la columna tiene 768 px como máximo. Es una hoja para leer y escribir, no una planilla; el fondo y la barra
  sí ocupan todo el ancho.

## Consecuencias
- No cambia la base ni la app: los formularios, sus versiones y las respuestas siguen igual.
- Cada guardado queda en la auditoría: hay más renglones por edición que antes. Se espera a que la persona deje de escribir.
- Si dos personas editan el mismo formulario, a la segunda se le avisa y no pisa lo de la primera (control de `version`).
- `Desplegable` acepta `icono` y `tramo` (línea entre grupos) para cualquier lista.
