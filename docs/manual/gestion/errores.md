# Errores del sistema

**Para qué sirve:** ver los errores que tuvieron el panel, la app de técnicos y el servidor, juntos cuando se repiten,
para arreglarlos. Se suben solos a GitHub (repositorio del sistema) como issues (ADR 064).
**Quién la ve:** solo el superadministrador · **Cómo se llega:** Configuración › Errores (`/admin/errores`)

## Qué hay en la pantalla
| Elemento (texto exacto) | Tipo | Qué hace | Cuándo no aparece |
|---|---|---|---|
| Errores del sistema | Título | Con la ayuda "Errores de todos los sistemas (panel, app y servidor), juntos cuando se repiten. Se suben a GitHub para arreglarlos." | — |
| Tabla | Tabla | Descripción (abre el detalle), Estado, Origen ("Panel", "App", "Servidor"), Veces, Última vez, Versión del sistema, Issue | Sin errores: "No hay errores reportados." |

### Detalle del error
| Elemento (texto exacto) | Tipo | Qué hace |
|---|---|---|
| Volver | Botón | Vuelve a la pantalla anterior (la tabla) |
| Título (el mensaje del error) e insignia del estado | Encabezado | "Nuevo", "Revisando", "Resuelto" o "Ignorado" |
| Ver en GitHub | Botón | Abre el issue en otra pestaña. Solo si ya tiene issue |
| Origen, Veces, Primera vez, Última vez, Versión del sistema | Datos | Dónde pasó, cuántas veces y desde cuándo |
| Estado | Lista | Nuevo, Revisando, Resuelto, Ignorado |
| Issue (opcional) | Campo | Número del issue de GitHub (con o sin #) |
| Nota (opcional) | Campo | Para anotar qué se hizo |
| Guardar estado | Botón | Guarda estado, issue y nota |
| Últimos casos | Lista | Fecha, Pantalla, Versión del sistema, Dispositivo de cada vez; **Detalle técnico** despliega la pila del error |

## Acciones
### Marcar un error como resuelto
1. Andá a Configuración › **Errores** y tocá la descripción del error.
2. En **Estado** elegí **Resuelto**; si hace falta, escribí el número del **Issue** y una **Nota**.
3. Tocá **Guardar estado**.
**Resultado:** "Guardamos el estado del error." Si el error vuelve a pasar, vuelve solo a **Nuevo**.
**Captura:** `gestion/errores/lista`, `gestion/errores/detalle`

## Mensajes posibles
| Mensaje (texto exacto) | Cuándo aparece | Qué hacer |
|---|---|---|
| No hay errores reportados. | No hubo errores | Nada |
| Guardamos el estado del error. | Se guardó | Nada |
| Escribí solo el número del issue. | Escribiste letras en Issue | Dejá solo el número |
| Otra persona modificó este registro. Recargá la página y volvé a intentar. | Lo cambiaron mientras lo tenías abierto | Recargá |
| Algo salió mal. Ya avisamos para que lo arreglen. + **Probar de nuevo** | Cualquier pantalla, del panel o de la app, cuando algo falla | Tocá **Probar de nuevo**; el error ya quedó reportado. La barra de arriba y **Volver** siguen a la vista |

## Reglas
- Los errores iguales se juntan (mismo origen, mismo mensaje sin números ni códigos, mismo lugar del código).
- Se guardan los casos de los últimos 90 días; el grupo queda siempre. Nadie puede cambiar ni borrar un caso.
- Para no llenar la base: como mucho 30 por minuto por usuario, 50 por hora por error y 300 por minuto en total
  (las veces se siguen contando igual).
- Sin datos personales: mensaje, pila, pantalla (sin parámetros), versión y tipo de dispositivo.
- Un script (`scripts/produccion/errores_a_github.py`) crea un issue por cada error **Nuevo** con la etiqueta
  `error-automatico` y lo pasa a **Revisando**; si un error resuelto vuelve, comenta en su issue y lo reabre.

## Datos demo
Con `admin@demo.gior`: un error **Nuevo** del panel (3 veces) y uno **Revisando** de la app con issue #12.
