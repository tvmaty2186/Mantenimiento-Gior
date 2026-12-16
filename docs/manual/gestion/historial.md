# Historial de cambios

**Para qué sirve:** ver quién creó, cambió o borró cada dato y cuándo, con lo que había antes y lo que quedó después.
Nadie lo puede modificar.
**Quién la ve:** permiso `auditoria.ver` (rol Administrador) y el superadministrador · **Cómo se llega:**
Configuración › Historial (`/admin/historial`)

## Qué hay en la pantalla
| Elemento (texto exacto) | Tipo | Qué hace | Cuándo no aparece |
|---|---|---|---|
| Desde · Hasta | Fechas | Qué días mirar. Viene con los últimos 7 días | — |
| Tipo de registro | Lista con Buscar | Solo un tipo (Local, Herramienta, Orden de trabajo…) o "Todos". Escribí parte del nombre para encontrarlo | — |
| Persona | Lista con Buscar | Solo lo que hizo una persona, "Sistema (automático)", "Personas que ya no están" o "Todas" | — |
| Filtrar | Botón | Aplica los filtros | — |
| Tabla | Tabla | Fecha (abre el detalle), Quién, Acción ("Creado", "Cambiado", "Borrado"), Qué, Registro, Qué cambió | Sin cambios: "No hay cambios con estos filtros." |
| Registro | Texto | De qué es la fila: "OT-000012 · Título", "SOL-000001", o la persona y la fecha (ej.: "Tomás Técnico · 16/12/2026") | — |
| Qué cambió | Texto | En un cambio, "Dato: antes → después" (hasta 3, y "y N más"); en un alta o una baja, los datos | — |
| Quién | Texto | "Sistema" si lo hizo una tarea automática; "Persona borrada" si quien lo hizo ya no está en la empresa | — |
| Ver los anteriores | Enlace | Muestra los días anteriores al último que se ve | Solo cuando se llegó a 1.000 cambios |

### Detalle del cambio
| Elemento (texto exacto) | Tipo | Qué hace |
|---|---|---|
| Título (tipo · registro) e insignia de la acción | Encabezado | Qué se cambió |
| Fecha, Quién, Qué | Datos | Cuándo y quién. "Sistema" si lo hizo una tarea automática; "Persona borrada" si ya no está |
| Qué cambió: Dato · Antes · Después | Tabla | Cada dato con su valor. En un alta solo "Después"; en una baja solo "Antes" |

## Acciones
### Ver quién cambió un local
1. Andá a Configuración › **Historial**.
2. En **Tipo de registro** escribí "local" en **Buscar**, elegí **Local** y tocá **Filtrar**.
3. Tocá la fecha del cambio.
**Resultado:** el detalle con cada dato de antes y de después (ejemplo: Horario).
**Captura:** `gestion/historial/detalle`

## Mensajes posibles
| Mensaje (texto exacto) | Cuándo aparece | Qué hacer |
|---|---|---|
| No hay cambios con estos filtros. | No hubo cambios en esas fechas o con ese filtro | Ampliá las fechas |
| Se ven los 1.000 cambios más nuevos. Ver los anteriores | Hay más de 1.000 | Tocá **Ver los anteriores** o filtrá |
| Se ven los 1.000 cambios más nuevos. Achicá las fechas para ver los demás. | Hay más de 1.000 en un solo día | Filtrá por tipo o persona |
| La fecha Desde tiene que ser antes que Hasta. | Las fechas están al revés | Corregilas |

## Reglas
- Solo se ve lo de la empresa elegida.
- No aparecen las posiciones del GPS ni los avisos (son demasiados).
- No se muestran datos internos (códigos de control, números de identificación): un dato que apunta a otro registro
  dice "Otro registro (vinculado)".

## Datos demo para practicar
- `admin@demo.gior`: cambio del horario de Palermo (hace 2 horas), soldadora a reparación, OT creada por Carlos
  Coordinador, OT preventiva creada por el Sistema, un sitio borrado, una invitación, un cambio de prioridad hecho
  por una persona que ya no está y una fichada de Tomás Técnico.
- Si cambiás un local, aparece arriba de todo.
