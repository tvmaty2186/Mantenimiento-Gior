# Entregas a técnicos › Nueva entrega

**Para qué sirve:** programar lo que un técnico tiene que retirar del pañol (artículos del stock o cosas sueltas,
como una herramienta). Al llegar al pañol, el GPS avisa y el técnico firma la recepción.
**Quién la ve:** permiso `entregas.registrar` · **Cómo se llega:** Materiales › Entregas › **Nueva entrega** (`/admin/entregas/nueva`)

## Qué hay en la pantalla
| Elemento (texto exacto) | Tipo | Qué hace | Cuándo no aparece / está deshabilitado |
|---|---|---|---|
| Técnico | Lista desplegable con Buscar | Quién retira | — |
| Dónde retira | Lista desplegable con Buscar | Pañol, depósito o taller donde lo retira. Si hay uno solo, ya viene elegido. Si no está, **+ Nuevo sitio** (abajo de la lista) abre la ventana "Nuevo sitio" con lo que escribiste como nombre; completá latitud, longitud y tipo y tocá **Crear**: queda elegido sin salir de la entrega | **+ Nuevo sitio** solo con permiso `configuracion.administrar` |
| Qué se entrega | Sección | Un renglón por cosa | — |
| Artículo N | Lista desplegable con Buscar (opcional) | Artículo del stock ("código · nombre"; se puede buscar por código). Tocar el elegido lo quita | — |
| Descripción | Texto | Qué es, si no es un artículo del stock | Deshabilitada con artículo elegido |
| Categoría | Lista | Tipo de cosa | Deshabilitada con artículo elegido |
| Cantidad | Número | Cuánto. Con artículo elegido muestra su unidad (ejemplo: "Cantidad (caja)") | — |
| Quitar N | Botón (tacho) | Saca el renglón | Deshabilitado si hay un solo renglón |
| Agregar renglón | Botón | Suma otro renglón (hasta 50) | — |
| Nota | Texto (opcional) | Aclaraciones | — |
| Nueva entrega / Guardar | Botón | Guarda y le avisa al técnico | — |

## Acciones
### Programar una entrega
1. Tocá **Nueva entrega**.
2. Tocá **Técnico**, escribí parte del nombre y elegilo (ejemplo: `Tamara Técnica`).
3. Elegí **Dónde retira** (ejemplo: `Taller y pañol Barracas`).
4. En **Artículo 1** escribí el código o el nombre (ejemplo: `gua`) y elegí `GUA-NIT · Guantes de nitrilo`. Completá la **Cantidad**.
5. Para algo que no está en el stock, tocá **Agregar renglón** y escribí la **Descripción** (ejemplo: `Taladro percutor`) y la **Categoría**.
6. Tocá **Nueva entrega**. Aparece "Listo. Le avisamos al técnico.".

## Mensajes
| Mensaje (texto exacto) | Cuándo | Qué hacer |
|---|---|---|
| Listo. Le avisamos al técnico. | Se guardó | — |

## Datos demo
- Pañoles: Taller y pañol Barracas, Pañol central. Artículo: GUA-NIT · Guantes de nitrilo.
