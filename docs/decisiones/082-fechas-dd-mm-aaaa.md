# ADR 082 – Fechas siempre dd/mm/aaaa y hora de 24 h

**Fecha:** 2026-12-13 · **Estado:** aceptada (pedido del dueño; pendiente de las revisiones del 2026-12-06, punto 2)

## Contexto
Los campos de fecha del panel eran `<input type="date|time|datetime-local">`: el navegador los dibuja según su
idioma, así que en uno en inglés se veían mm/dd/aaaa y AM/PM. Algunas fechas mostradas usaban `toLocaleString('es-AR')`
con `dateStyle: 'short'`, que da `5/12/26` (año de 2 cifras, sin ceros). El dueño pidió: **siempre formato
latinoamericano, dd/mm/aaaa y hora de 24 h**.

## Decisión
- `packages/shared/src/fechas.ts` es la única fuente del formato: `fechaLatina`, `horaLatina`, `fechaHoraLatina`,
  `diaMesHoraLatina` (en hora de Argentina, sin `Intl` ni idioma del equipo), y para editar `valorALatino`,
  `latinoAValor` y `mascaraFecha`.
- `Entrada type="date|time|datetime-local"` de `@gior/ui` se dibuja como `EntradaFecha`: un campo de texto con
  máscara (dd/mm/aaaa, hh:mm, dd/mm/aaaa hh:mm), teclado numérico y botón **Elegir fecha** que abre el calendario
  del navegador solo para elegir. Un campo oculto con el mismo `name` manda el valor de siempre (`aaaa-mm-dd`,
  `hh:mm`, `aaaa-mm-ddThh:mm`): el servidor y la base no cambian. `onChange` recibe ese valor, o `""` si lo escrito
  está incompleto (como un campo nativo); el cuadro se marca en rojo al salir si la fecha no existe.
- La app de técnicos usa las mismas funciones: el selector del celular ya era de 24 h; en la versión web se escribe
  con la misma máscara. Las fechas mostradas en la app pasan a hora de Argentina, como el panel.
- Excel ya exportaba `dd/mm/yyyy hh:mm` y la base `DD/MM/YYYY HH24:MI`: sin cambios.

## Consecuencias
- (+) Igual en cualquier navegador o celular. Se puede escribir rápido sin tocar las barras.
- (−) El calendario desplegable sigue siendo el del navegador (sus nombres de meses pueden salir en otro idioma);
  lo que queda escrito y guardado es siempre dd/mm/aaaa.
- Pruebas: `packages/shared/test/fechas.test.ts`, `e2e/fechas.spec.ts` (navegador en inglés) y las pruebas de punta
  a punta que cargan fechas, ahora en dd/mm/aaaa.
