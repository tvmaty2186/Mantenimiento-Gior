# Manual de usuario – Mantenimiento Gior

Manual técnico: qué hace cada pantalla, cada botón y cada acción, por perfil. Es la fuente de los videos
tutoriales y de **Ayuda**, donde lo leen las personas (ADR 173): lo que se escribe acá se ve en el panel. **Reglas y formato: [doc 13](../13-manual-y-material-para-videos.md).** Se actualiza en el mismo
cambio que la pantalla, y cada cambio se anota en [NOVEDADES.md](NOVEDADES.md).

## Índice
- **Gestión** (panel web): `gestion/` – una ficha por pantalla del menú (Inicio, Tablero, Operación, Activos, Personal, Materiales, Configuración).
- **Encargados** (portal de local): `encargados/`.
- **Técnicos** (app): `tecnicos/`.

*(Las fichas se van agregando a medida que se construye o modifica cada pantalla.)*

## Plantilla de ficha (copiar en `<perfil>/<pantalla>.md`)

```markdown
# <Nombre de la pantalla>

**Para qué sirve:** …
**Quién la ve:** <perfiles> · permiso `<permiso>` · **Cómo se llega:** <Menú › Submenú> (`/ruta`)

## Qué hay en la pantalla
| Elemento (texto exacto) | Tipo | Qué hace | Cuándo no aparece / está deshabilitado |
|---|---|---|---|
| Nuevo ticket | Botón | Abre el formulario de alta | Sin permiso `tickets.crear` |

## Acciones
### <Verbo + objeto, p. ej. "Crear un ticket">
1. Tocá **<botón>**.
2. Completá **<campo>** (ejemplo: …).
3. Tocá **<botón>**.
**Resultado:** <mensaje exacto, estado nuevo, notificación>.
**Captura:** `<perfil>/<pantalla>/<accion>`

## Estados y reglas
…

## Errores y mensajes
| Mensaje (texto exacto) | Por qué aparece | Qué hacer |
|---|---|---|
```
