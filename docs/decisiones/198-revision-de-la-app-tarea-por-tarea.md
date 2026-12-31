# ADR 198 – Revisión de la app tarea por tarea, con un Supabase de mentira

**Fecha:** 2026-12-31 · **Estado:** aceptada

## Contexto
Las revisiones de diseño anteriores miraban las pantallas quietas y se les pasaban cosas que solo aparecen al hacer la
tarea (ADR 196). El dueño pidió revisar la app de técnicos tarea por tarea. Hacerlo contra producción ensucia los datos y
depende de que haya OT, pedidos y entregas en el estado justo.

## Decisión
- **Herramienta `apps/mobile/revision/`:**
  - `simulador.cjs` es un Supabase de mentira, con estado y en memoria. Responde sesión, tablas y funciones, y avisa
    las que todavía no simula ("rpc sin simular").
  - `recorridos.cjs` hace cada tarea como el técnico, con una captura por paso a 390 px: OT completa, pausar, pedir
    materiales y Mis pedidos, informe diario, avisos, entregas y devolución de herramientas (con pedir más días).
  - Usa la compilación web de la app, sin tocar producción. Cómo correrla: `apps/mobile/revision/README.md`.
- **Lo que encontró y se arregló:**
  - **Ubicación:** si el GPS fallaba, el técnico veía el error crudo del celular ("[object GeolocationPositionError]" o
    un texto en inglés). Ahora se prueba con la última posición conocida y, si tampoco hay, sale "No pudimos tomar tu
    ubicación" (el mismo mensaje de siempre).
  - **Lo que sigue:** con dos OT de hoy, mostraba primero la de las 14:00 (prioridad alta) y dejaba abajo la de las
    10:00. Entre las de hoy con hora, ahora manda la hora: es el recorrido del día. Las urgentes, atrasadas y en curso
    siguen yendo antes, en su grupo.
  - **Estado del formulario:** decía "Borrador" tanto si faltaba algo como si ya estaba todo. Ahora dice **A medias**
    (falta algo obligatorio) o **Completo** (verde).
  - **OT pausada:** la ayuda decía "tocá Iniciar", pero el botón dice **Seguir con la OT**. Ahora dice "Para seguir
    completando, tocá Seguir con la OT.".
  - **Pausar:** el aviso "Empezaste la OT." quedaba arriba del casillero del motivo. Se saca al tocar Pausar.
- **Segunda vuelta (devolución de herramientas, pedir más días y entregas):**
  - "Firmá con el dedo dentro del recuadro." y "Contá qué pasó." salían arriba de todo, lejos de donde hay que firmar o
    escribir. Ahora salen al lado: en rojo abajo del recuadro de la firma, o con el casillero **Qué pasó** en rojo. Vale
    para **Entregas por confirmar** y **Devoluciones por firmar**.
  - Pedir más días, firmar una devolución que volvió bien y objetar una dañada funcionan sin trabas.
- Toda revisión de la app nueva o grande corre estos recorridos y les agrega el de la tarea nueva (doc 11 §13).

## Consecuencias
- Las revisiones se pueden repetir en minutos y dejan las capturas por paso que necesita el equipo de videos.
- Cuando la app llama a una función nueva, el simulador la avisa y hay que agregarla.
