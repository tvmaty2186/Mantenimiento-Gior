# Turnos y guardias (planilla del mes) y Fichas de turno

**Para qué sirve:** cargar en una sola tabla los turnos, francos y ausencias de todos los técnicos de todo el mes,
con una ficha de color por cada turno (ADR 092).
**Quién la ve:** permiso `turnos.ver` (con `turnos.editar` se puede cargar y publicar; el técnico ve solo su fila,
como **Mis turnos**, y solo lo **publicado** – ADR 147) · **Cómo se llega:** Personal › **Turnos y guardias** (`/admin/turnos`). Es la vista que se abre siempre.

## Qué hay en la pantalla
| Elemento (texto exacto) | Tipo | Qué hace | Cuándo no aparece / está deshabilitado |
|---|---|---|---|
| Elegí una ficha y tocá el día de cada técnico. Tocá de nuevo para sacarla. | Ayuda | Explica cómo se carga | Sin `turnos.editar` |
| Fichas | Botón | Abre **Fichas de turno** para crear o cambiar fichas | Sin `turnos.editar` |
| Cargar turno | Botón | Carga un turno suelto con fecha y hora (ver [Cargar turno](turnos.md)) | Sin `turnos.editar` |
| Mensual / Semanal | Botones | Cambian la vista. **Mensual** es la planilla; **Semanal** es la grilla de la semana | — |
| "Hay N cambios sin publicar (M personas)." (o "Hay 1 cambio sin publicar.") con la ayuda "Los técnicos no lo ven hasta que publiques. A quien le cambió algo le llega un aviso." | Cartel amarillo | Lo cargado o cambiado que los técnicos todavía no ven (ADR 147) | Sin `turnos.editar` o sin cambios |
| **Publicar turnos** | Botón (en el cartel) | Publica todo: los técnicos lo ven en la app y a cada uno con cambios de hoy en adelante le llega **un** aviso con los días. Mensaje: "Listo. Se publicaron los turnos y se avisó a N personas." | Sin cambios sin publicar |
| "Los técnicos ven todos los turnos. Publicado el 21/12/2026 13:52 por (persona)." | Texto | No hay nada por publicar; cuándo y quién publicó la última vez | Con cambios sin publicar |
| (Mes y año), ej. "Diciembre 2026" | Título | Mes que se está mirando | — |
| Mes anterior / Este mes / Mes siguiente | Botones | Cambian de mes | — |
| Paleta de fichas (sigla de color, nombre y horario), ej. "M Mañana 08:00 a 17:00" | Botones | La ficha elegida queda con fondo de color, borde y un tilde; es la que se carga al tocar un día. En el celular van de a dos por renglón y muestran solo la sigla y el nombre (el horario aparece al dejar el dedo o el mouse encima) | Sin `turnos.editar` |
| "Pintando con: (ficha)" + **Soltar ficha** | Texto y botón | Debajo de la paleta: qué ficha estás cargando. **Soltar ficha** deja de cargar (tocar un día ya no cambia nada) | Sin ficha elegida (ADR 183) |
| Borrar | Botón de la paleta | Con este elegido, tocar un día lo deja vacío | Sin `turnos.editar` |
| Tabla: Técnico + un número por día (con la inicial del día: L, M, M, J, V, S, D) | Tabla | Una fila por técnico; sábado y domingo sombreados; el día de hoy subrayado. La columna del nombre queda fija al moverse a los costados y la fila de los días queda fija al bajar | — |
| Técnico (título de la columna) | Botón | Ordena los nombres: A → Z, Z → A y otra vez como venían | — |
| Flecha al lado de Técnico ("Autofiltro de Técnico") | Botón | Abre el autofiltro: **Ordenar A → Z**, **Ordenar Z → A**, **Contiene**, **Buscar**, la lista de nombres con **Seleccionar todo**, **Borrar filtros** y **Aplicar**. Filtrado, el botón se pinta. Queda guardado en esa PC. Sin nadie: "No hay resultados con estos filtros." | — |
| Parte de arriba inmovilizada | Zona | El mes con **Mes anterior** / **Este mes** / **Mes siguiente**, las fichas y el aviso del último cambio quedan fijos debajo de la barra de arriba al bajar la página (pedido del 21/12) | — |
| Celda | Botón | Muestra la sigla con el color de la ficha. Al tocarla carga la ficha elegida; si ya tenía esa misma, queda vacía. Se guarda sola | Sin `turnos.editar` (solo se ve) |
| Día feriado (fondo amarillo, letra **F** y el nombre al pasar el mouse, ej. "Navidad") | Marca | Feriado nacional. No incluye los días puente que decide el gobierno | — |
| Sigla con borde punteado en una celda (**T**, **GA**, **GP**, **V**, **L** o **F**) | Marca | Ese día hay un turno cargado con **Cargar turno**: trabajo, guardia activa, guardia pasiva, vacaciones, licencia o franco. Al pasar el mouse se ve el horario. Antes era un punto gris (ADR 183) | — |
| "Fichas de color: cargadas en esta planilla. Con borde punteado: turnos cargados con Cargar turno (ver la semana)." | Leyenda | Debajo de la planilla. En el celular empieza con "Deslizá la planilla para ver el resto de los días." | — |

## Acciones
### Cargar el mes de un técnico
1. Entrá a Personal › **Turnos y guardias**. Se abre el mes actual.
2. En la paleta tocá **Mañana** (sigla `M`, azul).
3. En la fila de `Tomás Técnico` tocá los días de lunes a viernes. Cada día muestra `M` en azul.
4. Tocá **Franco** (sigla `F`, verde) y tocá los sábados y domingos.
5. Para corregir un día, elegí otra ficha y tocalo: la nueva reemplaza a la anterior.
6. Para vaciar un día, tocalo de nuevo con la misma ficha, o elegí **Borrar** y tocalo.

### Publicar los turnos
1. Cargá o cambiá los turnos en la planilla (o con **Cargar turno**). Arriba aparece el cartel amarillo
   "Hay N cambios sin publicar". Mientras tanto los técnicos siguen viendo lo anterior.
2. Cuando termines, tocá **Publicar turnos**.
**Resultado:** "Listo. Se publicaron los turnos y se avisó a N personas." y el cartel pasa a "Los técnicos ven todos
los turnos. Publicado el …". A cada técnico con algún cambio le llega en el celular "Ya están tus turnos" (la primera
vez) o "Cambiaron tus turnos", con los días: "Mar 23/12: Tarde 14:00 a 22:00; Mié 24/12: Franco y 4 días más.".
**Captura:** `gestion/turnos/sin-publicar`, `gestion/turnos/publicados`

### Ver la semana
1. Tocá **Semanal**. Se ve la semana con los horarios de cada uno (ver [Cargar turno](turnos.md)).
2. Para volver, tocá **Mensual**.

## Fichas de turno (`/admin/turnos/fichas`)
| Elemento (texto exacto) | Tipo | Qué hace | Cuándo no aparece |
|---|---|---|---|
| ← Turnos y guardias | Enlace | Vuelve a la planilla | — |
| Nueva ficha | Botón | Abre el formulario de ficha nueva | — |
| Tabla: Sigla, Nombre, Horario, Tipo de turno, Estado, Editar | Tabla | Todas las fichas; **Editar** abre el formulario de esa ficha | — |
| Nombre | Texto | Ej.: `Tarde` (hasta 40 letras, no se repite) | — |
| Sigla | Texto | Hasta 5 letras; es lo que se ve en cada día. Ayuda: "Hasta 5 letras. Es lo que se ve en cada día." | — |
| Color | Selector de color + muestra | El color de la ficha; al lado se ve cómo queda la sigla | — |
| Tipo de turno | Lista | Trabajo, Guardia activa, Guardia pasiva, Vacaciones, Licencia o Franco | — |
| Todo el día | Casilla | Para francos y ausencias: sin horario | — |
| Desde / Hasta | Hora (hh:mm) | Horario del turno. Ayuda: "Si termina antes de empezar, sigue al día siguiente (ej.: de 17 a 01)." | Con **Todo el día** tildado |
| En uso | Casilla | Destildada, la ficha no aparece en la paleta (los días ya cargados la siguen mostrando) | Al crear |
| Guardar ficha | Botón | Guarda | — |

### Crear una ficha
1. En la planilla tocá **Fichas** y después **Nueva ficha**.
2. **Nombre**: `Tarde`. **Sigla**: `T`. Elegí un **Color**.
3. **Desde** `13:00`, **Hasta** `21:00`.
4. Tocá **Guardar ficha**. Aparece "La ficha se guardó." y la ficha queda en la tabla y en la paleta de la planilla.

## Mensajes
| Mensaje (texto exacto) | Cuándo | Qué hacer |
|---|---|---|
| La ficha se guardó. | Se guardó la ficha | — |
| No hay fichas. Creá una con Nueva ficha. | La empresa no tiene fichas en uso | Tocá **Fichas** › **Nueva ficha** |
| No hay técnicos para cargar turnos. | No hay técnicos en la empresa | Cargá técnicos en Personal |
| Ese horario se pisa con … | El día choca con un turno cargado a mano | Cambiá o borrá ese turno en la vista **Semanal** |
| Revisá los campos marcados. | Falta el nombre, la sigla o el horario | Completá lo marcado |

## Datos demo
- Fichas: Mañana (M, 08 a 17), Noche (N, 17 a 01), Franco (F), Cumpleaños (C), Enfermedad (E), Falta con aviso (FA),
  Falta sin aviso (FS) y Vacaciones (V).
- Mes actual (fuera de esta semana y la siguiente): Tomás Técnico con **M** de lunes a viernes y **F** el fin de
  semana; Tamara Técnica con **N** y **F**. Esta semana y la siguiente, los turnos cargados a mano (punto gris).
