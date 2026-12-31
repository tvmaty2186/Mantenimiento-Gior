# ADR 181 – Portal del encargado en palabras simples: quién viene, qué día y firmar arriba

**Fecha:** 2026-12-30 · **Estado:** aceptada; la prioridad calculada con preguntas la reemplaza el ADR 199 (vuelve la lista del ADR 157)

## Contexto
La auditoría de diseño del portal (Mi local) encontró que el encargado, que solo es un cliente interno que pide arreglos,
tenía que leer palabras de gestión ("Con OT", "Paso 3 de 5", "Ticket", "Referente técnico"), buscar abajo de todo quién
iba y qué día, y firmar la conformidad con un formulario largo con cargo, calificación y huella. Su legajo mostraba datos de
técnico (vehículo, ropa, sector). Un equipo con un pedido sin terminar figuraba como "Operativo".

## Decisión
- **Un solo vocabulario: "pedido".** Estados del portal calculados en `apps/web/src/lib/portal-pedido.ts`
  (`estadoDelPedido`) a partir del ticket, la visita de su OT y la conformidad: Recibido, En revisión, Técnico asignado,
  Trabajando, En pausa, Para firmar, Terminado, No se hará, Unido a otro. Cada uno con ícono y una frase grande:
  "Tomás va mañana a las 10:00", "Tomás está trabajando desde las 10:05". Si el día ya pasó, "Tomás tenía que ir… Te
  avisamos el día nuevo." No hay barra de pasos.
- **Lista e inicio:** la tarjeta lleva el estado, el título y quién va y cuándo; código y fecha, chicos, al final. El inicio
  muestra la tarjeta "Firmá si quedó bien" y los pedidos en curso; los demás accesos van en renglones de "Más opciones".
- **Firmar arriba:** cuando el trabajo espera firma, es lo primero del pedido (`#conformidad`). Dos botones grandes
  (Quedó bien / Hay un problema), comentario obligatorio solo si hay problema, puntaje opcional plegado, nombre ya
  completado, recuadro de firma alto (`PanelFirma grande`). El error lleva al campo y la confirmación queda arriba, a la
  vista. La firma del encargado no muestra huella ni "registrada por". El panel y la app no cambian.
- **Prioridad desde las respuestas** (`prioridadDelReporte` en `@gior/shared`): peligro → urgente; no funciona o paró un
  sector → alta; a medias o un poco → media; funciona o no afecta la venta → baja; sin respuestas → media. Se calcula
  en el servidor; el encargado ya no la elige.
- **Título del pedido:** `tituloDelReporte` no repite el equipo si el texto ya lo nombra y pone en minúscula la primera
  letra después de " – " (salvo siglas).
- **Pedido en dos columnas en pantallas grandes:** a la izquierda qué está pasando y la firma; a la derecha lo que contó,
  fotos, historial y mensajes. Excepción a ADR 026: el resto del portal sigue en una columna centrada (es un portal de
  celular); solo el pedido se ensancha (`data-ancho="amplio"`).
- **Fotos con un toque:** elegir la foto la sube sola. **Mensajes** como chat ("Vos").
- **Equipos:** un equipo operativo con pedido abierto dice "Con pedido abierto" y entra en "Con problemas". La ficha muestra
  último arreglo y próxima visita; los datos técnicos, plegados.
- **Mi legajo del encargado** (`CamposLegajo modo="local"`): sin Trabajo, Ropa ni Sector; "Cambiar contraseña" arriba, como
  paso aparte. Los valores ocultos se mandan igual para no borrarlos.
- **Campos de 48 px** de alto en el portal (`.gior-portal`).

## Consecuencias
- No hay migraciones ni cambios en la base: todo sale de datos que ya existían.
- Los textos nuevos están en el grupo `portal` de `es-AR.ts`; "Referente técnico" pasa a "Tu coordinador".
- Quedan para otras tandas: bandeja y configuración de avisos (tanda 3), barra de arriba y botón Volver (tanda 4).
