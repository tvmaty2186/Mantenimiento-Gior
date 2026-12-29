# Documentos

**Para qué sirve:** guardar habilitaciones, seguros, certificados, contratos y manuales de la empresa, de un local, de
un equipo o de un vehículo (cédula, seguro, VTV), con su archivo (PDF, foto, Word o Excel) y su fecha de vencimiento. El sistema avisa antes de que venzan.
**Quién la ve:** permiso `documentos.ver` o `documentos.administrar` (el encargado ve los de sus locales) ·
**Cómo se llega:** Activos › Documentos (`/admin/documentos`)

## Qué hay en la pantalla
| Elemento (texto exacto) | Tipo | Qué hace | Cuándo no aparece / está deshabilitado |
|---|---|---|---|
| Nuevo documento | Botón | Abre la carga de un documento | Sin permiso `documentos.subir` ni `documentos.administrar` |
| Tabla: Nombre, Estado, Vence, Categoría, Local o vehículo, Equipo, Número o referencia, Documento en uso | Tabla | Documentos. El nombre abre la ficha | — |
| Estado "Vigente" | Insignia verde | Falta para que venza | — |
| Estado "Por vencer" | Insignia amarilla | Está dentro de los días de aviso | — |
| Estado "Vencido" | Insignia roja | Ya venció | — |
| Estado "No vence" | Insignia gris | No tiene fecha de vencimiento | — |

### Nuevo documento / Datos del documento
| Elemento (texto exacto) | Tipo | Qué hace | Cuándo no aparece |
|---|---|---|---|
| Nombre | Texto | Nombre del documento | — |
| Categoría | Lista | Habilitación, Certificado, Seguro, Contrato, Manual, Garantía, Plano u Otro. Con un vehículo elegido: Cédula verde, Cédula azul, Seguro, VTV, Patente, Título del vehículo, Certificado, Garantía, Manual u Otro | — |
| Vehículo | Lista desplegable con Buscar (opcional) | De qué vehículo es. Con un vehículo elegido, Nombre pasa a ser opcional: vacío, se llama como la categoría | Con un local elegido, o sin permiso `vehiculos.administrar` |
| Local | Lista desplegable con Buscar (opcional) | De qué local es. Vacía muestra "Toda la empresa"; la ✕ al lado del campo (o tocarlo otra vez) lo quita | Con un vehículo elegido |
| Equipo | Lista desplegable con Buscar (opcional) | **Solo los equipos del local elegido** (sin local, todos). Al final, **+ Nuevo equipo** abre la planilla del equipo; con **Guardar y volver** vuelve acá con lo cargado y el equipo nuevo elegido | "+ Nuevo equipo" sin permiso `equipos.crear` |
| Número o referencia | Texto (opcional) | Número de habilitación, póliza, etc. | — |
| Fecha de emisión / Vence | Fechas (opcionales) | Vence tiene que ser después de la emisión | — |
| Avisar con (días antes) | Número (0 a 365) | Desde cuándo se marca "Por vencer" | — |
| Enlace al archivo | Texto (opcional) | Un enlace https a otro lugar. El archivo conviene subirlo en la ficha, en Archivos | — |
| Notas | Texto (opcional) | Datos extra | — |
| Documento en uso | Casilla | Sin tildar, el documento queda guardado pero no se usa | Al cargar uno nuevo |
| Cargar documento / Guardar documento | Botón | Guarda | — |

### Ficha del documento
| Elemento (texto exacto) | Tipo | Qué hace | Cuándo aparece |
|---|---|---|---|
| Abrir archivo | Botón | Abre el archivo actual en otra pestaña (o el enlace, si no hay archivo) | Si tiene archivo o enlace |
| Archivos | Sección | Lista de archivos, el más nuevo arriba con "Actual". Cada uno con fecha y hora, tamaño y "Subido por" | Siempre |
| Todavía no hay archivos subidos. | Texto | Aviso de que no hay archivos | Si no tiene archivos |
| Ver | Botón | Abre ese archivo en otra pestaña | Uno por archivo |
| Archivo nuevo | Selector de archivo | Elegí el PDF, la foto, el Word o el Excel (hasta 4 MB). En el celular ofrece sacar una foto | Con permiso para cargar |
| Subir archivo | Botón | Sube el archivo. El anterior queda en la lista como historial | Con permiso para cargar |

## Acciones
### Cargar un documento
1. Tocá **Nuevo documento**.
2. Completá **Nombre** (ejemplo: `Habilitación municipal`) y elegí **Categoría** (ejemplo: `Habilitación`).
3. Si es de un local o de un equipo, tocá **Local**, escribí parte del nombre en **Buscar** y elegilo; después hacé lo mismo con **Equipo** (solo muestra los de ese local). Si el equipo no existe, tocá **+ Nuevo equipo**, cargalo y tocá **Guardar y volver**.
4. Si vence, completá **Vence** y **Avisar con (días antes)**.
5. Tocá **Cargar documento**.
**Resultado:** "Se cargó el documento." Se abre su ficha, donde podés subir el archivo.
**Captura:** `gestion/documentos/nuevo`

### Cargar los papeles de un vehículo
1. En **Personal › Vehículos**, abrí el vehículo, tocá **Documentación** y **Nuevo documento** (el vehículo ya viene elegido).
2. Elegí la **Categoría** (ejemplo: `Cédula verde` o `Seguro`) y, si vence, **Vence**.
3. Tocá **Cargar documento** y subí el archivo en **Archivos**. De la cédula, subí el frente y el dorso, uno por vez.
**Resultado:** queda en Documentos y en la ficha del vehículo, y lo ve en la app el técnico que tiene el vehículo.
**Captura:** `gestion/documentos/vehiculo`

### Subir el archivo (o una versión nueva)
1. Abrí la ficha del documento (tocá su nombre en la tabla).
2. En **Archivos**, tocá **Archivo nuevo** y elegí el archivo (en el celular podés sacar una foto).
3. Tocá **Subir archivo**.
**Resultado:** "Archivo subido." Queda arriba con "Actual". Si había otro, sigue en la lista como historial.
**Captura:** `gestion/documentos/subir-archivo`

### Abrir el archivo
1. En la ficha, tocá **Abrir archivo** (el actual) o **Ver** al lado de cualquier archivo de la lista.
**Resultado:** se abre en otra pestaña. El link dura un minuto: si lo copiás, después no sirve. Volvé a tocar el botón.

### Renovar un documento vencido
1. Abrí la ficha, subí el archivo nuevo y cambiá la fecha **Vence**.
2. Tocá **Guardar documento**.
**Resultado:** "Se guardaron los cambios del documento." El estado pasa a "Vigente".

## Mensajes posibles
| Mensaje (texto exacto) | Cuándo aparece | Qué hacer |
|---|---|---|
| Elegí un archivo. | Tocaste Subir archivo sin elegir uno | Elegí el archivo |
| El archivo pesa más de 4 MB. Achicalo o sacá una foto más liviana. | El archivo es muy grande | Achicalo, o dividilo |
| Ese tipo no se puede subir. Usá PDF, foto, Word o Excel. | El contenido no es PDF, JPG, PNG, WEBP, Word (.docx) o Excel (.xlsx), aunque el nombre diga otra cosa | Guardalo como PDF o sacale una foto |
| No se pudo subir el archivo. Revisá tu permiso y volvé a intentar. | No tenés permiso de carga en ese local, o se cortó la conexión | Pedile el permiso a administración o probá de nuevo |
| Revisá los campos marcados. | Falta un dato o uno está mal | Corregí lo marcado en rojo |

## Reglas y permisos
- El encargado (`documentos.ver` en sus locales) ve los documentos de sus locales y sus archivos, pero no los de la empresa.
- Los del vehículo los ve en la app el técnico que lo tiene, solo mientras lo tiene y si están **en uso**. Ve el archivo actual; de una cédula, los dos últimos (frente y dorso).
- El aviso de vencimiento dice de qué vehículo es.
- Conviene subir fotos: el técnico las ve aunque no tenga señal. Los PDF necesitan señal.
- Subir archivos: `documentos.subir` en ese local o `documentos.administrar`.
- Los archivos no se borran ni se cambian: uno nuevo es una versión nueva. Cada uno guarda su huella SHA-256.
- Una empresa nunca ve los archivos de otra.

## Datos demo para practicar
- **Habilitación municipal** (Palermo, por vencer): dos archivos, `habilitacion-2025.pdf` y `habilitacion-2026.pdf` (actual).
- **Seguro de responsabilidad civil** (empresa, vigente): un archivo, `poliza-rc.pdf`.
- **Certificado de fumigación** (Belgrano, vencido), **Carga de matafuegos** (Recoleta, vigente): sin archivos.
- **Manual del termotanque** (equipo, no vence): sin archivo, con enlace.
- Usuarios: `admin@demo.gior` (carga y sube), `encargado@demo.gior` (ve solo Palermo), `tecnico@demo.gior` (no ve documentos).

## + Nuevo … en las listas

En "Local", al final de la lista está **+ Nuevo …** para crear lo que falta sin salir: ver [Inicio › Crear lo que falta desde una lista](inicio.md#crear-lo-que-falta-desde-una-lista-nuevo-). Lo nuevo queda elegido.
