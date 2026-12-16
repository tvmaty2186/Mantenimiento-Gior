# Agenda de órdenes

**Para qué sirve:** ver las OT programadas de la semana, por técnico y por día, con el turno de cada uno.
**Quién la ve:** permiso `agenda.ver` (el técnico ve **Mi agenda**, solo lo suyo) · **Cómo se llega:** Operación › **Agenda**
(`/admin/agenda`)

## Qué hay en la pantalla
| Elemento (texto exacto) | Tipo | Qué hace | Cuándo no aparece |
|---|---|---|---|
| Agenda de órdenes / Mi agenda | Título | — | — |
| Semana anterior, Hoy, Semana siguiente | Botones | Cambian de semana | — |
| Ayuda: "Arrastrá una OT a otro día para cambiarla. Mantiene la hora y el técnico." | Texto | — | Sin permiso para crear OT, en el celular o en Mi agenda |
| Grilla por técnico y día | Tabla | Cada OT con hora, número, título y local; el turno del técnico arriba (nombre de la ficha; "Sin turno" si ese día no tiene turno ni OT) | En el celular se ve una lista por día |
| Feriado: (nombre), ej. "Feriado: Navidad" | Texto en el día | El día es feriado nacional (fondo amarillo). También en Turnos › Semanal | Días comunes |
| Sin asignar | Fila | OT de la semana sin técnico | Si no hay |
| Sin fecha | Sección | OT abiertas sin fecha programada | Si no hay |

## Acciones
### Pasar una OT a otro día
1. En la grilla, agarrá la OT con el mouse y soltala en otro día (de cualquier fila).
2. Aparece "Listo, la OT cambió de día.".
**Resultado:** la OT queda ese día a la misma hora; si tenía vencimiento, se corre los mismos días. El técnico no cambia
(para eso, abrí la OT y usá la asignación). Una OT validada o cancelada no se mueve.

## Reglas
- Arrastrar pide el mismo permiso que editar la OT (`ordenes.crear` en ese local). Queda en el historial de cambios de la OT.
