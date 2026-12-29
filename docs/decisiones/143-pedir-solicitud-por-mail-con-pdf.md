# ADR 143 – Pedir por mail lo elegido de una solicitud, con el PDF del detalle

**Fecha:** 2026-12-21 · **Estado:** aceptada · **Completa:** ADR 096 (pasar a otro sector). **Actualizada:** ADR 172 (es una sección propia de la ficha).

Pedido del dueño (21/12): "Pasar a otro sector debe tener un botón que dispare un mail con la solicitud, si se puede
con el PDF adjunto y el cuerpo con el texto… poder seleccionar de los artículos cuáles voy a pedir… que abra Outlook o
el programa de mail instalado en la PC".

## Decisión
- En la ficha, dentro de **Pasar a otro sector**, la parte **Pedir por mail**: una casilla por renglón que falta
  entregar (tildada, con la cantidad que falta, editable), **Para (mail)** y **Texto para el mail**.
- **Para (mail)** recuerda en el navegador de esa PC (`localStorage`, hasta 30) cada dirección usada y, al escribir,
  sugiere las que coinciden con la que se está escribiendo (pedido del dueño, 21/12). No se guardan en la base.
- Un `mailto:` no puede llevar adjuntos (ningún navegador lo permite). Por eso **Armar mail con PDF** baja un `.eml`
  con la cabecera `X-Unsent: 1`: Outlook de escritorio lo abre como mail nuevo, listo para enviar, con el PDF adjunto.
  **Abrir mail sin PDF** usa `mailto:` (cualquier programa de mail) y **Descargar PDF** baja solo el PDF.
- Todo se arma en el navegador (`lib/mailSolicitud.ts`, `lib/pdfSolicitud.ts` con `pdf-lib`): no pasa por el
  servidor ni manda mails desde el sistema (no hay correo propio – bitácora §9). La solicitud no cambia de estado.

## Consecuencias
- Sin base ni app. Prueba unitaria `mailSolicitud.test.ts` y e2e en `solicitudes.spec.ts`.
- Si un día se quiere separar en el sistema lo que va a compras de lo que no, hace falta dividir la solicitud (otro ADR).
