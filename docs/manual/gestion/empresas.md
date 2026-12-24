# Empresas

**Para qué sirve:** dar de alta a cada cliente (empresa), invitar a quien la administra, cambiarle el nombre o el
CUIT, desactivarla y pasar a trabajar en ella.
**Quién la ve:** solo el superadministrador de Gior (no depende de roles) · **Cómo se llega:** Configuración › Empresas (`/admin/empresas`)

## Qué hay en la pantalla
| Elemento (texto exacto) | Tipo | Qué hace | Cuándo no aparece / está deshabilitado |
|---|---|---|---|
| Nueva empresa | Botón | Abre el formulario de alta | — |
| Tabla: Nombre, CUIT, Quién la administra, Personas, Estado, Alta | Tabla | Todas las empresas. El nombre abre su ficha | — |
| Estado "Activa" | Insignia verde | Tiene administrador y se puede entrar | — |
| Estado "Sin responsable" | Insignia amarilla | Activa pero sin administrador ni invitado | — |
| Estado "Inactiva" | Insignia gris | Nadie puede entrar a trabajar en ella | — |
| "(todavía no entró)" | Texto junto al email | Administrador invitado que no eligió contraseña | — |

### Ficha de la empresa
| Elemento (texto exacto) | Tipo | Qué hace | Cuándo no aparece |
|---|---|---|---|
| Trabajar en esta | Botón | Cambia la empresa activa y lleva al inicio | Empresa inactiva |
| Nombre de la empresa, CUIT | Campos | Datos de la empresa | — |
| Activa (se puede entrar) | Casilla | Desmarcada: nadie entra. Los datos no se borran | — |
| Guardar | Botón | Guarda los cambios | — |
| Logo de la empresa | Sección | Muestra el logo (o "Sin imagen"). Se ve en la barra de arriba, al lado del nombre de la empresa | Empresa inactiva |
| Imagen nueva, Quitar la imagen, Guardar imagen | Campo, casilla y botón | Sube un logo PNG, JPG o Webp de hasta 1 MB, o lo quita | Empresa inactiva. "Quitar la imagen" solo si hay logo |
| Quién la administra | Sección | Administradores y, entre paréntesis, los que todavía no entraron | — |
| Email del administrador, Nombre del administrador, Invitar administrador | Campos y botón | Invita a otro administrador | Empresa inactiva |

## Acciones
### Crear una empresa
1. Tocá **Nueva empresa**.
2. Completá **Nombre de la empresa** (ejemplo: `Parrilla del Puerto S.A.`) y, si querés, **CUIT** (ejemplo: `30-71111111-2`).
3. En **Primer administrador**, completá **Email del administrador** (ejemplo: `pablo@parrilla.com`) y **Nombre del administrador** (ejemplo: `Pablo Pérez`). Si lo dejás vacío, lo invitás después.
4. Tocá **Crear empresa**.
**Resultado:** se abre la ficha con "Listo. Creamos la empresa y le mandamos el mail al administrador."
(si ya tenía cuenta: "Listo. Creamos la empresa; el administrador ya tenía cuenta."; sin administrador: "Listo. Creamos la empresa.").
**Captura:** `gestion/empresas/nueva`

### Invitar a otro administrador
1. Tocá el **nombre** de la empresa.
2. En **Invitar a otro administrador**, completá el email y el nombre.
3. Tocá **Invitar administrador**.
**Resultado:** "Listo. Invitamos al administrador."
**Captura:** `gestion/empresas/invitar-admin`

### Cambiar datos o desactivar
1. Tocá el **nombre** de la empresa.
2. Cambiá **Nombre de la empresa**, **CUIT** o desmarcá **Activa (se puede entrar)**.
3. Tocá **Guardar**.
**Resultado:** "Guardamos los cambios de la empresa." y vuelve a la lista.
**Captura:** `gestion/empresas/editar`

### Poner o cambiar el logo de la empresa
1. Tocá el **nombre** de la empresa.
2. En **Logo de la empresa**, tocá **Imagen nueva** y elegí la imagen.
3. Tocá **Guardar imagen**.
**Resultado:** "Se guardó la imagen." El logo aparece en la barra de arriba para todas las personas de esa empresa. Para sacarlo: tildá **Quitar la imagen** y tocá **Guardar imagen**.
**Captura:** `gestion/empresas/logo`

### Trabajar en una empresa
1. Tocá el **nombre** de la empresa.
2. Tocá **Trabajar en esta**.
**Resultado:** el inicio dice "Estás trabajando en …" con esa empresa. También se cambia con el selector de empresa de arriba.
**Captura:** `gestion/empresas/trabajar`

## Estados y reglas
- Cada empresa nueva trae los roles de plantilla (Administrador, Coordinador, Técnico, Encargado de local, …).
- El administrador invitado recibe el mismo mail que cualquier persona invitada (ver `usuarios.md` y `bienvenida.md`).
- El nombre no se puede repetir. Desactivar no borra nada; se puede volver a activar.

## Errores y mensajes
| Mensaje (texto exacto) | Por qué aparece | Qué hacer |
|---|---|---|
| Escribí el nombre. | Nombre vacío | Completalo |
| Son 11 números (ej. 30-12345678-9). | CUIT mal escrito | Corregilo o dejalo vacío |
| Ya hay una empresa con ese nombre. | Nombre repetido | Usá otro nombre |
| Escribí un email válido. | Email del administrador mal escrito | Corregilo |
| Elegí una imagen o tildá Quitar la imagen. | Tocaste Guardar imagen sin elegir una | Elegí la imagen |
| La imagen pesa más de 1 MB. Achicala y probá de nuevo. | La imagen es muy grande | Achicala |
| Tiene que ser una imagen PNG, JPG o Webp. | El archivo no es una de esas imágenes | Guardalo como PNG |
| Esta empresa no tiene administrador: invitá a uno. | No hay administrador ni invitado | Invitá a uno abajo |

## Datos demo
- Entrá con `admin@demo.gior` (es superadministrador). Hay tres empresas: dos activas y "Bodegón Cerrado S.R.L." inactiva.
- "Gastronomía Demo S.A." tiene logo (se ve en la barra); la otra empresa activa no tiene.
