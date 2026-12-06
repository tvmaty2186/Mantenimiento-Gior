# Inicio

**Para qué sirve:** es la primera pantalla del panel. Muestra un botón por cada aplicación que podés usar.
**Quién la ve:** todos los usuarios del panel · **Cómo se llega:** al ingresar, o tocando **Inicio** en la barra de arriba (`/admin`)

## Qué hay en la pantalla
| Elemento (texto exacto) | Tipo | Qué hace | Cuándo no aparece |
|---|---|---|---|
| Inicio | Título | — | — |
| "Hola, (tu nombre). Estás trabajando en (empresa)." | Texto | Muestra con qué empresa estás trabajando | — |
| Botones de aplicaciones (ícono de color + nombre) | Botones | Abren cada aplicación | Cada uno aparece solo si tenés el permiso de esa aplicación |

## Orden de los botones
Van **de lo más general a lo más particular**: cada botón se relaciona con el siguiente, en el orden en que se arma
y se usa el sistema (ADR 057). Si no tenés permiso para alguno, se saltea y el resto mantiene el orden.

| # | Botón | Por qué va ahí |
|---|---|---|
| 1 | Empresas | Todas las empresas (solo superadministrador de Gior) |
| 2 | Marca | Cómo se ve el sistema para todas (solo superadministrador) |
| 3 | Mi empresa | La empresa con la que estás trabajando |
| 4 | Sitios | Lugares propios de la empresa (depósito, oficina) |
| 5 | Locales | Los locales que se mantienen |
| 6 | Equipos | Los equipos de cada local |
| 7 | Importar | Carga masiva de locales y equipos |
| 8 | Documentos | Papeles con vencimiento de locales y equipos |
| 9 | Usuarios | Quiénes entran al sistema |
| 10 | Roles y permisos | Qué puede hacer cada usuario |
| 11 | Especialidades | Rubros de trabajo de los técnicos |
| 12 | Técnicos | Los técnicos y sus especialidades |
| 13 | Turnos y guardias | Cuándo trabaja cada técnico |
| 14 | Stock | Repuestos y materiales |
| 15 | Herramientas | Herramientas y préstamos |
| 16 | Auditorías | Control de las herramientas de cada técnico |
| 17 | Entregas | Entregas de materiales y herramientas a técnicos |
| 18 | Solicitudes | Pedidos de materiales y herramientas |
| 19 | Formularios | Las planillas que se completan en los trabajos |
| 20 | Preventivos | Mantenimiento preventivo que se repite |
| 21 | Agenda | Calendario de trabajos |
| 22 | Tickets | Pedidos de los locales |
| 23 | Despacho | Reparto automático de tareas |
| 24 | Órdenes de trabajo | Las órdenes de trabajo (OT) |
| 25 | Seguimiento GPS | Dónde están los técnicos |
| 26 | Tablero | Indicadores del día |
| 27 | Reportes | Resumen por local y por técnico |
| 28 | Historial | Quién cambió qué |

Los menús desplegables de la barra de arriba (Operación, Personal, Activos, Configuración) muestran sus opciones en
este mismo orden.

## Acciones
### Abrir una aplicación
1. Tocá **Inicio** en la barra de arriba.
2. Tocá el botón de la aplicación.
**Resultado:** se abre esa pantalla.
**Captura:** `gestion/inicio/grilla`

## Datos demo
Con `admin@demo.gior` (superadministrador) se ven los 28 botones; con `coordinador@demo.gior` o `encargado@demo.gior`,
solo los que permite su rol, en el mismo orden.
