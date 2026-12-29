# Plan en varios locales

**Para qué sirve:** crear el mismo plan preventivo en muchos locales de una vez. Por ejemplo, "aire acondicionado
cada 3 meses en todos los locales" o "limpieza de freidoras cada mes" para todas las freidoras.
**Quién la ve:** permiso `planes.administrar` · **Cómo se llega:** Planes › **Plan en varios locales**
(`/admin/planes/varios`)

## Qué hay en la pantalla
| Elemento (texto exacto) | Tipo | Qué hace | Cuándo no aparece |
|---|---|---|---|
| Plan en varios locales | Título | — | — |
| Ayuda: "Crea el mismo plan en muchos locales de una vez. Después cada plan se edita por separado." | Texto | — | — |
| Título, Descripción, Especialidad, Formulario, Técnico, Prioridad | Campos | Igual que en [Nuevo plan](planes.md) | — |
| Buscar local | Buscador | Muestra solo los que coinciden; lo ya tildado sigue tildado. Abajo dice "Elegiste 3 de 67 locales." | — |
| Locales | Casillas | Elegís en qué locales va el plan | — |
| Todos los locales | Casilla | Tilda o destilda todos | — |
| Tipo de equipo | Lista | "Sin equipo (uno por local)" o un tipo (Freidora, Termotanque...) | — |
| Ayuda: "Con un tipo, se crea un plan por cada equipo de ese tipo. Sin tipo, uno por local." | Texto | — | — |
| Cada, Frecuencia, Primera fecha, Hora, Anticipación, Margen, Contar desde que se hizo, Plan activo | Campos | Igual que en Nuevo plan | — |
| "Planes que se van a crear: N" / "Se va a crear 1 plan." | Texto | Cuenta cuántos planes salen con lo elegido | — |
| Crear planes | Botón | Crea todos los planes juntos | — |

## Acciones
### Un plan para todos los locales
1. Andá a **Planes** › **Plan en varios locales**.
2. Escribí el **Título** (por ejemplo "Limpieza de filtros").
3. Tildá **Todos los locales** (o los que quieras).
4. Dejá **Tipo de equipo** en "Sin equipo (uno por local)".
5. Elegí **Cada** y **Frecuencia** (por ejemplo 3 Meses) y la **Primera fecha**.
6. Mirá cuántos planes se van a crear y tocá **Crear planes**.
**Resultado:** volvés a Planes y aparece "Planes creados: N".
**Captura:** `gestion/planes-varios/locales`

### Un plan para cada equipo de un tipo
1. Igual que arriba, pero en **Tipo de equipo** elegí, por ejemplo, **Freidora**.
2. En **Formulario**, arriba (Sugeridos) aparece el de freidoras.
3. Tocá **Crear planes**.
**Resultado:** un plan por cada freidora de los locales elegidos.
**Captura:** `gestion/planes-varios/tipo`

## Mensajes posibles
| Mensaje (texto exacto) | Cuándo aparece | Qué hacer |
|---|---|---|
| Elegí al menos un local. | No tildaste ningún local | Tildá uno o más |
| No hay equipos de ese tipo en los locales elegidos. | El tipo no está en esos locales | Elegí otro tipo u otros locales |
| Son N planes: hacelo en partes de hasta 500. | Elegiste demasiados | Dividilo en partes |
| Planes creados: N | Se crearon bien | — |

## Reglas
- Se crean todos o ninguno.
- Cada plan queda suelto: se edita, pausa o borra desde la lista de Planes.
- Solo cuentan los locales y equipos activos.
- **Contar desde que se hizo:** el plan tiene una sola OT a la vez. Cuando el técnico la finaliza, la próxima
  se cuenta desde ese día (si se hizo tarde, la siguiente se corre). Si se cancela, se cuenta desde el día
  programado. Sin tildar, las fechas siguen el calendario fijo desde la primera fecha.

## + Nuevo formulario

En la lista **Formulario** de un plan nuevo (y en **Formularios** de una OT nueva) está **+ Nuevo formulario**:
1. Abre **Nuevo formulario** con lo que escribiste como nombre. Tocá **Crear formulario**.
2. Arriba aparece "Armá las preguntas y publicalo. Después volvé a la planilla: queda elegido."
3. En la pestaña **Preguntas**, agregá las preguntas (se guardan solas) y tocá **Publicar**.
4. Tocá **Volver a la planilla**: vuelve al plan (o la OT) con lo que habías cargado y el formulario elegido
   ("Publicaste el formulario y ya quedó elegido.").

