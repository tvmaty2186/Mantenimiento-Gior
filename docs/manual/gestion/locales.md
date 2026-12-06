# Locales

**Para qué sirve:** cargar los locales de la empresa con su dirección, horario, ubicación en el mapa e imagen
(foto del frente o logo), y ver sus equipos.
**Quién la ve:** permiso `locales.ver` (el encargado ve solo sus locales) · **Cómo se llega:** Activos › Locales (`/admin/locales`)

## Qué hay en la pantalla
| Elemento (texto exacto) | Tipo | Qué hace | Cuándo no aparece / está deshabilitado |
|---|---|---|---|
| Nuevo local | Botón | Abre el alta de un local | Sin permiso `locales.crear` |
| Tabla de locales | Tabla | Un local por fila. El nombre abre la ficha | — |

### Ficha del local
| Elemento (texto exacto) | Tipo | Qué hace | Cuándo aparece |
|---|---|---|---|
| Sumar encargado | Botón (arriba a la derecha) | Abre "Invitar a una persona" con el rol de encargado y este local ya elegidos | Con permiso `usuarios.invitar` |
| Imagen del local | Sección | Muestra la imagen (o "Sin imagen") | Si tiene imagen, o si podés cambiarla |
| Imagen nueva | Selector de archivo | Elegí una imagen PNG, JPG o Webp de hasta 1 MB. En el celular podés sacar una foto | Con permiso `locales.editar` |
| Quitar la imagen | Casilla | Al guardar, deja el local sin imagen | Con permiso `locales.editar` y si hay imagen |
| Guardar imagen | Botón | Guarda la imagen nueva o la quita | Con permiso `locales.editar` |
| Datos del local: Nombre, Código, Dirección, Teléfono, Horario de atención, Activo (en uso) | Campos | Datos del local | Siempre (sin `locales.editar`: "Podés ver estos datos, pero no modificarlos.") |
| Ubicación: Latitud, Longitud, Radio de tolerancia (m) | Campos | Dónde está el local y a qué distancia se considera que el técnico está ahí | Siempre |
| Usar mi ubicación, Ver en el mapa, Validar ubicación, Quitar ubicación | Botones | Toman, muestran, validan o borran la ubicación | Según permisos y si hay ubicación |
| Guardar local | Botón | Guarda los datos | Con permiso `locales.editar` |
| Guardar y volver | Botón (en lugar de "Guardar local") | Cuando el local se crea desde "+ Nuevo local" de otra planilla (ej.: Nueva OT): lo guarda y vuelve a esa planilla con el local elegido (ADR 058) | Solo al crear desde otra planilla |
| Equipos del local, Agregar equipo | Sección y botón | Equipos del local; agregar uno nuevo | Con permiso `equipos.ver` / `equipos.crear` |

## Acciones
### Sumar al encargado del local
1. En la ficha del local, tocá **Sumar encargado**.
2. Escribí el **Email** y el **Nombre** (el **Rol** "Encargado de local" y el local ya vienen elegidos).
3. Tocá **Invitar**.
**Resultado:** le llega el mail de invitación; cuando entra, ve solo este local.
**Captura:** `gestion/locales/sumar-encargado`

### Poner o cambiar la imagen del local
1. Abrí la ficha del local (tocá su nombre en la tabla).
2. En **Imagen del local**, tocá **Imagen nueva** y elegí la foto del frente o el logo del local.
3. Tocá **Guardar imagen**.
**Resultado:** "Se guardó la imagen." Se ve arriba de los datos del local.
**Captura:** `gestion/locales/imagen`

### Quitar la imagen
1. Tildá **Quitar la imagen**.
2. Tocá **Guardar imagen**.
**Resultado:** "Se guardó la imagen." y aparece "Sin imagen".

### Cambiar los datos del local
1. En la ficha, cambiá los datos (ejemplo: **Horario de atención** `Lunes a sábado de 8 a 23`).
2. Tocá **Guardar local**.
**Resultado:** "El local se guardó."

## Mensajes posibles
| Mensaje (texto exacto) | Cuándo aparece | Qué hacer |
|---|---|---|
| Elegí una imagen o tildá Quitar la imagen. | Tocaste Guardar imagen sin elegir una | Elegí la imagen |
| La imagen pesa más de 1 MB. Achicala y probá de nuevo. | La imagen es muy grande | Achicala o sacá otra foto |
| Tiene que ser una imagen PNG, JPG o Webp. | El archivo no es una de esas imágenes | Guardalo como JPG o PNG |
| No tenés permiso para cambiar esta imagen. | No tenés `locales.editar` en ese local | Pedile el permiso a administración |

## Reglas y permisos
- Cambiar la imagen: `locales.editar` en ese local. Verla: quien ve el local.
- La imagen queda en un lugar público (como un logo). No subas fotos con datos privados.

## Datos demo para practicar
- **Palermo** tiene imagen; **Belgrano**, **Caballito** y **Recoleta** no.
- `admin@demo.gior` cambia imágenes; `encargado@demo.gior` ve Palermo y su imagen, pero no la cambia.
