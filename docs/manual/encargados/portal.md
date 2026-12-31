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
| Nombre de la empresa, del local y dirección | Texto | El local que estás viendo | – |
| Cambiar local | Botón | Abre **Elegir local** | Si tenés un solo local |
| Reportar un problema | Botón grande | Abre el pedido nuevo con el local ya elegido | Sin permiso `tickets.crear` |
| Firmá si quedó bien · Firmar ahora | Tarjeta destacada y botón | Un trabajo terminado espera tu firma. Si es uno solo, abre ese pedido justo en la firma; si son varios, abre **Pedidos › Para firmar** | Si no hay nada para firmar |
| Tus pedidos en curso | Lista | Hasta 3 pedidos abiertos, con quién va y qué día. **Ver mis pedidos** abre todos | Si no hay pedidos abiertos |
| Más opciones: Pedidos, Técnicos, Mis equipos, Próximas visitas, Avisos | Renglones | Cada uno abre su pantalla y dice lo más importante ("2 para firmar", "1 en tu local ahora", "3 con problemas", "Próxima: Hoy 09:00", "1 sin leer") | Mis equipos, sin permiso `equipos.ver` |
| Burbuja de color con un número | Marca | Lo pendiente. Roja cuando hay algo para hacer ya (firmar, avisos sin leer) | Si no hay nada pendiente |
| Campanita y tu cuenta (círculo con tus iniciales, arriba) | Botones | La campanita abre **Últimos avisos** (tarjetas chicas, lo urgente en rojo arriba; cada uno abre su pedido; al pie **Ver todos** y **Marcar todo leído**; en el celular ocupa el ancho). Tu cuenta abre un menú con **Mi legajo**, **Mis avisos**, **Ayuda** (en el celular) y, al final, **Salir** (ADR 183) | – |
| ← Mi local | Enlace con flecha | En la ficha de un pedido, vuelve al inicio del portal. En esa pantalla no aparece además **Volver** | Fuera de la ficha del pedido |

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
| **¿Qué equipo? (opcional)** | Elegilo de la lista (tiene buscador). Si no está, elegí **No está en la lista, lo escribo** y completá **Escribí qué equipo es (opcional)**. Si no sabés, dejá **No sé cuál es** |
| **Especialidad (opcional)**: No sé, Refrigeración, Gas, Electricidad… | Elegila si la sabés. No aparece si el equipo elegido ya tiene una |
| **Contá el problema** | Escribí qué pasa |
| **Prioridad**: Baja, Media, Alta, Urgente | Viene en **Media**. Elegí **Urgente** si hay peligro o el local no puede trabajar (lo dice la ayuda abajo de la lista). La lista tiene buscador. El jefe de área la puede cambiar |
| **Fotos** "Sacale foto a lo que falla (y si podés, a la chapita)." Botón **Agregar foto** | Sacá o elegí hasta 3 fotos (de la cámara o de la galería, varias juntas); cada una se saca con la ✕ (**Quitar foto N**) |
| **¿Con quién habla el técnico?** **Nombre (opcional)** y **Teléfono (opcional)** | Vienen de tu legajo: cambialos si va a atender otra persona. Si escribís un teléfono, se revisa |
| **Enviar pedido** | Manda el pedido |

**Resultado:** se abre el pedido con "Listo, recibimos tu pedido." y los botones **Ver mis pedidos** y **Volver al
inicio**. El título se arma solo con el equipo y lo que escribiste, sin repetir el equipo (por ejemplo "Horno convector –
se apaga solo a los 10 minutos.").

Mensajes: "Escribí qué pasa." y "Revisá el teléfono: números, espacios o guiones.". Cuando lo corregís, deja de
marcarse en rojo.

Si el equipo que elegiste ya tiene un pedido abierto, abajo de la lista aparece "Este equipo ya tiene un pedido abierto:
"(título)". Si es lo mismo, escribí en ese pedido." con el botón **Ver ese pedido**, para no repetirlo.

Atajos: leé el QR de la etiqueta del equipo con la cámara del celular, o tocá **Reportar un problema** en la
ficha del equipo (Mis equipos): se abre el pedido con ese equipo ya elegido.
**Captura:** `encargados/portal/reportar-pantalla`

## Estados del pedido
Cada pedido dice en qué está con una palabra y un ícono, igual en la lista y adentro:
- **Recibido**: llegó; dice "Todavía no asignamos técnico".
- **En revisión**: lo está mirando tu coordinador.
- **Técnico asignado**: ya tiene técnico y día. Arriba dice, grande, "Tomás va mañana a las 10:00".
- **Trabajando**: el técnico está en tu local ("Tomás está trabajando desde las 10:05").
- **En pausa**: el trabajo se frenó (por ejemplo, esperando un repuesto).
- **Para firmar**: el técnico terminó y espera tu firma.
- **Terminado**: listo. Si lo firmaste, lo dice. Si falta que lo cierres, dice "Terminaron: cerralo si quedó bien".
- **No se hará**: se rechazó, con el motivo.
- **Unido a otro**: era el mismo problema que otro pedido; seguí ese.

Los que dicen **Lo reportó un técnico** los encontró un técnico nuestro en tu local (ADR 202). Están para que sepas que ya
está avisado y cómo va: no hay que firmarlos ni cerrarlos, y no hace falta reportarlos de nuevo.

Si el día que tenía que ir ya pasó, dice "Tomás tenía que ir el lunes a las 10:00. Te avisamos el día nuevo.".

## Escribir por WhatsApp
Adentro de cada pedido abierto, en **Qué está pasando**, está el botón **WhatsApp** al lado de cada persona:
- **Técnico asignado, en turno ahora**: el técnico que va a hacer el trabajo, solo mientras está en su turno o de guardia.
- **Tu coordinador, las 24 horas**: el coordinador regional que tiene a cargo tu local, siempre.

Se abre WhatsApp con el mensaje empezado: tu local, el número de pedido y el problema.
Si no aparece alguien, es porque no está en turno o no tiene el teléfono cargado en su legajo.
**Captura:** `encargados/portal/pedido-whatsapp`

## Firmar un trabajo
Cuando el técnico termina, arriba del pedido aparece la tarjeta **Firmá si quedó bien** (también en el inicio, con
**Firmar ahora**). Es lo primero que se ve:
1. Tocá **Quedó bien** o **Hay un problema**. Si hay un problema, contá qué quedó mal (es obligatorio).
2. Si querés, escribí un **Comentario** (si hay un problema, es obligatorio).
3. Revisá **Nombre de quien firma** (viene con tu nombre).
4. Dibujá tu firma con el dedo en el recuadro grande. Si no podés, marcá **Firmo escribiendo mi nombre**.
5. Tocá **Firmar**.
Si falta algo, lo dice todo de una vez, al lado de cada parte: "Falta tu firma: dibujala en el recuadro." y, si tocaste
**Hay un problema** sin escribir, "Contá qué quedó mal para poder firmar." en el **Comentario**. Te lleva a lo primero que
falta.
**Resultado:** arriba dice "Listo, firmaste que quedó bien. Gracias." (o que quedó anotado el problema) y el pedido
pasa a **Terminado**. La firma queda en **Conformidad del trabajo**; si hace falta, **Corregir: firmar de nuevo**.
**Captura:** `encargados/portal/firmar`

## ¿Quedó bien? (pedido resuelto)
Si el pedido quedó **Terminado** sin firma, en **Qué está pasando** y en la lista dice "Terminaron: cerralo si quedó
bien" y abajo aparece **¿Quedó bien?** con "Si quedó bien, cerralo…" y dos botones: **Cerrar pedido** (lo da por terminado: "Listo, cerraste el pedido. Gracias.") y **Reabrir** (pide **Motivo** y vuelve a **Reabrir**; si no
escribís el motivo dice "Contá por qué sigue el problema."). Después de reabrir dice "Tu pedido quedó: Recibido.".
**Captura:** `encargados/portal/quedo-bien`

## Pedidos
| Elemento (texto exacto) | Tipo | Qué hace | Cuándo no aparece |
|---|---|---|---|
| Reportar un problema | Botón grande | Pedido nuevo | Sin permiso `tickets.crear` |
| Abiertos (N) | Pestaña | Los pedidos abiertos del local | – |
| Para firmar (N) | Pestaña | Los trabajos terminados que esperan tu firma | Si no hay ninguno |
| Tarjeta del pedido | Enlace | El estado con su ícono, el título y, grande, quién va y qué día ("Tomás va mañana a las 10:00"). Abajo, chico, la fecha y el código (TK-000006) | – |
| Terminados (N) | Sección | Los 3 últimos terminados o que no se harán | Si no hay ninguno |
| Ver todos | Botón | Abre **Terminados**, con buscador | Si no hay terminados |

- **Para firmar**: tocá el pedido y se abre justo en **Firmá si quedó bien** (ver **Firmar un trabajo**).
- Si no hay pedidos abiertos, dice "No hay pedidos abiertos.".

**Captura:** `encargados/portal/pedidos`

### Qué está pasando
Es lo primero de cada pedido: el estado, la prioridad y, grande, quién va y cuándo. Abajo dice **Quién va** (el técnico),
**Llegó** y **Terminó** cuando el técnico empieza y termina, y los botones de **WhatsApp**. Si todavía no hay técnico,
dice "Todavía no asignamos técnico". En pantallas grandes, al lado van lo que contaste,
las fotos, el historial y los mensajes.

### Lo que contaste
Plegado, con lo que mandaste con **Reportar un problema**: qué pasa y el **Contacto** (el teléfono se puede tocar para
llamar). Recién creado el pedido, se ve abierto. No se puede cambiar: si
falta algo, escribilo en **Mensajes**. Los pedidos hechos entre el 30/12 y el 31/12/2026 pueden mostrar también
**¿Funciona?**, **¿Hay peligro?** y **¿Afecta la venta?**; los anteriores al 24/12/2026, **¿Desde cuándo?** y **Horario para ir**.

### Fotos y charla con el técnico
- **Fotos**: las del pedido. Tocá **Agregar foto**, sacala o elegila y se sube sola ("Listo, se sumó la foto.").
- **Qué pasó con el pedido**: la línea de tiempo (recibido, técnico asignado, terminado…), en palabras simples.
- **Mensajes**: la charla con el técnico y la oficina. Lo tuyo dice **Vos**. Escribí en **Escribí un mensaje** y tocá
  **Enviar**. El técnico asignado también escribe desde su app ("Voy para allá", "Quedó funcionando") y te puede mandar
  fotos (ADR 138). Cada respuesta te llega como aviso "Te respondieron en TK-…".

### Terminados
1. En **Pedidos**, en **Terminados**, tocá **Ver todos**.
2. Para buscar, escribí en **Buscar** (por ejemplo "heladera" o "TK-000010") y tocá **Buscar**.
3. Se ven de a 20. Pasá de página con **Siguiente** y **Anterior**.
Si no hay ninguno con esa búsqueda, dice "No hay pedidos terminados con esa búsqueda.".

## Técnicos
| Elemento (texto exacto) | Tipo | Qué hace | Cuándo no aparece |
|---|---|---|---|
| Tu coordinador | Sección | El coordinador regional del local: a quien llamás si algo no avanza | – |
| Llamar | Botón | Llama a tu coordinador | Si no tiene teléfono cargado |
| WhatsApp | Botón | Abre un chat de WhatsApp con tu coordinador, a cualquier hora, o con un técnico del local mientras está en turno | Si no tiene teléfono cargado; en los técnicos, también fuera de turno |
| Técnicos del local (N) | Sección | Los técnicos asignados al local, con sus especialidades | – |
| Estado de hoy | Etiqueta de color | Cómo está hoy cada uno (ver abajo) | – |
| En tu local desde las 11:55 | Texto | Hora en que marcó la llegada con la app | Si no llegó a ningún local hoy |
| Turno hoy: Mañana · 08:00 a 16:00 | Texto | Su turno o guardia de hoy | Si hoy no trabaja |

Estados de hoy:
- **En tu local**: marcó la llegada a tu local con la app y todavía no se fue.
- **En otro local**: está trabajando en otro local.
- **Trabajando**: tiene un trabajo empezado.
- **Disponible**: tiene turno hoy.
- **De guardia**: está de guardia (atiende urgencias).
- **Franco**: hoy no trabaja.
- **No disponible**: vacaciones o licencia (no se dice el motivo).
- **Sin turno hoy**: no tiene turno cargado.

Mensajes: "Este local todavía no tiene coordinador." y "Este local todavía no tiene técnicos asignados.".
A los técnicos se les escribe solo mientras están en turno o de guardia. Fuera de ese horario, escribile a tu coordinador ("Para hablar con él, escribile a tu coordinador.").
**Captura:** `encargados/portal/tecnicos`

## Mis equipos
| Elemento (texto exacto) | Tipo | Qué hace | Cuándo no aparece |
|---|---|---|---|
| Buscar equipo · Buscar | Campo y botón | Busca por nombre, código, tipo, marca, modelo o ubicación | Si el local no tiene equipos |
| Todos (N) | Pestaña | Todos los equipos del local | – |
| Con problemas (N) | Pestaña | Los que están **Con falla**, **Fuera de servicio** o **Con pedido abierto** | – |
| Tarjeta del equipo | Enlace | Nombre, estado, código (EQ-000003) y dónde está; abre la ficha | – |

Un equipo que anda pero tiene un pedido sin terminar dice **Con pedido abierto**. Los que tienen problemas aparecen primero. Mensajes: "Este local todavía no tiene equipos cargados." y "No hay equipos
con esa búsqueda.".

### Ficha del equipo
1. Tocá un equipo.
2. Arriba ves su estado; si tiene un pedido abierto, el aviso "Este equipo tiene un pedido abierto." con el enlace al pedido.
3. Después, **Último arreglo** y **Próxima visita**, el botón **Reportar un problema** (el pedido se abre con el equipo
   elegido) y **Pedidos de este equipo** (los abiertos primero).
4. Los datos técnicos (Código, Tipo, Marca, Modelo, Número de serie, Ubicación, Garantía hasta) están plegados en
   **Datos del equipo**.
Si no tiene pedidos, dice "Este equipo todavía no tiene pedidos.".
**Captura:** `encargados/portal/equipos` y `encargados/portal/ficha-equipo`

## Próximas visitas
Lo que se está haciendo ahora en el local (**Trabajando ahora**, con "Empezó 05/12 10:00") y los trabajos programados
para el próximo mes, agrupados por día ("Martes, 22 de diciembre"). Cada uno dice el trabajo (si es por un pedido tuyo, su
título, y se puede tocar), su estado (**Trabajando**, **En pausa**, **Programada**), si es **Control de rutina** o
**Arreglo de tu pedido**, la hora y quién va ("Todavía sin técnico asignado." si no hay).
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
Tocá el ícono de la persona, arriba. Primero está **Cambiar contraseña** (tocalo para abrirlo). Abajo, tus datos
personales y de contacto: completalos y tocá **Guardar**. Como encargado no ves datos de técnico (vehículo, ropa de
trabajo, sector). Sin salir de Mi local.

## Buscar actualizaciones
Al pie de la pantalla está la versión del sistema y el botón **Buscar actualizaciones**. Mi local se actualiza solo;
si hay una versión nueva mientras lo usás, aparece **Actualizar ahora**.

## Datos demo (para los videos)
Entrá con `encargado@demo.gior` (Palermo Soho) o `supervisor@demo.gior` (Belgrano y Palermo Soho), contraseña `demo1234`.
- Pedidos: TK-000005 para firmar, abiertos y terminados de Palermo; TK-000006 con técnico y día; TK-000011 con
  **Lo que contaste** (heladera que no enfría y pierde agua, antes de abrir, contacto Laura Encargada).
- Técnicos: Sergio Supervisor de coordinador (con teléfono); Tomás Técnico **En tu local** (llegó hace 40 minutos).
- Equipos: Freidora doble **Con falla**; los demás operativos.
- Visitas: Recorrida en curso y **Limpieza de campana y filtros** en los próximos días (dentro de la semana) con Tomás Técnico.
