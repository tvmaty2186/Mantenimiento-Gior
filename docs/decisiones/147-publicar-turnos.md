# ADR 147 – Publicar turnos: el técnico ve el cronograma recién cuando se publica, con aviso de los cambios

**Fecha:** 2026-12-21 · **Estado:** aceptada · **Se apoya en:** ADR 092 (planilla del mes), ADR 121 (Mis turnos en la app), ADR 130 (avisos).

Pedido del dueño (21/12): "Le agregaría un botón **Publicar turnos**. Mientras el coordinador arma el cronograma, el
técnico no lo ve hasta que el coordinador pone publicar. En ese momento todos los turnos se publican para que cada
técnico lo vea desde su aplicación. Y si hubo algún cambio, cuando el coordinador lo publica, le avisa al técnico que
hubo un cambio en su turno."

## Decisión
- **`turnos` es el borrador.** Lo ven y lo cambian quienes ven los turnos de toda la empresa (Administrador,
  Coordinador y gerencia). Ahí sigue todo como antes (planilla, Cargar turno, De guardia ahora). El despacho de
  urgencias y el portal del local siguen usando lo cargado: son la operación del día y no los ve el técnico.
- **`turnos_publicados`** es lo que ve cada técnico (y quien ve solo lo propio o sus técnicos a cargo): la app
  (`mis_turnos`, el turno de hoy del Inicio) y el panel (`turnos_visibles`). Guarda el nombre, la sigla, el color y el
  horario de la ficha tal como estaban al publicar.
- **`publicar_turnos(empresa)`** (permiso `turnos.editar`): copia solo lo que cambió (bajas y altas, con auditoría) y
  anota la publicación en `publicaciones_turnos` (quién, cuándo, cuántos cambios y personas). A cada persona con algún
  día cambiado **de hoy en adelante** le manda **un solo aviso** (tipo `turnos.publicados`, grupo Mis tareas):
  "Ya están tus turnos" la primera vez o "Cambiaron tus turnos", con hasta 3 días ("Mar 23/12: Tarde 14:00 a 22:00;
  Mié 24/12: Franco y 4 días más."). Un día borrado dice "Sin turno". El cambio de color de una ficha no avisa.
  A quien publica no se le avisa lo suyo. Dos personas publicando a la vez: una espera a la otra.
- **`turnos_por_publicar(empresa)`**: cuántos cambios y de cuántas personas faltan publicar, y la última publicación.
- **Panel:** arriba de la planilla (mensual y semanal), cartel amarillo "Hay N cambios sin publicar (M personas)."
  con la ayuda "Los técnicos no lo ven hasta que publiques. A quien le cambió algo le llega un aviso." y el botón
  **Publicar turnos**. Sin cambios: "Los técnicos ven todos los turnos. Publicado el (fecha) por (persona).".
- **App:** el aviso, una vez leído, tiene el botón **Mis turnos**.
- Al pasar a este sistema, todo lo ya cargado quedó publicado sin avisar a nadie.

## Consecuencias
- El técnico ya no ve cambios a medio hacer; el coordinador decide cuándo se enteran.
- Si el coordinador cambia el turno de hoy y no publica, el técnico sigue viendo el anterior: el cartel lo recuerda.

## Pruebas
pgTAP `086_publicar_turnos.sql` (borrador oculto al técnico, publicar, aviso la primera vez y al cambiar, solo a quien
cambió, permisos y aislamiento); `011` y `070` ajustadas (el técnico ya no lee el borrador; la app muestra lo
publicado); e2e `planilla-turnos.spec.ts` (cartel, Publicar turnos y mensaje).
