# Turnos y guardias › Cargar turno / Editar turno

**Para qué sirve:** cargar el horario, la guardia, las vacaciones, la licencia o el franco de una persona. Lo usa la
asignación de técnicos de la OT para saber quién está de turno (ADR 058).
**Quién la ve:** permiso `turnos.editar` (sin él, la ficha del turno se ve solo como texto) ·
**Cómo se llega:** Personal › Turnos y guardias › **Cargar turno** (`/admin/turnos/nuevo`), o en la vista **Semanal**
(`/admin/turnos/semana`) tocando un turno de la grilla. La planilla del mes con fichas de color está en
[Planilla del mes](planilla-turnos.md).

## Qué hay en la pantalla
| Elemento (texto exacto) | Tipo | Qué hace | Cuándo no aparece / está deshabilitado |
|---|---|---|---|
| ← Turnos y guardias | Enlace | Vuelve a la planilla del mes (o a la semana, si se entró desde la vista Semanal) | — |
| "Elegí la persona, el tipo y el horario. Se ve en la semana y en el mes, y llega a la app al publicar." | Ayuda debajo del título | Explica qué se carga | — |
| Persona | Lista desplegable con Buscar | Quién tiene el turno. Al tocarla se abre la lista con **Buscar** arriba (no hace falta poner tildes). Los técnicos aparecen primero, en **Sugeridos**; el resto del personal, en **Otros** | — |
| Tipo de turno | Lista | Trabajo, Guardia activa, Guardia pasiva, Vacaciones, Licencia o Franco | — |
| Guardia pasiva: atiende llamados fuera de horario. Puede caer en un franco. | Ayuda | Explica la guardia pasiva | Solo con "Guardia pasiva" |
| Desde / Hasta | Fecha y hora | Inicio y fin. Una guardia puede cruzar la medianoche | — |
| Repetir todos los días hasta | Fecha (opcional) | Copia el mismo horario todos los días hasta esa fecha | Al editar |
| Saltear sábados y domingos | Casilla | Al repetir, carga solo de lunes a viernes | Al editar |
| Especialidad | Lista desplegable con Buscar (opcional) | Especialidad que cubre en ese turno; la ✕ al lado del campo (o tocarla otra vez) la quita | — |
| + Nueva especialidad | Botón al final de la lista | Abre una ventana con **Nombre** y **Color**; con **Crear** la especialidad se agrega y queda elegida, sin salir del turno | Sin permiso `configuracion.administrar` |
| Nota | Texto (opcional) | Por ejemplo, qué locales cubre | — |
| Cargar turno / Guardar turno | Botón | Guarda | — |
| Borrar turno → Confirmar / Cancelar | Botones | Borra el turno en dos pasos | Al cargar uno nuevo |

## Acciones
### Cargar una guardia que se repite
1. Tocá **Cargar turno**.
2. Tocá **Persona**, escribí parte del nombre (ejemplo: `tam`) y elegí `Tamara Técnica`.
3. En **Tipo de turno** elegí `Guardia pasiva`.
4. Completá **Desde** (ejemplo: lunes 20:00) y **Hasta** (martes 08:00).
5. En **Repetir todos los días hasta** poné el miércoles.
6. Si cubre una especialidad, elegila en **Especialidad**. Si no está, tocá **+ Nueva especialidad**, escribí el nombre y tocá **Crear**.
7. Tocá **Cargar turno**. Aparece "Se cargaron los turnos." y la grilla de esa semana.

### Borrar un turno
1. En la grilla, tocá el turno.
2. Tocá **Borrar turno** y después **Confirmar**. Aparece "El turno se borró.".

## Mensajes
| Mensaje (texto exacto) | Cuándo | Qué hacer |
|---|---|---|
| Se cargaron los turnos. | Se guardó | — |
| Ese horario se pisa con (tipo) ((horario)). — ej.: "Ese horario se pisa con trabajo (08:00–16:00)." | Ya tiene un turno en ese horario; dice cuál | Cambiá el horario o editá el otro turno |
| El turno se borró. | Se borró | — |

## En la semana y en el mes (ADR 183)
Un turno cargado acá se ve en la **semana** con su tipo y horario, y en la **planilla del mes** con su sigla en un recuadro
de borde punteado: **T** trabajo, **GA** guardia activa, **GP** guardia pasiva, **V** vacaciones, **L** licencia, **F** franco.
Al pasar el mouse por la celda se lee el detalle. Los días pintados con fichas en el mes se ven en la semana con la
sigla y el nombre de la ficha.

## Datos demo
- Semana actual: turnos de trabajo de Tomás Técnico y Tamara Técnica; la semana siguiente, vacaciones de Tomás.

## + Nuevo … en las listas

En "Técnico", al final de la lista está **+ Nuevo …** para crear lo que falta sin salir: ver [Inicio › Crear lo que falta desde una lista](inicio.md#crear-lo-que-falta-desde-una-lista-nuevo-). Lo nuevo queda elegido.
