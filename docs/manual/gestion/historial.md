# Historial de cambios

**Para qué sirve:** ver quién creó, cambió o borró cada dato y cuándo, con lo que había antes y lo que quedó después.
Nadie lo puede modificar.
**Quién la ve:** permiso `auditoria.ver` (rol Administrador) y el superadministrador · **Cómo se llega:**
Configuración › Historial (`/admin/historial`)

## Qué hay en la pantalla
| Elemento (texto exacto) | Tipo | Qué hace | Cuándo no aparece |
|---|---|---|---|
| Desde · Hasta | Fechas | Qué días mirar. Viene con los últimos 7 días | — |
| Tipo de registro | Lista | Solo un tipo (Local, Herramienta, Orden de trabajo…) o "Todos" | — |
| Persona | Lista | Solo lo que hizo una persona, o "Todas" | — |
| Filtrar | Botón | Aplica los filtros | — |
| Tabla | Tabla | Fecha (abre el detalle), Quién, Acción ("Creado", "Cambiado", "Borrado"), Qué, Registro, Qué cambió | Sin cambios: "No hay cambios con estos filtros." |

### Detalle del cambio
| Elemento (texto exacto) | Tipo | Qué hace |
|---|---|---|
| Título (tipo · registro) e insignia de la acción | Encabezado | Qué se cambió |
| Fecha, Quién, Qué | Datos | Cuándo y quién. "Sistema" si lo hizo una tarea automática |
| Qué cambió: Dato · Antes · Después | Tabla | Cada dato con su valor. En un alta solo "Después"; en una baja solo "Antes" |

## Acciones
### Ver quién cambió un local
1. Andá a Configuración › **Historial**.
2. En **Tipo de registro** elegí **Local** y tocá **Filtrar**.
3. Tocá la fecha del cambio.
**Resultado:** el detalle con cada dato de antes y de después (ejemplo: Horario).
**Captura:** `gestion/historial/detalle`

## Mensajes posibles
| Mensaje (texto exacto) | Cuándo aparece | Qué hacer |
|---|---|---|
| No hay cambios con estos filtros. | No hubo cambios en esas fechas o con ese filtro | Ampliá las fechas |
| Se ven los 500 cambios más nuevos. Achicá las fechas para ver los demás. | Hay más de 500 | Achicá las fechas o filtrá |
| La fecha Desde tiene que ser antes que Hasta. | Las fechas están al revés | Corregilas |

## Reglas
- Solo se ve lo de la empresa elegida.
- No aparecen las posiciones del GPS ni los avisos (son demasiados).

## Datos demo para practicar
- `admin@demo.gior`: cambio del horario de Palermo (hace 2 horas), soldadora a reparación, OT creada por Carlos
  Coordinador, OT preventiva creada por el Sistema, un sitio borrado y una invitación.
- Si cambiás un local, aparece arriba de todo.
