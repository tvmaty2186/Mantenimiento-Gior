# ADR 180 – App de técnicos: la OT con su paso a mano, sin señal en todas las pantallas y lo urgente primero

**Fecha:** 2026-12-30 · **Estado:** aceptada

## Contexto
La auditoría de diseño de la app de técnicos (23 hallazgos) mostró que en la OT el botón del paso que sigue y los mensajes quedaban
lejos (había que subir o bajar para ver si algo salió), que varias pantallas decían cosas falsas sin señal ("No hay avisos", términos de
nuevo, la empresa sin elegir), que el pedido de materiales sin señal se perdía, y que lo atrasado o vencido no se distinguía.

## Decisión
- **OT en una sola pantalla larga, con barra fija abajo**: el paso que sigue (**Iniciar**, **Reanudar**, **Pausar** + **Finalizar**, o el
  motivo de la pausa) y el resultado (OK, error o "Sin señal: lo guardamos") quedan siempre a la vista. Al tocar **Finalizar** con cosas
  pendientes, la lista **Para finalizar falta** se actualiza sola mientras se completa (tachado en verde) y la barra dice cuántas faltan.
  Arriba, una tarjeta con lo esencial: estado, vencida o atrasada, local y dirección, horario, vencimiento, **Cómo llegar**, **Llamar**, el
  último mensaje del local y respuestas rápidas.
- **Sin señal, en todas las pantallas**: se muestra lo guardado con una franja única "Sin señal · datos de las HH:MM · N cambios por
  enviar". Si no hay nada guardado se dice eso ("no hay datos guardados"), nunca "No hay OT". Quedan guardadas también las empresas, la
  aceptación de los términos, los avisos, las entregas y devoluciones por firmar. Lo guardado se usa enseguida al abrir la app y, si la red
  falló hace menos de 20 s, en cada pantalla (el cliente de la base tarda unos 7 s en dar por perdida una consulta).
- **Pedido de materiales en la cola**: sin señal se guarda (con sus fotos) y se manda solo, en orden, como las demás acciones. Se ve en Mis
  pedidos como **Sin enviar**.
- **Lo urgente primero**: "Lo que sigue" y Mis OT ordenan: en curso, vencidas o atrasadas, urgentes de hoy, devueltas, el resto de hoy y
  lo demás. Vencida = pasó el vencimiento; atrasada = asignada o devuelta con la hora programada pasada (las OT sin hora, desde el día
  siguiente, ADR 133). Se marcan en rojo con la etiqueta **Vencida** o **Atrasada 2 h**.
- **Tocar sin errar**: botones principales de 56 px, separados 12 px; confirmación al salir, al borrar una tarea y con **Deshacer** al quitar
  una foto, un material o la firma. Listas de más de 5 opciones abren una hoja desde abajo con **Buscar**; las cortas son fichas.
- **Modo sol** (menú de arriba): alto contraste (fondo blanco, texto negro, bordes de 2 px, letra más grande). Se guarda en el celular y
  reinicia la app para aplicarlo.
- Inicio agrupado en **Mi trabajo** y **Mis cosas**; Mis OT con semana y **Ver el mes**; Herramientas con lo vencido en rojo arriba; fechas
  dd/mm/aaaa.

## Consecuencias
- No hay migraciones: todo es de la app (`apps/mobile`) y textos (`packages/ui`).
- `crear_solicitud` no es idempotente: si se corta la señal justo después de mandarlo y antes de la respuesta, el pedido de la cola puede
  quedar dos veces. Es raro; el pañol lo ve repetido y lo cierra. **Resuelto en el ADR 192.**
- "Voy a devolverla" / "Pedir más días" en herramientas vencidas no se hizo: necesita base y panel del pañol. Por ahora la tarjeta roja
  explica cómo devolver.
- La fuente Atkinson Hyperlegible (doc 11) no se agregó: en React Native no hay fuente por defecto global; habría que poner `fontFamily`
  en cada texto y sumar una dependencia. El modo sol agranda la letra.
- Los títulos de los avisos los arma la base; la app los acorta al mostrarlos ("OT nueva: …").
- El modo sol se lee al arrancar (los estilos se arman una vez): por eso reinicia la app.
