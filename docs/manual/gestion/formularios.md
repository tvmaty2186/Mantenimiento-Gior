# Formularios: para qué se usan y cómo se reutilizan

**Para qué sirve:** crear un formulario una sola vez (por ejemplo "Mantenimiento de aire" o "Limpieza de freidora")
y usarlo en todas las OT y planes que haga falta. El sistema te lo sugiere según el equipo que elijas.
**Quién la ve:** permiso `formularios.ver` (cambiarlo pide `formularios.editar`) · **Cómo se llega:**
menú › Formularios (`/admin/formularios`)

> Esta ficha cubre "Para qué se usa", las sugerencias y "Dónde se usa" (ADR 051). Las preguntas, condiciones y versiones se
> explican en el doc 05 (ADR 005 y 013).

## Qué hay en la pantalla
### Lista de formularios
| Elemento (texto exacto) | Tipo | Qué hace | Cuándo no aparece |
|---|---|---|---|
| Para qué se usa | Columna | "Cualquier tarea", "El local entero" o "Tipos de equipo: Freidora, ..." | — |

### Ficha del formulario (Datos del formulario)
| Elemento (texto exacto) | Tipo | Qué hace | Cuándo no aparece |
|---|---|---|---|
| Para qué se usa | Lista | Cualquier tarea · Tipos de equipo · El local entero | — |
| Ayuda: "Sirve para sugerirlo al armar una OT o un plan. Los tipos salen de los equipos cargados." | Texto | — | — |
| Tipos de equipo | Lista (varios, con buscador) | Los tipos de la lista [Tipos de equipo](tipos-equipo.md) (Freidora, Cámara, Termotanque...). Los elegidos quedan abajo como etiquetas con ✕ para quitarlos; arriba dice "Elegiste N" | Si no elegiste "Tipos de equipo" |

### Ficha del formulario (sección Dónde se usa)
| Elemento (texto exacto) | Tipo | Qué hace | Cuándo no aparece |
|---|---|---|---|
| Dónde se usa | Sección | Lista los planes y las OT sin terminar que tienen este formulario | — |
| Ayuda: "Al publicar una versión nueva, las OT que se creen desde ahora la usan. Las que ya existen siguen igual." | Texto | — | Si no se usa en ningún lado |
| Planes preventivos (N) | Lista | Cada plan con su local y equipo; enlace a la ficha del plan; "Inactivo" si está pausado | Sin planes |
| OT sin terminar (N) | Lista | Cada OT (nueva, asignada, en curso, pausada o devuelta) con su local y estado; enlace a la OT | Sin OT abiertas |
| "Todavía no está en ningún plan ni en OT sin terminar." | Texto | — | Si se usa en algún lado |

### Nueva OT (sección Formularios)
| Elemento (texto exacto) | Tipo | Qué hace | Cuándo no aparece |
|---|---|---|---|
| Ayuda: "Primero van los que sirven para los equipos elegidos (o para el local, si no elegiste equipos)." | Texto | — | Si no hay sugeridos |
| Sugeridos | Grupo de casillas | Los formularios que sirven para lo que elegiste | Si no hay sugeridos |
| Otros formularios | Grupo de casillas | El resto de los publicados | Si no hay sugeridos (se ve la lista común) |

### Nuevo plan / Editar plan (campo Formulario)
| Elemento (texto exacto) | Tipo | Qué hace | Cuándo no aparece |
|---|---|---|---|
| Sugeridos / Otros formularios | Grupos dentro de la lista Formulario | Los que sirven para el equipo elegido van arriba | Si no hay sugeridos |

### Editor: Tareas para tildar (ADR 170)
| Elemento (texto exacto) | Tipo | Qué hace | Cuándo no aparece |
|---|---|---|---|
| Tareas para tildar | Tipo de pregunta (en **Opciones**) | Lista de tareas numeradas. Quien completa tilda cada una cuando la hizo | — |
| Obligatoria | Casilla | Tildada: hay que tildar todas las tareas para poder enviar. Sin tildar: se envía igual y se ve cuáles faltaron | — |
| Tareas (se tildan al hacerlas) | Lista | **Tarea 1**, **Tarea 2**…, con flechas para ordenarlas y ✕ para quitarlas (hasta 100) | Solo en Tareas para tildar |
| Agregar tarea | Botón | Suma otra tarea | Solo en Tareas para tildar |

Diferencia con **Checklist**: el checklist pregunta cómo está cada cosa (Bien / Mal / No aplica); esta solo confirma que la tarea se hizo.
Diferencia con **Tareas a programar**: esas las escribe quien completa y se vuelven tickets.

### Editor: preguntas de recorrida (ADR 114)
| Elemento (texto exacto) | Tipo | Qué hace | Cuándo no aparece |
|---|---|---|---|
| Tareas a programar | Tipo de pregunta | Quien completa carga tareas (Qué hay que hacer, Especialidad, Urgencia); al enviar, cada una es un ticket del local | — |
| Cantidad máxima | Número | Tope de tareas (1 a 50) | Solo en Tareas a programar |
| Equipos del local | Tipo de pregunta | Quien completa marca los equipos del local que no funcionan; puede **Cargar equipo** | — |
| Un ticket por equipo | Casilla | Crea un ticket "Fuera de servicio: <equipo>" por cada uno | Solo en Equipos del local |
| Marcarlo "Fuera de servicio" | Casilla | Cambia el estado del equipo al enviar | Solo en Equipos del local |

Cómo se completan: ver [Recorridas de local](recorridas.md).

## Acciones
### Marcar un formulario para un tipo de equipo
1. Andá a **Formularios** y abrí el formulario.
2. En **Para qué se usa** elegí **Tipos de equipo**.
3. Tocá **Tipos de equipo**, escribí para buscar y elegí los tipos, por ejemplo **Freidora**.
4. Tocá **Guardar borrador**.
**Resultado:** "El borrador se guardó." y en la lista se ve "Tipos de equipo: Freidora".
**Captura:** `gestion/formularios/uso`

### Armar una lista de tareas para tildar
1. En el formulario, tocá **Agregar pregunta** › **Tareas para tildar**.
2. En **Pregunta** escribí el título (ejemplo: `Limpieza semanal`).
3. Escribí las tareas: **Tarea 1** (ejemplo: `Limpiar filtros`), **Tarea 2** (ejemplo: `Limpiar bandeja`). Con **Agregar tarea** sumás más.
4. Si tienen que estar todas hechas para enviar, tildá **Obligatoria**.
5. Tocá **Guardar borrador** y **Publicar**.
**Resultado:** quien completa ve "1. Limpiar filtros", "2. Limpiar bandeja" con una casilla cada una y arriba "1 de 2 hechas".
En **Ver respuestas** dice "1. Limpiar filtros: Hecha" o "Sin hacer".
**Captura:** `gestion/formularios/tareas-para-tildar`

### Usarlo en una OT (tarea suelta)
1. Andá a **Órdenes de trabajo** › **Nueva OT**.
2. Elegí el **Local** (por ejemplo Palermo Soho).
3. Tildá el equipo (por ejemplo Freidora doble).
4. En **Sugeridos** tildá el formulario.
5. Completá lo demás y tocá **Crear OT**.
**Resultado:** la OT queda con ese formulario para el técnico.
**Captura:** `gestion/formularios/sugeridos-ot`

### Usarlo en un plan (tarea que se repite)
1. Andá a **Planes** › **Nuevo plan**.
2. Elegí **Local** y **Equipo**.
3. En **Formulario**, los de arriba (Sugeridos) son los de ese equipo. Elegí uno.
4. Elegí cada cuánto y tocá **Guardar plan**.
**Resultado:** cada OT que genere el plan lleva ese formulario.

### Completar un formulario desde el panel (con fotos y firma)
1. Abrí la OT y, en **Formularios a completar**, tocá **Completar**.
2. En una pregunta de foto, tocá **Agregar foto** y elegí la imagen (JPG, PNG o Webp, hasta 4 MB). En una de archivo,
   **Subir archivo**. Cada una se sube al elegirla; con **Quitar** se saca.
3. En una firma, firmá en el recuadro y tocá **Usar esta firma**. Queda "Firma cargada.".
4. Tocá **Enviar formulario** (o **Guardar borrador**).
**Resultado:** en **Ver respuestas** se ven las fotos y la firma en miniatura; tocándolas se abren. Ubicación y QR
se completan solo desde la app.

### Ver a quién afecta un cambio
1. Abrí el formulario.
2. Bajá hasta **Dónde se usa**.
3. Tocá un plan o una OT para abrirlo.
**Resultado:** sabés qué planes y OT lo usan antes de publicar una versión nueva.
**Captura:** `gestion/formularios/donde-se-usa`

## Mensajes posibles
| Mensaje (texto exacto) | Cuándo aparece | Qué hacer |
|---|---|---|
| Faltan tareas por tildar. | Se quiso enviar con una lista obligatoria incompleta | Tildá las que faltan, o guardá el borrador y seguí después |
| Agregá al menos una tarea. | Una lista sin tareas | Agregá una |
| Elegí al menos un tipo de equipo. | Elegiste "Tipos de equipo" sin elegir ninguno | Elegí uno o cambiá "Para qué se usa" |
| No hay tipos de equipo. Sumalos en Configuración › Tipos de equipo. | La lista de tipos está vacía o toda dada de baja | Creá los tipos en Tipos de equipo |
| Elegí tipos de equipo de la lista. | Un tipo elegido ya no está en la lista | Elegí otro |
| El archivo pesa más de 4 MB. | Foto o archivo muy pesado | Achicalo |
| Tiene que ser una foto (JPG, PNG o Webp). | En una pregunta de foto elegiste otra cosa | Elegí una imagen |
| Ese tipo de archivo no se puede adjuntar en esta pregunta. | El tipo no está entre los de la pregunta | Usá uno de los permitidos |
| Firmá con el dedo dentro del recuadro. | Usar esta firma sin firmar | Firmá y volvé a tocar |

## Reglas
- Un formulario sirve para muchas OT y planes: no hace falta copiarlo por local.
- La sugerencia no tilda nada sola: solo ordena. Podés elegir cualquier formulario publicado.
- El tipo se compara sin importar mayúsculas: "freidora" y "Freidora" son lo mismo.
- Cambiar "Para qué se usa" no pide volver a publicar.

## + Nuevo … en las listas

En "Área" de Nuevo formulario, al final de la lista está **+ Nuevo …** para crear lo que falta sin salir: ver [Inicio › Crear lo que falta desde una lista](inicio.md#crear-lo-que-falta-desde-una-lista-nuevo-). Lo nuevo queda elegido.
