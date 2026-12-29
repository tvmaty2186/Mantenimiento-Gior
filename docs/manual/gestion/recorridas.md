# Recorridas de local

**Para qué sirve:** el coordinador regional recorre un local, completa el formulario "Recorrida general del local" y, al
enviarlo, cada trabajo a programar y cada equipo que no funciona se vuelve un **ticket** para que el jefe de área lo
asigne a un técnico.
**Quién la ve:** Coordinador regional (sus locales), Gerente y, en Gior, Jefe de área · permiso `recorridas.iniciar` · **Cómo se llega:**
menú › Operación › **Nueva recorrida** (`/admin/recorridas/nueva`), o el botón **Nueva recorrida** en Órdenes de trabajo.

## Qué hay en la pantalla
### Nueva recorrida
| Elemento (texto exacto) | Tipo | Qué hace | Cuándo no aparece / está deshabilitado |
|---|---|---|---|
| Local | Lista con buscador | Locales a tu cargo | — |
| Formulario | Lista con buscador | Formularios publicados con uso "Local" | — |
| Empezar recorrida | Botón | Crea la OT "Recorrida: <local>" a tu nombre, ya En curso, y abre el formulario | — |

### Pregunta "Tareas a programar" (al completar)
| Elemento (texto exacto) | Tipo | Qué hace |
|---|---|---|
| Tarea 1, Tarea 2… | Bloque | Una tarea relevada |
| Qué hay que hacer | Texto | Lo que hay que arreglar (será el título del ticket) |
| Especialidad | Lista | Área del ticket (o "Sin especialidad") |
| Urgencia | Lista | Baja, Media, Alta o Urgente |
| Quitar | Botón | Saca la tarea |
| Agregar tarea | Botón | Suma otra tarea (hasta el máximo de la pregunta) |

### Pregunta "Equipos del local" (al completar)
| Elemento (texto exacto) | Tipo | Qué hace |
|---|---|---|
| Casilla por equipo ("Freidora (EQ-000012)") | Casilla | Lo marca como que no funciona |
| Qué le pasa | Texto (opcional) | Va en la descripción del ticket |
| Cargar equipo | Botón | Abre **Nombre del equipo**, **Tipo de equipo**, **Guardar equipo** y **Cancelar**: lo crea en el local y lo deja elegido. Solo con permiso `equipos.crear` |

### Terminar recorrida
Al enviar el último formulario la recorrida se termina sola: "Recorrida terminada. Queda para validar.". Si quedó una
abierta con todo enviado, en la OT aparece el botón **Terminar recorrida** (solo para quien la hizo).

### Eliminar recorrida
Al pie de la OT y del formulario, solo para quien empezó la recorrida, mientras no la terminó ni envió el formulario.
| Elemento (texto exacto) | Tipo | Qué hace |
|---|---|---|
| "La empezaste vos y todavía no la enviaste: si fue por error, la podés eliminar." | Ayuda | — |
| Eliminar recorrida | Botón | Pide confirmar: "La recorrida queda cancelada y se borra lo que cargaste. ¿Seguro?" |
| Sí, eliminar · Volver | Botones | Confirma o vuelve atrás |

### Tickets generados
En la OT y en el formulario enviado: "Al enviar se crearon estos tickets para que el jefe de área los asigne:" y la
lista "TK-000123 · Título" con su estado. Cada uno abre la ficha del ticket.

## Acciones
### Hacer una recorrida sin OT previa
1. Tocá **Nueva recorrida**.
2. Elegí **Local** y **Formulario** (ejemplo: Palermo · Recorrida general del local).
3. Tocá **Empezar recorrida**.
4. Completá el formulario. En **Trabajos a programar** tocá **Agregar tarea** por cada cosa a arreglar.
5. Si hay equipos fuera de servicio, respondé **Sí** y marcalos en la lista. Si falta uno, **Cargar equipo**.
6. Tocá **Enviar formulario**.
**Resultado:** un ticket por tarea y uno por equipo (urgencia Alta); los equipos quedan **Fuera de servicio**. El
jefe de área recibe el aviso de ticket nuevo.
**Captura:** `gestion/recorridas/nueva`, `gestion/recorridas/completar`, `gestion/recorridas/tickets-generados`

### Recorrida asignada (OT o plan preventivo)
1. El jefe de área crea una OT o un plan con el formulario de uso Local y lo asigna al coordinador regional.
2. El coordinador regional la empieza y completa el formulario como cualquier OT.
**Resultado:** igual que arriba.

### Eliminar una recorrida empezada por error
1. Abrí la recorrida (OT o formulario).
2. Al pie, tocá **Eliminar recorrida** y después **Sí, eliminar**.
**Resultado:** "Eliminaste la recorrida: quedó cancelada.". La OT queda **Cancelada** con el motivo "Recorrida
eliminada por quien la empezó." y se borra lo que habías cargado.
**Captura:** `gestion/recorridas/eliminar`

### Después
- El jefe de área abre cada ticket y lo pasa a OT con un técnico (ficha del ticket › **Crear OT**).
- Al **validar** la OT de un equipo, el equipo vuelve a **Operativo** solo.

## Mensajes posibles
| Mensaje (texto exacto) | Cuándo aparece | Qué hacer |
|---|---|---|
| No hay formularios publicados con uso "Local". Pedí que publiquen uno. | No hay formulario para recorridas | Publicar uno con "Para qué se usa: Local" |
| No tenés locales a cargo para hacer recorridas. | Sin locales asignados | Pedir que te asignen locales |
| Elegí el local. / Elegí el formulario. | Faltó elegir | Elegilo |
| Contá qué hay que hacer en cada tarea (al menos 3 letras). | Una tarea vacía al enviar | Completala o quitala |
| Elegí la urgencia de cada tarea. | Falta la urgencia | Elegila |
| Llegaste al máximo de {n} tareas. | Tope de la pregunta | Juntá tareas parecidas |
| Este local todavía no tiene equipos cargados. | Lista vacía | **Cargar equipo** |
| Solo quien empezó la recorrida la puede eliminar. | Otra persona intenta eliminarla | Pedíselo a quien la empezó |
| Ya enviaste el formulario y salieron tickets: no se puede eliminar. | El formulario ya se envió | Gestioná los tickets |
| La recorrida ya terminó: no se puede eliminar. | Está finalizada, validada o cancelada | — |
| Uno de los equipos elegidos no es de este local. Elegilo de nuevo. | El equipo se trasladó mientras completabas | Volvé a elegir |

## Reglas
- Reenviar una recorrida devuelta no duplica tickets.
- Un equipo de baja no aparece en la lista.
- El coordinador regional aparece como técnico en las listas para asignar (puede completar OT).
