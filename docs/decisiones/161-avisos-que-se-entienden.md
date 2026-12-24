# ADR 161 – Avisos que se entienden sin abrirlos

**Fecha:** 2026-12-24 · **Estado:** aceptada (el dueño aprobó la maqueta).

## Contexto
La lista de avisos de la app era monótona: todos iguales, con títulos como "Te asignaron la OT-000077". Había que abrir cada
uno para saber qué era y volver a tocar para llegar a la tarea.

## Decisión
- **Tarjetas separadas** con un círculo de color y un dibujo según el tipo, agrupadas por día. Sin leer resalta; leído se apaga.
  Lo urgente sin leer va primero y con la tarjeta entera en rojo.
- **"Para hacer" y "Para enterarte"**, con la misma separación del panel (ADR 158). El panel pasa a decir "Para enterarte".
- **El título dice qué pasó** y lo escribe la base, así sirve también para el aviso del celular y para el panel: "Trabajo nuevo:
  …", "Urgente: …". Abajo, dónde y cuándo; el código va al final (`· OT-000128`) y la app lo muestra chico.
- **El botón está en la tarjeta** y abre directo la tarea. Tocarlo confirma la lectura (cambia el ADR 066, que pedía
  "Confirmo que lo leí" antes) y frena la alarma del ADR 130: la persona ya vio de qué trabajo se trata.
- **Lo que falta firmar sigue marcado** aunque esté leído, hasta que se firma.
- **Aviso nuevo `solicitud.retirar`:** el pedido listo va en "Para hacer"; los demás cambios (`solicitud.estado`), en "Para
  enterarte".

## Consecuencias
- (+) Se entiende de un vistazo y se llega a la tarea con un toque.
- (−) Los avisos anteriores conservan el texto viejo.
- Quien había apagado "Cambia el estado de mi solicitud" vuelve a recibir "Ya podés retirar tu pedido"; lo puede apagar aparte.
- Migración `20261224001300_avisos_que_se_entienden.sql`; prueba `099_avisos_que_se_entienden.sql`.
