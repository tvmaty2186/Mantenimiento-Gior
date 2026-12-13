# Seguimiento GPS

**Para qué sirve:** ver dónde está cada técnico ahora y por dónde anduvo hoy.
**Quién la ve:** permiso `tecnicos.consultar_ubicacion` · **Cómo se llega:** Inicio › **Seguimiento GPS**, o
Personal › Seguimiento GPS (`/admin/seguimiento`)

## Qué hay en la pantalla
| Elemento (texto exacto) | Tipo | Qué hace | Cuándo no aparece |
|---|---|---|---|
| Seguimiento GPS | Título | — | — |
| "Dónde está cada técnico y su recorrido de hoy. Solo se sigue en los días y horas de trabajo configurados." | Ayuda | — | — |
| Control de visitas | Botón | Abre "Control de visitas" (ver `control-visitas.md`) | — |
| Configurar | Botón | Abre "Configurar seguimiento" (ver `seguimiento-configuracion.md`) | Sin permiso `configuracion.administrar` |
| Mapa / Recorrido de hoy: (técnico) | Título del mapa | Dice si se ven todos o el recorrido de uno | — |
| Mostrar en el mapa | Leyenda, **arriba del mapa** | Cada tipo con su color y su letra: L Locales, O Oficinas, T Talleres, D Depósitos, P Pañoles, S Otros sitios, y Técnicos (círculo). Cada casilla prende o apaga ese tipo. Un lugar con dos tipos lleva las dos letras (ej.: TP = taller y pañol) | Sin lugares ni técnicos |
| Ver nombres | Casilla | Muestra los nombres de los lugares sobre el mapa | Igual que la leyenda |
| Lugares del mapa | Marcas con letras | Al pasar el mouse dicen el nombre y qué son (ej.: "Taller y pañol Barracas (Taller, Pañol)") | — |
| + / − | Botones | Acercan o alejan el mapa | — |
| Última posición | Lista | Cada técnico con "En línea" o "Sin señal", la hora y el lugar donde está o el más cercano ("Cerca de: … (120 m)") | — |
| Ver recorrido / Ver todos | Enlace | Muestra en el mapa y en la tabla el recorrido de hoy de ese técnico, o vuelve a todos | — |
| Recorrido de hoy: (técnico) | Tabla | Desde, Hasta, Lugar (o "En viaje") y Posiciones | Sin técnico elegido |
| Simular (solo demo) | Formulario | Hace de cuenta que el celular llegó a un lugar | Fuera del modo demo |

## Acciones
### Ver por dónde anduvo un técnico hoy
1. En **Última posición**, tocá **Ver recorrido** al lado del técnico.
**Resultado:** el mapa muestra su recorrido y abajo aparece la tabla "Recorrido de hoy".
2. Tocá **Ver todos** para volver.
**Captura:** `gestion/seguimiento/recorrido`

## Mensajes posibles
| Mensaje (texto exacto) | Cuándo aparece | Qué hacer |
|---|---|---|
| Todavía no hay posiciones de hoy. | Ningún celular mandó su posición hoy | Esperar a que empiece el horario de trabajo |
| El seguimiento está apagado. Prendelo en Configurar. | La empresa no sigue a los técnicos | Tocá **Configurar** |

## Datos demo
Tomás Técnico tiene posiciones de hoy; tocá **Ver recorrido** en Tomás para ver la tabla. Con **Simular llegada** se ve el aviso de llegada.
