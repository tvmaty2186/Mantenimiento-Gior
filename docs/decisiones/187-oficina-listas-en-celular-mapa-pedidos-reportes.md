# ADR 187 – Oficina: "Filtrar y ordenar" en el celular, menú "Más", mapa protagonista y gráfico por local

**Fecha:** 2026-12-30 · **Estado:** aceptada

## Contexto
La tanda 4 (ADR 183) dejó a medias cuatro hallazgos del informe `oficina-operacion` de la auditoría de diseño:
9 (en el celular la primera fila de las listas aparecía a ~750 px de 844, con la fila "Ver más datos / Ajustar columnas /
Restablecer vista" y tres botones apilados), 12 (Seguimiento GPS: lista de técnicos al costado con 500 px vacíos, capas
arriba del mapa, tramos del recorrido al final de la página, tabla cortada en el celular), 15 (cuatro botones por tarjeta
de pedido) y 19 (reportes sin gráfico y tablas cortadas a 1440).

## Decisión
- **`TablaDatos` en el celular** (doc 11 §14.5): la barra queda en buscador + "Mostrando N de M" + **Filtrar y ordenar**,
  que abre `HojaInferior` (nuevo, `@gior/ui`: `<dialog>` modal pegado abajo; Escape, tocar el fondo y la ✕ la cierran).
  Adentro: **Ordenar por** (un `Desplegable` con buscador, "Como viene" = sin orden) y la dirección; **Filtrar por** (un
  `Desplegable` múltiple con buscador por columna, sobre los mismos `filtros` del autofiltro: elegir valores = filtro
  "valores"; ninguno = sin filtro); **Ver todos los datos** (`verTodas`) y **Ver también lo inactivo**. Todo se aplica al
  momento y se guarda en las preferencias como siempre; el botón muestra cuántos cambios hay ("Filtrar y ordenar (2)").
  En la computadora no cambia nada.
- **`Encabezado`**: la descripción no se muestra en el celular, y la nueva prop `mas` lleva lo que no es la acción
  principal: inline en la computadora y dentro de **Más ▾** (`MenuMas`) en el celular. Se usa en Órdenes de trabajo,
  Equipos, Planes y Seguimiento. `Submenu` (pestañas) va en un solo renglón deslizable en el celular.
- **`MenuMas`** (`apps/web/src/componentes`): botón "Más ▾" con `opciones` (menú de acciones: `role="menu"`, flechas,
  Inicio/Fin, Escape devuelve el foco, tocar afuera o Tab lo cierran; con más de 7 opciones, buscador) o con `children`
  (botones ya armados). Una opción con `enviar` es un botón `submit` con `name="accion"`, así funciona dentro del
  formulario de la tarjeta.
- **Pedidos**: "Entregar 5 m" (ADR 183) + **Más** con **Entregar una parte**, **Avisar para retirar** (abren la misma
  ventana con la forma ya elegida), **Llegó**, **Mandar a compras** y **Rechazar** (rojo). Con una sola opción, botón
  suelto. Sin nada en depósito, **Sin stock** en rojo. Igual en la tarjeta y en la ficha (ADR 169).
- **Seguimiento GPS**: mapa a `60vh` (celular) / `70vh` (computadora); a la izquierda (desde `xl`) el panel
  **Última posición** con iniciales, estado, última señal, lugar y el botón **Ver recorrido**; al ver uno, la lista queda
  con ese técnico (**Ver todos los técnicos**) y debajo **Tramos del recorrido** numerados. Las capas pasan a **Capas ▾**
  sobre el mapa (con buscador, Escape y tocar afuera), para todos los mapas. El botón "Filtrar el mapa" queda en
  `<noscript>` (los filtros ya se aplican al elegir). "Locales que piden atención" en tarjetas en el celular.
- **Reportes**: gráfico **OT por local** de barras CSS (sin librería): los 12 locales con más OT, barra = creadas y parte
  oscura = para validar o validadas, número al lado, texto para lectores de pantalla por barra y la tabla debajo con todo.
  Las tablas entran a 1440: el nombre con "…" (`anchoMax`) y el desglose (correctivas, preventivas, solución,
  preventivas al día, tickets; locales atendidos) en **Ver más columnas**. En el celular, Desde y Hasta en un renglón.

## Consecuencias
- Sin cambios en la base. Textos nuevos en `textos.oficina` (bloque ADR 187).
- e2e: `vista-movil.spec.ts` (nueva), y actualizadas `solicitudes`, `entregas-parciales`, `seguimiento`, `en-vivo` y
  `reportes` (gráfico y que las tablas no se desplacen de costado a 1440).
- El `children` de `Encabezado.mas` se dibuja dos veces (uno oculto según el ancho): lo que lleva estado propio (p. ej.
  **Generar ahora** en Planes) tiene un estado por copia; no molesta porque solo una se ve.
- No se hicieron los puntos numerados sobre la línea del recorrido en el mapa (la lista de tramos ya está numerada).
