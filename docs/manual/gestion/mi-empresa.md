# Mi empresa

**Para qué sirve:** que el administrador de la empresa cambie o quite el logo que se ve en la barra de arriba y elija si lleva el control de stock.
**Quién la ve:** permiso `configuracion.administrar` (rol Administrador) y el superadministrador · **Cómo se llega:**
Configuración › Mi empresa (`/admin/mi-empresa`)

## Qué hay en la pantalla
| Elemento (texto exacto) | Tipo | Qué hace | Cuándo no aparece |
|---|---|---|---|
| Mi empresa · (nombre) | Título | Muestra la empresa elegida | — |
| Ayuda: "El logo se ve en la barra de arriba. Para cambiar el nombre u otros datos, pedíselo a Gior." | Texto | — | — |
| Logo de la empresa | Sección | Muestra el logo actual o "Sin imagen" | — |
| Imagen nueva | Campo para elegir archivo | PNG, JPG o WEBP de hasta 1 MB | — |
| Quitar la imagen | Casilla | Saca el logo al guardar | Sin logo |
| Guardar imagen | Botón | Guarda el cambio | — |
| Control de stock | Sección | Ayuda: "Sin control, se entrega igual y queda el registro firmado. Al activarlo, cargá el inventario con Importar." | — |
| Llevo el control de stock | Casilla | Tildada: menú **Stock** con cantidades, alertas, movimientos y depósitos, y cada entrega en mano descuenta. Sin tildar: menú **Artículos**, solo la lista | — |
| Guardar | Botón | Guarda la opción | — |

## Acciones
### Cambiar el logo
1. Andá a Configuración › **Mi empresa**.
2. En **Imagen nueva** elegí el logo.
3. Tocá **Guardar imagen**.
**Resultado:** aparece "Se guardó la imagen." y el logo nuevo se ve en la barra de arriba.
**Captura:** `gestion/mi-empresa/logo`

### Quitar el logo
1. Tildá **Quitar la imagen**.
2. Tocá **Guardar imagen**.
**Resultado:** la barra muestra solo el nombre.

### Activar o desactivar el control de stock
1. En **Control de stock**, tildá o destildá **Llevo el control de stock**.
2. Tocá **Guardar**.
**Resultado:** aparece "Listo. Guardamos el control de stock." y el menú dice **Stock** o **Artículos**.
**Captura:** `gestion/mi-empresa/control-stock`

## Mensajes posibles
| Mensaje (texto exacto) | Cuándo aparece | Qué hacer |
|---|---|---|
| Se guardó la imagen. | Se guardó bien | — |
| Listo. Guardamos el control de stock. | Se guardó la opción de stock | — |
| Elegí una imagen o tildá Quitar la imagen. | Tocaste Guardar sin elegir nada | Elegí el logo |
| La imagen pesa más de 1 MB. Achicala y probá de nuevo. | Es muy pesada | Achicala |
| Tiene que ser una imagen PNG, JPG o Webp. | Es de otro tipo | Guardala como PNG o JPG |

## Reglas
- Cambia el logo de la empresa elegida arriba (si trabajás en varias).
- El nombre y el CUIT los cambia Gior.
- Una empresa nueva arranca sin control de stock. Las que ya tenían movimientos quedan con el control activado.

## Datos demo para practicar
- `admin@demo.gior`: Gastronomía Demo S.A. ya tiene logo; probá cambiarlo.
