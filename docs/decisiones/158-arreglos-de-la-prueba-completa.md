# ADR 158 – Arreglos de la prueba completa del panel

**Fecha:** 2026-12-24 · **Estado:** aceptada (pedido del dueño: "Podes corregir todo. Primero y después volvés a probar").

## Contexto
El 24/12 se probó el sistema de punta a punta como administrador. Salieron 11 puntos y varios detalles. El dueño pidió
corregir todo. El punto 8 (el formulario obligatorio en Nueva OT) queda como está: es una regla suya del 19/12.

## Decisión
**Mensajes a la vista.** Después de guardar, la pantalla va sola al primer campo con error o al cartel
(`componentes/irAlMensaje.ts`, dentro de `useEnvio`). Los formularios largos usan `useEnvio`.

**Horas de trabajo sin las pausas.** Trabajo (horas) suma solo el tiempo **en curso**, sacado del historial de la OT
(`trabajo_de_ordenes()`), en Reportes, Excel e Indicadores. Se calcula: vale también para las OT viejas y no se tocó
ningún registro.

**"Lejos" en una visita: solo por la llegada.** El celular avisa la salida cuando el técnico ya se fue, y eso marcaba
Lejos visitas buenas. Las acciones de la OT (iniciar, pausar, finalizar) siguen como antes.

**Una sola regla para saber dónde está un técnico.** Seguimiento GPS usa `ubicar()`, igual que Cuadrillas en vivo: con
una llegada abierta dice **En el local** aunque el celular lleve un rato sin mandar, con "última señal 9:57" al lado.

**Avisos en dos solapas** (panel): **Para hacer** y **Para saber** (`AVISOS_PARA_SABER` en `packages/shared`). Un tipo
nuevo de aviso cae en Para hacer hasta que se lo anote en la lista. El portal del encargado sigue con una sola lista.
Además salen menos avisos por OT: "empezó" y "terminada" una sola vez, y no se repite "tu ticket tiene OT" a quien ya
recibió "OT nueva en tu local".

**Historial del equipo** en su ficha: todas sus OT y tickets.

**Listas anchas.** Una columna puede ser `secundaria`: queda guardada hasta tocar **Ver más columnas** (o si se filtra u
ordena por ella). La elección se recuerda por persona. En el celular, lo mismo con los datos de cada tarjeta.

**"Cuándo se atiende" pasa a ser "Mandar a la guardia" (Sí, ahora / No).** Se pisaba con Prioridad. En la base sigue
siendo `atencion` (inmediata / programada). A la guardia y con otra fecha se contradice: no se guarda.

**Historial de cambios** de a 50 por página, sin palabras internas.

**Informe de la OT:** cada foto y cada firma una sola vez; las preguntas sin responder se cuentan, no se listan.

**Recorridas:** al enviar el último formulario la OT se termina sola. Si quedó una abierta, botón **Terminar recorrida**.

**Toda OT lleva formulario, también la que sale de un ticket.** Era la única puerta que no lo pedía.

**Cuadrillas:** si alguien tiene franco, vacaciones o licencia ese día, avisa pero no frena.

**Detalles:** página que no existe en español y con botón; el ingreso conserva el usuario; turnos que saltean fin de
semana; hoy marcado en la semana; buscador en Nueva recorrida y en Plan en varios locales; Tablero por local con los
problemas primero; listas vacías que no hablan de filtros; en el celular, los filtros de Seguimiento plegados y la
barra de arriba en un renglón.

## Consecuencias
- El **vehículo del legajo** queda para el fijo o propio; los que rotan se cargan en Vehículos (ADR 155). No se unieron:
  son datos distintos.
- El texto nuevo de la guardia en la app sale con la próxima versión de la app.
- Migración `20261224001000_arreglos_del_informe.sql`, prueba 096.
