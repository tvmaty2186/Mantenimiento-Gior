# Locales

**Para qué sirve:** cargar los locales de la empresa con su marca, dirección, localidad, razón social y CUIT,
horario, ubicación en el mapa e imagen (foto del frente o logo), y ver sus equipos. La empresa del sistema es el
grupo (ejemplo: Grupo GIOR); cada local puede ser de otra sociedad del grupo (ADR 085).
**Quién la ve:** permiso `locales.ver` (el encargado ve solo sus locales) · **Cómo se llega:** Activos › Locales (`/admin/locales`)

## Qué hay en la pantalla
| Elemento (texto exacto) | Tipo | Qué hace | Cuándo no aparece / está deshabilitado |
|---|---|---|---|
| Marcas | Botón | Abre **Marcas**: el logo de cada marca de los locales | — |
| Nuevo local | Botón | Abre el alta de un local | Sin permiso `locales.crear` |
| Tabla de locales | Tabla | Un local por fila: Nombre, Código (solo si algún local tiene), Marca (con su logo al lado; sin logo, un recuadro con las iniciales, por ejemplo "KE"), Dirección, Localidad, Razón social, CUIT (30-71430317-8), Ubicación, Equipos, Estado. El nombre abre la ficha. Se puede filtrar y ordenar por cualquier columna (ejemplo: todos los de una razón social) | — |

### Ficha del local
La ficha va en pestañas (ADR 184), cada una con su propio botón de guardar: **Equipos** (la que se abre primero), **Datos y
ubicación**, **Personal** e **Imagen**. Al lado del nombre de cada pestaña va cuántos hay (ejemplo: Equipos 12). La pestaña
queda en la dirección (`?ver=datos`, `?ver=personal`, `?ver=imagen`), así se puede compartir.

En la **ficha del equipo**, el **Historial del equipo** va arriba y abajo las pestañas **Datos**, **Trasladar** y **Etiqueta QR**.
Si el equipo tiene una etiqueta asignada se ve "Etiqueta asignada: <código>" (los códigos largos no se muestran: "Tiene la
etiqueta del sistema: la de Imprimir etiqueta.").

| Elemento (texto exacto) | Tipo | Qué hace | Cuándo aparece |
|---|---|---|---|
| Sumar encargado | Botón (arriba a la derecha) | Abre "Invitar a una persona" con el rol de encargado y este local ya elegidos | Con permiso `usuarios.invitar` |
| Imagen del local | Sección | Muestra la imagen (o "Sin imagen") | Si tiene imagen, o si podés cambiarla |
| Imagen nueva | Selector de archivo | Elegí una imagen PNG, JPG o Webp de hasta 1 MB. En el celular podés sacar una foto | Con permiso `locales.editar` |
| Quitar la imagen | Casilla | Al guardar, deja el local sin imagen | Con permiso `locales.editar` y si hay imagen |
| Guardar imagen | Botón | Guarda la imagen nueva o la quita | Con permiso `locales.editar` |
| Datos del local: Nombre, Código, Dirección, Teléfono, Horario de atención, Marca, Localidad, Razón social, CUIT, Activo (en uso) | Campos | Datos del local. Marca, Localidad y Razón social sugieren lo ya cargado en otros locales; al elegir una razón social conocida se completa el **CUIT** (ayuda: "La sociedad del grupo que explota este local. Al elegir una conocida, se completa el CUIT.") | Siempre (sin `locales.editar`: "Podés ver estos datos, pero no modificarlos.") |
| Ubicación: Latitud, Longitud, Radio de tolerancia (m) | Campos | Dónde está el local y a qué distancia se considera que el técnico está ahí. Si guardás el local con Dirección y sin Latitud ni Longitud, el sistema las busca solo por la dirección y la localidad y la ubicación queda **provisoria** (validala en el local con **Validar ubicación**). Ayuda: "Si las dejás vacías, las buscamos por la dirección. Sirven para controlar visitas y firmas." | Siempre |
| Mapa "Ubicar en el mapa" | Mapa | "Tocá el mapa donde está el lugar. Podés arrastrar la marca para corregirla." Tocar o arrastrar llena Latitud y Longitud solas; si escribís los números, la marca se mueve. También en **Nuevo sitio** y al editar un sitio | En la ventana "+ Nuevo sitio" |
| Usar mi ubicación, Ver en el mapa, Validar ubicación, Quitar ubicación | Botones | Toman, muestran, validan o borran la ubicación | Según permisos y si hay ubicación |
| Guardar local | Botón | Guarda los datos | Con permiso `locales.editar` |
| Guardar y volver | Botón (en lugar de "Guardar local") | Cuando el local se crea desde "+ Nuevo local" de otra planilla (ej.: Nueva OT): lo guarda y vuelve a esa planilla con el local elegido (ADR 058) | Solo al crear desde otra planilla |
| Equipos del local, Agregar equipo | Sección y botón | Equipos del local; agregar uno nuevo | Con permiso `equipos.ver` / `equipos.crear` |
| Historial del equipo | Sección que se abre (en la ficha del equipo) | Está cerrado: tocá el título para abrirlo; el número dice cuántos renglones tiene. "OT terminadas: 4. La última, el 20/12/2026." y todas sus OT y tickets, de lo más nuevo a lo más viejo | Con permiso `ordenes.ver` o `tickets.ver` |
| Historial de traslados | Sección que se abre (en la ficha del equipo) | De qué local a cuál, cuándo, por qué y quién | Siempre |
| Imprimir etiquetas | Botón (en Equipos del local) | Abre **Etiquetas QR**: una etiqueta por equipo activo del local, lista para imprimir en A4 | Si el local tiene equipos |

## Listas largas (ADR 184)
En Locales, Equipos y las demás listas se ven las primeras 200 filas (50 en el celular) y abajo "Se ven 200 de 640." con
**Mostrar 200 más** y **Mostrar todas**. **Buscar** mira todas, no solo las que se ven, y encuentra los códigos sin ceros ni
guiones (`eq42` encuentra `EQ-0042`). En el celular, tocá cualquier parte de la tarjeta para abrir la ficha. En el filtro de
una columna, **Contiene** está en **Más opciones**.

## Acciones
### Imprimir las etiquetas QR de un local
1. En la ficha del local, en **Equipos del local**, tocá **Imprimir etiquetas**.
2. Se abre **Etiquetas QR** con una etiqueta por equipo (QR, código, nombre y local). Ayuda: "Imprimí en A4 y pegá cada etiqueta en su equipo. Al escanearla, se abre la ficha del equipo."
3. Tocá **Imprimir** (al 100 %, sin ajustar a la página) y pegá cada etiqueta en su equipo.
**Resultado:** al escanear la etiqueta, el encargado reporta sobre ese equipo y el técnico abre su ficha.
Desde **Equipos** también está **Imprimir etiquetas**: trae las de toda la empresa, ordenadas por local.
Si no hay equipos activos: "No hay equipos activos para imprimir."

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

### Poner o cambiar el logo de una marca
El logo se carga una vez por marca y se ve en todos sus locales, en la tabla de locales.
1. En **Locales**, tocá **Marcas**.
2. Aparece **Marcas** (ayuda: "El logo de cada marca se ve en la lista de locales. La marca se elige en la ficha de cada local.") con una tarjeta por marca: el logo (o las iniciales), el nombre y cuántos locales tiene ("38 locales", "1 local", y "· Sin logo" si falta).
3. En la tarjeta de la marca, tocá **Imagen nueva** y elegí el logo (PNG, JPG o WEBP, hasta 1 MB).
4. Tocá **Guardar imagen**. Para sacarlo, tildá **Quitar la imagen** y tocá **Guardar imagen**.
**Resultado:** "Se guardó la imagen." y el logo aparece en la tarjeta y en la tabla de locales.
**Reglas:** lo cambia quien tiene `locales.editar`; el resto ve las marcas sin el formulario. Las marcas salen del dato **Marca** de cada local: si ningún local tiene marca, "Ningún local tiene marca. Cargala en la ficha de cada local."
**Captura:** `gestion/locales/marcas`, `gestion/locales/tabla-con-logos`

### Quitar la imagen
1. Tildá **Quitar la imagen**.
2. Tocá **Guardar imagen**.
**Resultado:** "Se guardó la imagen." y aparece "Sin imagen".

### Cargar la razón social y el CUIT de un local
1. En la ficha, escribí la **Marca** (ejemplo: `Kentucky`) y la **Localidad** (ejemplo: `CABA`).
2. En **Razón social** empezá a escribir y elegí una de la lista (ejemplo: `Piandisetta SA`): el **CUIT** se completa solo.
   Si es nueva, escribí el **CUIT** con o sin guiones (ejemplo: `30-71430317-8`).
3. Tocá **Guardar local**.
**Resultado:** "El local se guardó." Debajo del nombre se ve la dirección, la localidad y la razón social.
**Captura:** `gestion/locales/razon-social`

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
| El CUIT no es válido: son 11 números y el último es el verificador. | El CUIT está mal escrito | Revisalo en la constancia de AFIP |
| No tenés permiso para cambiar esta imagen. | No tenés `locales.editar` en ese local | Pedile el permiso a administración |

## Reglas y permisos
- Cambiar la imagen: `locales.editar` en ese local. Verla: quien ve el local.
- La imagen queda en un lugar público (como un logo). No subas fotos con datos privados.

## Datos demo para practicar
- **Palermo Soho** y **Belgrano**: marca Parrilla Sur, razón social Sur Gastronómica SA (CUIT 30-71234567-1). **Caballito**: Café del Barrio, Barrio Norte SRL.
- **Palermo** tiene imagen; **Belgrano**, **Caballito** y **Recoleta** no.
- Marcas: ninguna tiene logo de entrada (se ven las iniciales "PS" y "CD"); se carga en **Locales › Marcas**.
- `admin@demo.gior` cambia imágenes; `encargado@demo.gior` ve Palermo y su imagen, pero no la cambia.

## + Nuevo … en las listas

En "Local" y "Área" de Nuevo equipo y "Local de destino" del traslado, al final de la lista está **+ Nuevo …** para crear lo que falta sin salir: ver [Inicio › Crear lo que falta desde una lista](inicio.md#crear-lo-que-falta-desde-una-lista-nuevo-). Lo nuevo queda elegido.

## Personal del local

Sección de la ficha del local (permiso `usuarios.ver`). Muestra quién tiene el local a cargo y su rol
(ej.: "Elena Encargada · Encargado de local", "Sergio Supervisor · Coordinador regional").
Ayuda: "Encargado de sucursal, coordinador regional y quien más tenga este local a cargo."

| Elemento (texto exacto) | Tipo | Qué hace | Cuándo no aparece |
|---|---|---|---|
| Nombre de la persona | Enlace | Abre su ficha | — |
| Quitar | Botón (en cada persona) | Le saca este local de los que tiene a cargo | Sin permiso `usuarios.editar` |
| Persona | Lista | Personas activas que todavía no tienen el local ("Nombre · Rol") | Sin `usuarios.editar` o si ya lo tienen todos |
| Asignar al local | Botón | Suma el local a la persona elegida: "Listo. Ya tiene este local a cargo." | Sin persona elegida |

Sin nadie: "Todavía nadie tiene este local a cargo."

