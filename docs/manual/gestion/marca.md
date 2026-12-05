# Marca del sistema

**Para qué sirve:** cambiar el nombre y el logo del sistema. Se ven en la pantalla de ingreso, en la de bienvenida,
en la barra de arriba y en la pestaña del navegador. El link (dirección web) no se cambia desde acá.
**Quién la ve:** solo el superadministrador · **Cómo se llega:** Configuración › Marca (`/admin/marca`)

## Qué hay en la pantalla
| Elemento (texto exacto) | Tipo | Qué hace | Cuándo no aparece / está deshabilitado |
|---|---|---|---|
| Logo | Sección | Muestra el logo actual con el nombre, sobre el color de la barra | — |
| Sin logo | Texto | Todavía no hay logo | Si hay logo |
| Nombre del sistema | Texto (2 a 40 caracteres) | El nombre que se ve en todos lados | — |
| Logo nuevo | Selector de archivo (opcional) | Imagen PNG, JPG o Webp de hasta 1 MB | — |
| Quitar el logo | Casilla | Al guardar, deja el sistema sin logo (solo el nombre) | Si no hay logo |
| Guardar | Botón | Guarda nombre y logo | — |

## Acciones
### Cambiar el nombre y el logo
1. Abrí **Configuración › Marca**.
2. Escribí el **Nombre del sistema** (ejemplo: `Servicios Norte`).
3. Tocá **Logo nuevo** y elegí la imagen (mejor apaisada y con fondo transparente).
4. Tocá **Guardar**.
**Resultado:** "Se guardó la marca." El nombre y el logo cambian enseguida en la barra, en la pestaña y en la
pantalla de ingreso, para todas las personas.
**Captura:** `gestion/marca/guardar`

### Quitar el logo
1. Tildá **Quitar el logo**.
2. Tocá **Guardar**.
**Resultado:** "Se guardó la marca." Se ve solo el nombre.

## Mensajes posibles
| Mensaje (texto exacto) | Cuándo aparece | Qué hacer |
|---|---|---|
| Escribí el nombre (2 letras o más). | El nombre está vacío o tiene 1 letra | Escribí el nombre |
| El logo pesa más de 1 MB. Achicalo y probá de nuevo. | La imagen es muy grande | Achicala |
| El logo tiene que ser una imagen PNG, JPG o Webp. | El archivo no es una de esas imágenes (por ejemplo un PDF o un SVG) | Guardalo como PNG |
| El registro fue modificado por otra persona. Volvé a cargarlo. | Otra persona la cambió mientras tanto | Recargá la página |

## Reglas y permisos
- Solo el superadministrador. Para el resto, la pantalla no existe.
- El logo queda en un lugar público (se tiene que ver antes de ingresar). No subas nada privado como logo.
- Cada empresa puede tener su logo (ver `empresas.md`) y cada local su imagen (ver `locales.md`).

## Datos demo para practicar
- Ingresá con `admin@demo.gior` (superadministrador). Al empezar: "Mantenimiento Gior", sin logo.
- Con `coordinador@demo.gior` la pantalla no aparece.
