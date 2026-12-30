# ADR 183 – Oficina: "Para hacer hoy", fichas con orden fijo y una sola forma de volver

**Fecha:** 2026-12-30 · **Estado:** aceptada

## Contexto
La auditoría de diseño del 29/12 (informe `oficina-operacion`, hallazgos 1–3 y 6–24, y los de navegación de
`oficina-configuracion` y `portal-local`) encontró que el Inicio no decía qué hacer, que "Tickets abiertos" abría todo,
que en las fichas de ticket y OT lo destructivo resaltaba más que lo que sigue y había tres formas de guardar, que el mes
y la semana de turnos no coincidían, que "Salir" era lo más visible de la barra y que había dos "Volver" (uno cancelaba).

## Decisión
- **Inicio › Para hacer hoy:** tarjetas con conteo que abren la lista ya filtrada (OT vencidas, tickets sin OT, OT sin
  asignar, de hoy y para validar, pedidos por resolver, informes de ayer sin revisar y quién está de guardia). Solo se ven
  las que el permiso deja hacer. En cero, círculo gris con tilde; las vencidas, en rojo.
- **Listas con pestañas y contador** (como Pedidos): Tickets abre en **Pendientes** (abierto y en revisión, lo urgente y
  lo más viejo primero) y Órdenes de trabajo en **Pendientes** (todo menos validadas y canceladas). Los enlaces viejos
  (`estado=abierto`, `abiertas=1`, `estado=nueva`) siguen andando.
- **Ficha del ticket y de la OT:** orden fijo; la acción que sigue arriba; **Cancelar OT** al pie, en rojo discreto; los
  datos editables del ticket dentro de **Datos del ticket**. En la OT, los **Datos** se guardan solos como los técnicos
  ("Guardando…" / "Guardado"): no hay botón **Guardar OT**. La hora se escribe (hh:mm) con atajos 09:00, 14:00 y 18:00.
- **Revisión del informe diario:** tabla nueva `revisiones_informe` (evidencia: solo INSERT, una por técnico y día, nadie
  revisa el suyo). Se ve en el informe, en la lista de Informes diarios y cuenta para Inicio.
- **Navegación:** barra de un renglón; logo de la empresa visible; **Salir**, Mi legajo, Mis avisos y el cambio de empresa
  pasan a un menú de la cuenta (avatar). Las fichas que dependen de otra llevan **← (pantalla)** (`Miga`) y entonces el
  **Volver** genérico se oculta (CSS `:has`); las pantallas del menú no llevan Volver. Ningún botón de cancelar dice "Volver".
- **Campanita:** en el panel y en el portal abre **Últimos avisos** (hasta 8, pedidos al servidor al abrirla con
  `ultimosAvisos`): las mismas tarjetas de Avisos en chico (ADR 182), lo urgente sin leer en rojo y arriba, cada una a
  `/…/avisos/ir/<id>`; al pie **Ver todos** y **Marcar todo leído**. Escape o tocar afuera la cierran; en el celular ocupa
  el ancho. Los dibujos y colores salen de `componentes/avisos/iconos.ts`, compartido con la lista.
- **"Pedido"** en el panel queda solo para materiales; lo que reporta un local es un **ticket**.
- **Turnos:** en el mes, los turnos cargados a mano muestran su sigla (T, GA, GP, V, L, F) con borde punteado y leyenda;
  la semana muestra la sigla y el nombre de la ficha. La ficha elegida se nota (fondo, tilde, "Pintando con").
- Además: Pedidos (botón con la cantidad, "Parte o retiro", "Rechazar pedido", mail plegado con stock), Entregas
  (dos columnas, Editar como botón, Cancelar al pie), Reportes (variación contra el período anterior, rangos como chips),
  Seguimiento (mapa alto, capas plegadas, filtros al elegir, recorrido grueso), calendario preventivo (lleva al próximo año
  con fechas), Despacho y Agenda (textos), Técnicos (sin "clic derecho", columna alineada, cuadrilla "separados").

## Consecuencias
- Migración `20261230004001_revision_de_informes.sql` y prueba pgTAP `110_revision_de_informes.sql`. La regla de lectura
  sigue el ADR 176: `empresas_con('informe_diario.ver')` y, para el alcance por técnicos a cargo, `tiene_permiso(..., tecnico_id)`.
- `BotonVolver` acepta `ocultarEn`; `Desplegable` acepta `sinTodos`; `TablaDatos` no muestra "Ajustar columnas" en tarjetas.
- Inicio hace una consulta más por técnico (informe de ayer): con muchos técnicos convendrá un conteo en la base.
- No se tocaron los avisos ni los colores de estado (tanda 3), las fichas de local/equipo/stock (tanda 5) ni el portal
  salvo su barra y su Volver (tanda 2).
