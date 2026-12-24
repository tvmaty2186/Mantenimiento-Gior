# Control de visitas

**Para qué sirve:** ver si cada técnico estaba en el local cuando inició, pausó o terminó un trabajo en la app, y a
qué hora marcó que llegó y que se fue de cada local.
**Quién la ve:** permiso `tecnicos.consultar_ubicacion` · **Cómo se llega:** Seguimiento › **Control de visitas**
(`/admin/seguimiento/visitas`)

## Qué hay en la pantalla
| Elemento (texto exacto) | Tipo | Qué hace | Cuándo no aparece |
|---|---|---|---|
| Control de visitas | Título | — | — |
| Ayuda: "Dónde estaba cada técnico en cada acción. Lejos: llegó, o usó la app, a más de 200 m del local." | Texto | — | — |
| Desde, Hasta, Ver reporte | Campos y botón | Eligen las fechas | — |
| Este mes, Mes pasado, Últimos 30 días | Botones | Atajos de fechas | — |
| Por técnico | Tabla | Acciones en la app, Lejos del local, Local sin ubicación, Horas en el local | Sin acciones en las fechas |
| Llegadas y salidas | Sección | Las llegadas y salidas a locales: desde el 21/12/2026 las marca el sistema solo con el GPS (ADR 145); antes, el técnico con **Llegué** y **Me fui** (ADR 094) | Sin marcas en las fechas |
| Llegadas y salidas › por técnico | Tabla | Visitas, Lejos del local, Horas marcadas | Sin marcas en las fechas |
| Llegadas y salidas › visitas | Tabla | Técnico, Local (con **Lejos** si **llegó** a más de 200 m; la salida no cuenta, porque el celular la avisa cuando ya se fue), Llegó, Se fue (o **En el local** si todavía no marcó la salida), Horas marcadas, Al llegar y Al irse (metros al local) | Sin marcas en las fechas |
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
| No hay acciones de la app con ubicación en estas fechas. | Nadie usó la app ni marcó llegadas en esas fechas | Elegí otras fechas |

## Reglas
- Solo cuenta lo hecho en la app; lo que se cambia desde el panel no tiene ubicación.
- "Local sin ubicación": el local no tiene el punto en el mapa; cargalo en Locales.
- Horas en el local: de iniciar a pausar o finalizar, con las dos acciones cerca del local.
- Horas marcadas: de **Llegué** a **Me fui** en el mismo local. Una llegada sin salida queda **En el local** y no suma
  horas hasta que el técnico marque que se fue.
