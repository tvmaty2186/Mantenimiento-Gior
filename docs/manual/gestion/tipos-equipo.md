# Tipos de equipo

**Para qué sirve:** tener una sola lista de tipos de equipo (Heladera, Horno, Freidora…). El campo **Tipo** de cada
equipo y los formularios "para tipos de equipo" se eligen de esta lista, así no hay "Heladera", "heladera" y
"Heladeras" por separado (ADR 111).
**Quién la ve:** administración · permiso `configuracion.administrar` · **Cómo se llega:** Inicio › **Configuración** ›
**Trabajo** › **Tipos de equipo** (`/admin/tipos-equipo`)

## Qué hay en la pantalla
| Elemento (texto exacto) | Tipo | Qué hace | Cuándo no aparece / está deshabilitado |
|---|---|---|---|
| Tipos de equipo | Título | Con la ayuda "La lista del campo Tipo de los equipos y de los formularios. Renombrar un tipo lo cambia en todos lados." | — |
| Nuevo tipo de equipo | Recuadro | Nombre (hasta 60 letras, ej.: "Cámara frigorífica") y botón **Crear** | — |
| Lista de tipos | Lista | Cada tipo con "N equipos · N formularios" que lo usan | — |
| Inactivo | Etiqueta | El tipo está dado de baja: no aparece para elegir | Si está activo |
| Editar | Botón (en cada tipo) | Abre Nombre, **Activo** y **Guardar tipo** / **Cancelar** | — |

## Acciones
### Crear un tipo
1. Escribí el **Nombre** (ejemplo: "Cortadora de fiambre").
2. Tocá **Crear**.
**Resultado:** "El tipo de equipo se creó." y aparece en la lista (ordenada por nombre).
**Captura:** `gestion/tipos-equipo/crear`

### Renombrar un tipo
1. En el tipo, tocá **Editar**.
2. Cambiá el **Nombre** y tocá **Guardar tipo**.
**Resultado:** el tipo cambia en la lista **y en todos sus equipos y formularios**.
**Captura:** `gestion/tipos-equipo/renombrar`

### Dar de baja un tipo
1. En el tipo, tocá **Editar**, destildá **Activo** y tocá **Guardar tipo**.
**Resultado:** queda "Inactivo": ya no se puede elegir. Los equipos que lo tenían lo conservan y se pueden seguir editando.

### Elegir el tipo en un equipo
1. En **Equipos**, abrí un equipo (o **Nuevo equipo**).
2. Tocá **Tipo (opcional)**: se abre la lista con buscador. Elegí el tipo.
3. Si no está, tocá **+ Nuevo tipo de equipo** al final de la lista: se abre la ventana "Nuevo tipo de equipo", escribí
   el nombre y tocá **Crear**. Queda elegido. (Lo puede sumar quien carga equipos; renombrar y dar de baja, solo
   administración.)
4. Tocá **Guardar equipo**.
**Captura:** `gestion/tipos-equipo/en-el-equipo`

### Importar equipos
En **Importar › Equipos** la columna **Tipo** tiene que ser un tipo de la lista (sin importar mayúsculas ni tildes).
Si no está: "Tipo "…" no está en la lista de tipos de equipo (Configuración › Tipos de equipo).".

## Mensajes
| Mensaje (texto exacto) | Cuándo | Qué hacer |
|---|---|---|
| El tipo de equipo se creó. | Al crear | — |
| Ya existe un tipo de equipo con ese nombre. | Nombre repetido (sin importar mayúsculas) | Usá el que ya está |
| Escribí el nombre del tipo. | Nombre vacío | Completalo |
| Elegí un tipo de equipo de la lista. | Se mandó un tipo que no está o está dado de baja | Elegilo de la lista |

## Datos demo
Con `admin@demo.gior`: la lista arranca con los tipos de siempre (Aire acondicionado, Anafe, Bomba de agua, Cafetera,
Cámara frigorífica, Campana, Exhibidora, Fabricadora de hielo, Freezer, Freidora, Grupo electrógeno, Heladera, Horno,
Lavavajillas, Matafuego, Plancha, Tablero eléctrico, Termotanque) más los que ya usan los equipos demo (Cámara,
Tablero, Fabricadora de hielo…).
