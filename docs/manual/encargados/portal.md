# Mi local (portal de los locales)

**Para qué sirve:** que el local reporte problemas, siga sus pedidos y firme los trabajos, sepa qué técnicos tiene y
quién está hoy, vea sus equipos y cuándo vienen a trabajar.
**Quién la ve:** Encargado de local y Coordinador regional · permiso `tickets.ver` (locales asignados) ·
**Cómo se llega:** entrando con su usuario (o su mail) y contraseña va directo a **Mi local** (`/local`).
El encargado de local **no entra al sistema de gestión** (ADR 134): si abre una dirección del panel (`/admin/…`), vuelve
solo al portal (al mismo pedido, a Avisos o a Mi legajo si es eso lo que abrió; si no, al inicio de Mi local).

Está pensado para el celular. Para tenerlo como una app: en el navegador, menú › **Agregar a la pantalla de inicio**.

## Inicio
| Elemento (texto exacto) | Tipo | Qué hace | Cuándo no aparece |
|---|---|---|---|
| Ayuda | Botón de la barra de arriba (signo de pregunta) | Abre las preguntas frecuentes y un buscador para saber cómo se hace cada cosa del portal | – |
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

## Cambiar de local (coordinador regional)
1. En el inicio, tocá **Cambiar local**.
2. Si tenés muchos, escribí en **Buscar local** (por ejemplo "Kentucky" o "Palermo") y tocá **Buscar**.
3. Tocá el local. El que estás viendo tiene una tilde.
**Resultado:** volvés al inicio con ese local. Queda elegido en ese celular hasta que lo cambies.
Si no hay ninguno con esa búsqueda, dice "No hay locales con esa búsqueda.".
**Captura:** `encargados/portal/cambiar-local`

## Reportar un problema
Todo el pedido está **en una sola pantalla**: completá lo que sepas y tocá **Enviar pedido**. Lo único obligatorio es
**Contá el problema**.

De arriba hacia abajo:

| Parte (texto exacto) | Qué hacés |
|---|---|
| **Local:** el local que estás viendo en el portal | No se pregunta. Si tenés varios, **Cambiar local** te lleva a elegir otro |
| **¿Qué equipo? (opcional)** | Elegilo de la lista. Si no está, elegí **No está en la lista, lo escribo** y completá **Escribí qué equipo es (opcional)**. Si no sabés, dejá **No sé cuál es**. Si tu local no tiene equipos cargados, se escribe directamente |
| **Especialidad (opcional)**: No sé, Refrigeración, Gas, Electricidad… | Elegila si la sabés. No aparece si el equipo elegido ya tiene una |
| **Contá el problema** | Escribí qué pasa |
| **Prioridad**: Baja, Media, Alta o Urgente | Viene en Media. "Urgente: hay peligro o el local no puede trabajar." El jefe de área la puede cambiar |
| **Fotos** "Podés sumar hasta 3 fotos." Botón **Agregar foto** | Sacá o elegí fotos; cada una se saca con la ✕ (**Quitar foto N**). Sin equipo de la lista suma: "Sumá una foto de la chapita con la marca y el modelo." |
| **¿Con quién habla el técnico?** **Nombre (opcional)** y **Teléfono (opcional)** | Vienen de tu legajo: cambialos si va a atender otra persona. Si escribís un teléfono, se revisa |
| **Enviar pedido** | Manda el pedido |

**Resultado:** se abre el pedido con "El ticket se envió. Vas a ver acá cada cambio.". El título se arma solo con el
equipo y lo que escribiste (por ejemplo "Horno convector – Se apaga solo a los 10 minutos."). Las fotos quedan en
**Fotos y archivos**.

Mensajes: "Escribí qué pasa." y "Revisá el teléfono: números, espacios o guiones."

Atajos: leé el QR de la etiqueta del equipo con la cámara del celular, o tocá **Reportar un problema** en la
ficha del equipo (Mis equipos): se abre el pedido con ese equipo ya elegido.
**Captura:** `encargados/portal/reportar-pantalla`

## Escribir por WhatsApp
Adentro de cada pedido abierto está **Escribir por WhatsApp**, con el botón **WhatsApp** al lado de cada persona:
- **Técnico asignado, en turno ahora**: el técnico que va a hacer el trabajo, solo mientras está en su turno o de guardia.
- **Coordinador regional, las 24 horas**: el que tiene a cargo tu local, siempre.

Se abre WhatsApp con el mensaje empezado: tu local, el número de pedido y el problema.
Si no aparece alguien, es porque no está en turno o no tiene el teléfono cargado en su legajo.
**Captura:** `encargados/portal/pedido-whatsapp`

## ¿Quedó bien? (pedido resuelto)
Cuando el técnico termina, el pedido queda **Resuelto** y abajo aparece **¿Quedó bien?** con "Si quedó bien, cerralo…"
y dos botones: **Cerrar ticket** (lo da por terminado) y **Reabrir** (pide **Motivo** y vuelve a **Reabrir**; si no
escribís el motivo dice "Contá por qué sigue el problema."). Después de reabrir dice "El ticket quedó: En revisión.".
**Captura:** `encargados/portal/quedo-bien`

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

### Lo que contó el local
En los pedidos que mandaste con **Reportar un problema** está **Lo que contó el local**, con el **Contacto** (el teléfono
se puede tocar para llamar). Los pedidos anteriores al 24/12/2026 muestran también el peligro, **Qué pasa**,
**¿Funciona?**, **¿Afecta la venta?**, **¿Desde cuándo?** y **Horario para ir**. No se puede cambiar: si
falta algo, escribilo en la conversación del pedido. El técnico asignado también escribe ahí desde su app (por ejemplo
"Voy para allá" o "Quedó funcionando") y te puede mandar fotos, que aparecen en **Fotos y archivos** del pedido (ADR 138).
Cada mensaje del técnico te llega como aviso "Te respondieron: (tu pedido)"; lo que escribís vos le llega al técnico.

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
| Referente técnico | Sección | El coordinador regional del local: a quien llamás si algo no avanza | – |
| Llamar | Botón | Llama al referente | Si no tiene teléfono cargado |
| WhatsApp | Botón | Abre un chat de WhatsApp con el referente, a cualquier hora, o con un técnico del local mientras está en turno | Si no tiene teléfono cargado; en los técnicos, también fuera de turno |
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
A los técnicos se les escribe solo mientras están en turno o de guardia. Fuera de ese horario, escribile al referente.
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
La campanita de arriba (o el botón **Avisos**) muestra tus avisos (el número son los que no leíste). Cada aviso es una
tarjeta (ADR 182):
- A la izquierda, un **círculo de color con un dibujo**: rojo urgente, azul trabajo nuevo o técnico asignado, verde
  terminado, amarillo en pausa o esperando algo, gris para enterarte.
- Arriba, en negrita, **qué pasó**: "Asignamos a Tomás: La freidora no calienta", "Terminaron: Pierde agua la bacha",
  "Te respondieron: …", "En revisión: …". Abajo, **dónde y cuándo** ("Palermo Soho · Mañana a las 10:00"), y al final,
  chico, el código (OT-000012 o TK-000005). La hora va chica a la derecha ("Hace 5 min", "Ayer 18:05").
- Los que no leíste son blancos, con sombra y un punto de color; los leídos se ven grises. Lo urgente sin leer va arriba,
  en una tarjeta roja.
- Van agrupados por día: **Hoy**, **Ayer**, **Esta semana** y **Antes**.
- Si al mismo trabajo le asignaron técnico, ves un solo aviso (el de "Asignamos a…"), no dos.
- **Ver pedido** (en la tarjeta) o el título abren el pedido.
- **Marcar todo leído**: aparece si hay avisos sin leer.
- **Mis avisos**: elegí qué avisos querés recibir. Cada casilla se guarda sola al tocarla: arriba dice "Guardando…" y
  después "Guardado". No hay botón **Guardar**. Los grupos son **Mis pedidos** (Cambia el estado de mi pedido, Me escriben
  en un pedido) y **Mi local** (Hay una urgencia en mi local, Arman un trabajo para mi local, Asignan un técnico a mi
  pedido, El técnico empieza o termina (para firmar)). **Todos los de este grupo** prende o apaga el grupo entero.
- Sin avisos dice "Estás al día" y "No hay avisos. Te contamos acá cómo van tus pedidos.".
**Captura:** `encargados/portal/avisos`, `encargados/portal/mis-avisos`

### Avisos en este celular
Para que te lleguen los avisos al celular aunque no tengas Mi local abierto:
1. Tocá la campanita.
2. Abajo de todo, en **Avisos en este celular**, tocá **Activar avisos**.
3. El celular pregunta si permitís las notificaciones: tocá **Permitir**.
Queda escrito "Los avisos llegan a este celular.". Para dejar de recibirlos, tocá **Desactivar avisos**.
Al tocar el aviso en el celular se abre el pedido.
- En **iPhone**: primero agregá Mi local a la pantalla de inicio y abrilo desde ahí (si no, dice
  "En iPhone, primero agregá Mi local a la pantalla de inicio y abrilo desde ahí.").
- Si dice "El navegador bloqueó los avisos…", entrá a la configuración del sitio en el navegador y permití las notificaciones.
- Si dice "Este navegador no recibe avisos.", tocá **Cómo recibir avisos en el celular** (abre la Ayuda).

## Mi legajo
Tocá **Mi legajo** (o el ícono de la persona, arriba). Podés completar tus datos y tocar **Guardar**, y cambiar tu
contraseña en **Cambiar contraseña**. Sin salir de Mi local.

## Buscar actualizaciones
Al pie de la pantalla está la versión del sistema y el botón **Buscar actualizaciones**. Mi local se actualiza solo;
si hay una versión nueva mientras lo usás, aparece **Actualizar ahora**.

## Datos demo (para los videos)
Entrá con `encargado@demo.gior` (Palermo Soho) o `supervisor@demo.gior` (Belgrano y Palermo Soho), contraseña `demo1234`.
- Pedidos: TK-000005 para firmar, abiertos y terminados de Palermo; TK-000006 con técnico y día; TK-000011 con
  **Lo que contó el local** (heladera que no enfría y pierde agua, antes de abrir, contacto Laura Encargada).
- Técnicos: Sergio Supervisor de referente (con teléfono); Tomás Técnico **En tu local** (llegó hace 40 minutos).
- Equipos: Freidora doble **Con falla**; los demás operativos.
- Visitas: Recorrida en curso y **Limpieza de campana y filtros** en los próximos días (dentro de la semana) con Tomás Técnico.
