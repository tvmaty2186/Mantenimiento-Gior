# Control de visitas

**Para qué sirve:** ver si cada técnico estaba en el local cuando inició, pausó o terminó un trabajo en la app.
**Quién la ve:** permiso `tecnicos.consultar_ubicacion` · **Cómo se llega:** Seguimiento › **Control de visitas**
(`/admin/seguimiento/visitas`)

## Qué hay en la pantalla
| Elemento (texto exacto) | Tipo | Qué hace | Cuándo no aparece |
|---|---|---|---|
| Control de visitas | Título | — | — |
| Ayuda: "Dónde estaba cada técnico al iniciar, pausar o terminar en la app. Lejos: a más de 200 m del local." | Texto | — | — |
| Desde, Hasta, Ver reporte | Campos y botón | Eligen las fechas | — |
| Este mes, Mes pasado, Últimos 30 días | Botones | Atajos de fechas | — |
| Por técnico | Tabla | Acciones en la app, Lejos del local, Local sin ubicación, Horas en el local | Sin acciones en las fechas |
| Hechas lejos del local | Tabla | Fecha, técnico, OT (abre la OT), local, estado y distancia | Si nada se hizo lejos |

## Acciones
### Revisar el mes pasado
1. Andá a **Seguimiento** y tocá **Control de visitas**.
2. Tocá **Mes pasado**.
3. Mirá la columna **Lejos del local**; en la tabla de abajo tocá la OT para ver el detalle.
**Resultado:** sabés quién trabajó fuera del local y en qué OT.
**Captura:** `gestion/control-visitas/mes`

## Mensajes posibles
| Mensaje (texto exacto) | Cuándo aparece | Qué hacer |
|---|---|---|
| No hay acciones de la app con ubicación en estas fechas. | Nadie usó la app en esas fechas | Elegí otras fechas |

## Reglas
- Solo cuenta lo hecho en la app; lo que se cambia desde el panel no tiene ubicación.
- "Local sin ubicación": el local no tiene el punto en el mapa; cargalo en Locales.
- Horas en el local: de iniciar a pausar o finalizar, con las dos acciones cerca del local.
