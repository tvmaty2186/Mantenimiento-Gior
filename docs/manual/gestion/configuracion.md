# Configuración

**Para qué sirve:** juntar en un lugar lo que se arma una vez (la empresa, quién entra y con qué permisos, lugares y
reglas del trabajo), para que Inicio quede con lo de todos los días (ADR 059).
**Quién la ve:** quien pueda ver al menos una de sus pantallas (administración) ·
**Cómo se llega:** Inicio › **Configuración**, el último botón (`/admin/configuracion`)

## Qué hay en la pantalla
| Elemento (texto exacto) | Tipo | Qué hace | Cuándo no aparece |
|---|---|---|---|
| Configuración | Título | Con la ayuda "Lo que se arma una vez: la empresa, quién entra y con qué permisos, lugares y reglas del trabajo." | — |
| Empresa: Empresas, Mi empresa, Marca | Grupo de botones | Empresas y Marca: todas las empresas y cómo se ve el sistema. Mi empresa: logo y datos de la tuya | Empresas y Marca: solo superadministrador de Gior |
| Personas: Roles y permisos, Especialidades, Compartir enlaces | Grupo de botones | Quién entra, qué puede hacer cada rol, los rubros de los técnicos y los enlaces para mandar ([Compartir enlaces](enlaces.md)) | Cada uno según su permiso |
| Lugares y datos: Locales, Equipos, Sitios, Importar | Grupo de botones | Locales y equipos (también en Activos), depósitos y oficinas propios; carga masiva desde Excel | Según permiso |
| Trabajo: Tipos de equipo, Formularios, Despacho | Grupo de botones | La lista de tipos de equipo ([Tipos de equipo](tipos-equipo.md)); planillas que se completan en los trabajos; reparto automático de tareas | Según permiso |
| Control: Historial, Errores | Grupo de botones | Quién cambió qué; errores del sistema para arreglar ([Errores](errores.md)) | Historial según permiso; Errores solo el superadministrador |

Un grupo sin ningún botón permitido no se muestra. Sin ninguno, la pantalla no existe y en Inicio no aparece el botón.

## Acciones
### Ir a Especialidades
1. En Inicio, tocá **Configuración**.
2. En **Personas**, tocá **Especialidades**.
**Resultado:** se abre la lista de especialidades. (También se llega desde **Técnicos** › **Especialidades**, y una
especialidad nueva se puede crear desde cualquier lista con **+ Nueva especialidad**.)
**Captura:** `gestion/configuracion/grupos`

## Datos demo
Con `admin@demo.gior` se ven los 5 grupos y los 12 botones.
