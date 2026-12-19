# Mi local (portal de los locales)

**Para qué sirve:** que el local reporte problemas, siga sus pedidos y firme los trabajos, sepa qué técnicos tiene y
quién está hoy, vea sus equipos y cuándo vienen a trabajar.
**Quién la ve:** Encargado de local y Supervisor regional · permiso `tickets.ver` (locales asignados) ·
**Cómo se llega:** entrando con su usuario (o su mail) y contraseña va directo a **Mi local** (`/local`).
El encargado de local **no entra al sistema de gestión**: si abre una dirección del panel (`/admin/…`), vuelve solo al
portal (al mismo pedido, a Avisos o a Mi legajo si es eso lo que abrió; si no, al inicio de Mi local).

Está pensado para el celular. Para tenerlo como una app: en el navegador, menú › **Agregar a la pantalla de inicio**.

## Inicio
| Elemento (texto exacto) | Tipo | Qué hace | Cuándo no aparece |
|---|---|---|---|
| Hola, (nombre) | Texto | Saludo | – |
| Logo, nombre y dirección del local | Texto | El local que estás viendo | – |
| Cambiar local | Botón | Abre **Elegir local** | Si tenés un solo local |
| Reportar un problema | Botón grande | Abre el pedido nuevo con el local ya elegido | Sin permiso `tickets.crear` |
| Tenés trabajos terminados para firmar. · Firmar ahora | Aviso y botón | Abre **Pedidos › Para firmar** | Si no hay nada para firmar |
| Pedidos | Botón | Abre **Pedidos**. Abajo dice "N para firmar", "N abiertos" o "Sin pedidos abiertos" | – |
| Técnicos | Botón | Abre **Técnicos**. Dice "N en tu local ahora", "N disponibles hoy" o "Nadie disponible hoy" | – |
| Mis equipos | Botón | Abre **Mis equipos**. Dice "N con problemas" o "N equipos" | Sin permiso `equipos.ver` |
| Próximas visitas | Botón | Abre **Próximas visitas**. Dice "Trabajando ahora", "Próxima: Hoy 09:00" (o "22/12 09:00") o "Sin visitas programadas" | – |
| Avisos | Botón | Abre **Avisos**. Dice "N sin leer" o "Al día" | – |
| Mi legajo | Botón | Abre **Mi legajo** ("Tus datos y contraseña") | – |
| Burbuja roja con un número | Marca | Lo pendiente: pedidos para firmar, equipos con problemas o avisos sin leer | Si no hay nada pendiente |
| Campanita, persona y **Salir** (arriba) | Botones | Avisos, Mi legajo y salir del sistema | – |

**Captura:** `encargados/portal/inicio`

## Cambiar de local (supervisor regional)
1. En el inicio, tocá **Cambiar local**.
2. Si tenés muchos, escribí en **Buscar local** (por ejemplo "Kentucky" o "Palermo") y tocá **Buscar**.
3. Tocá el local. El que estás viendo tiene una tilde.
**Resultado:** volvés al inicio con ese local. Queda elegido en ese celular hasta que lo cambies.
Si no hay ninguno con esa búsqueda, dice "No hay locales con esa búsqueda.".
**Captura:** `encargados/portal/cambiar-local`

## Reportar un problema
Todo el pedido está en una sola pantalla: completá lo que sepas y enviá. Solo **¿Qué pasa?** es obligatorio.
1. Tocá **Reportar un problema**.
2. Si tenés más de un local, en **¿En qué local?** ya viene elegido el que estás viendo; cambialo si hace falta.
3. Escribí **¿Qué pasa?** en pocas palabras.
4. **¿Qué equipo?** (opcional) viene en **No sé cuál es**. Si sabés cuál es, elegilo de la lista, o tocá
   **Escanear QR** y apuntá al QR de la etiqueta: se elige solo. Ayuda: "Si no sabés cuál es, dejalo así.
   También podés escanear el QR del equipo.".
5. Si querés, agregá una **Descripción**.
6. Elegí **¿Qué tan urgente es?**: Baja, Media, Alta o Urgente.
7. Tocá **Agregar foto** (hasta 3). Para sacar una, tocá la ✕.
8. Tocá **Enviar pedido**.

Atajos: escaneá el QR de la etiqueta del equipo con la cámara del celular, o tocá **Reportar un problema** en la
ficha del equipo (Mis equipos): se abre el pedido con ese equipo elegido.
**Captura:** `encargados/portal/reportar`

## Pedidos
| Elemento (texto exacto) | Tipo | Qué hace | Cuándo no aparece |
|---|---|---|---|
| Reportar un problema | Botón grande | Pedido nuevo | Sin permiso `tickets.crear` |
| Abiertos (N) | Pestaña | Los pedidos abiertos del local | – |
| Para firmar (N) | Pestaña | Los trabajos terminados que esperan tu firma | Si no hay ninguno |
| Tarjeta del pedido | Enlace | Título, estado, código (TK-000006), fecha y hora; abre el pedido | – |
| Terminados (N) | Sección | Los 3 últimos cerrados o rechazados | Si no hay ninguno |
| Ver todos | Botón | Abre **Terminados**, con buscador | Si no hay terminados |

- **Para firmar**: entrá al pedido, revisá y tocá **Firmar conformidad**. Una vez firmado, el pedido pasa a
  **Abiertos**; si hace falta, se puede corregir desde el pedido con **Corregir: firmar de nuevo**.
- Si no hay pedidos abiertos, dice "No hay pedidos abiertos.".

**Captura:** `encargados/portal/pedidos`

### Técnico y día
Cuando tu pedido ya tiene una orden de trabajo, en el pedido aparece **Técnico y día**:
- **Quién va**: el técnico (o los técnicos). Si todavía no hay, dice "Todavía sin técnico asignado.".
- **Cuándo**: el día y la hora en que va. Si todavía no hay, dice "Todavía sin día.".
- **Llegó** y **Terminó**: aparecen cuando el técnico empieza y termina el trabajo.

### Terminados
1. En **Pedidos**, en **Terminados**, tocá **Ver todos**.
2. Para buscar, escribí en **Buscar** (por ejemplo "heladera" o "TK-000010") y tocá **Buscar**.
3. Se ven de a 20. Pasá de página con **Siguiente** y **Anterior**.
Si no hay ninguno con esa búsqueda, dice "No hay pedidos terminados con esa búsqueda.".

## Técnicos
| Elemento (texto exacto) | Tipo | Qué hace | Cuándo no aparece |
|---|---|---|---|
| Referente técnico | Sección | El supervisor regional del local: a quien llamás si algo no avanza | – |
| Llamar | Botón | Llama al referente | Si no tiene teléfono cargado |
| WhatsApp | Botón | Abre un chat de WhatsApp con el referente | Si no tiene teléfono cargado |
| Técnicos del local (N) | Sección | Los técnicos asignados al local, con sus especialidades | – |
| Estado de hoy | Etiqueta de color | Cómo está hoy cada uno (ver abajo) | – |
| Llegó a las 11:55 | Texto | Hora en que marcó la llegada con la app | Si no llegó a ningún local hoy |
| Hoy: Mañana · 08:00 a 16:00 | Texto | Su turno o guardia de hoy | Si hoy no trabaja |

Estados de hoy:
- **En tu local**: marcó la llegada a tu local con la app y todavía no se fue.
- **En otro local**: está trabajando en otro local.
- **Trabajando**: tiene un trabajo empezado.
- **Disponible**: tiene turno hoy.
- **De guardia**: está de guardia (atiende urgencias).
- **Franco**: hoy no trabaja.
- **No disponible**: vacaciones o licencia (no se dice el motivo).
- **Sin turno hoy**: no tiene turno cargado.

Mensajes: "Este local todavía no tiene referente técnico." y "Este local todavía no tiene técnicos asignados.".
El teléfono de los técnicos no se muestra: para pedir algo, reportá un problema o hablá con el referente.
**Captura:** `encargados/portal/tecnicos`

## Mis equipos
| Elemento (texto exacto) | Tipo | Qué hace | Cuándo no aparece |
|---|---|---|---|
| Buscar equipo · Buscar | Campo y botón | Busca por nombre, código, tipo, marca, modelo o ubicación | Si el local no tiene equipos |
| Todos (N) | Pestaña | Todos los equipos del local | – |
| Con problemas (N) | Pestaña | Solo los que están **Con falla** o **Fuera de servicio** | – |
| Tarjeta del equipo | Enlace | Nombre, estado, código (EQ-000003) y dónde está; abre la ficha | – |

Los que tienen problemas aparecen primero. Mensajes: "Este local todavía no tiene equipos cargados." y "No hay equipos
con esa búsqueda.".

### Ficha del equipo
1. Tocá un equipo.
2. Ves su estado, **Datos del equipo** (Código, Tipo, Marca, Modelo, Número de serie, Ubicación dentro del local,
   Garantía hasta) y **Pedidos de este equipo**.
3. Para reportar algo de ese equipo, tocá **Reportar un problema**: el pedido se abre con el equipo elegido.
Si no tiene pedidos, dice "Este equipo todavía no tiene pedidos.".
**Captura:** `encargados/portal/equipos` y `encargados/portal/ficha-equipo`

## Próximas visitas
Lo que se está haciendo ahora en el local (**Trabajando ahora**, con "Empezó 05/12 10:00") y los trabajos programados
para el próximo mes, agrupados por día ("Martes, 22 de diciembre"). Cada uno dice el trabajo, su estado, si es
**Mantenimiento preventivo** o **Arreglo**, la hora y quién va ("Todavía sin técnico asignado." si no hay).
Si no hay nada, dice "No hay visitas programadas para el próximo mes.".
**Captura:** `encargados/portal/visitas`

## Avisos
La campanita de arriba (o el botón **Avisos**) muestra tus avisos (el número son los que no leíste). Tocá un aviso
para abrir su pedido.
- **Marcar todo leído**: aparece si hay avisos sin leer.
- **Mis avisos**: elegí qué avisos querés recibir y tocá **Guardar**.

### Avisos en este celular
Para que te lleguen los avisos al celular aunque no tengas Mi local abierto:
1. Tocá la campanita.
2. En **Avisos en este celular**, tocá **Activar avisos**.
3. El celular pregunta si permitís las notificaciones: tocá **Permitir**.
Queda escrito "Los avisos llegan a este celular.". Para dejar de recibirlos, tocá **Desactivar avisos**.
Al tocar el aviso en el celular se abre el pedido.
- En **iPhone**: primero agregá Mi local a la pantalla de inicio y abrilo desde ahí (si no, dice
  "En iPhone, primero agregá Mi local a la pantalla de inicio y abrilo desde ahí.").
- Si dice "El navegador bloqueó los avisos…", entrá a la configuración del sitio en el navegador y permití las notificaciones.

## Mi legajo
Tocá **Mi legajo** (o el ícono de la persona, arriba). Podés completar tus datos y tocar **Guardar**, y cambiar tu
contraseña en **Cambiar contraseña**. Sin salir de Mi local.

## Buscar actualizaciones
Al pie de la pantalla está la versión del sistema y el botón **Buscar actualizaciones**. Mi local se actualiza solo;
si hay una versión nueva mientras lo usás, aparece **Actualizar ahora**.

## Datos demo (para los videos)
Entrá con `encargado@demo.gior` (Palermo Soho) o `supervisor@demo.gior` (Belgrano y Palermo Soho), contraseña `demo1234`.
- Pedidos: TK-000005 para firmar, abiertos y terminados de Palermo; TK-000006 con técnico y día.
- Técnicos: Sergio Supervisor de referente (con teléfono); Tomás Técnico **En tu local** (llegó hace 40 minutos).
- Equipos: Freidora doble **Con falla**; los demás operativos.
- Visitas: Recorrida en curso y **Limpieza de campana y filtros** en los próximos días (dentro de la semana) con Tomás Técnico.
