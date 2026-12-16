# Nuevo plan preventivo

**Para qué sirve:** que las OT de mantenimiento preventivo salgan solas cada cierto tiempo.
**Quién la ve:** permiso `planes.administrar` · **Cómo se llega:** Operación › Preventivos › **Nuevo plan**
(`/admin/planes/nuevo`); para editar, tocá el plan en la lista.

## Qué hay en la pantalla
| Elemento (texto exacto) | Tipo | Qué hace | Cuándo no aparece |
|---|---|---|---|
| Título · Descripción | Campos | Qué hay que hacer | — |
| Local · Equipo (opcional) | Listas desplegables | Dónde y a qué equipo | — |
| Especialidad (opcional) · Formulario (opcional) | Listas desplegables | Qué tipo de técnico y qué formulario completa | — |
| Técnico (opcional) | Lista desplegable | Las OT del plan salen asignadas a esa persona. Vacío: salen sin asignar | — |
| Prioridad | Lista | Qué tan urgente es cada OT | — |
| Cada · Frecuencia · Primera fecha · Hora | Campos | Cada cuánto sale la OT y desde cuándo. Abajo se ven las primeras 3 fechas | — |
| Anticipación · Margen · Contar desde que se hizo · Plan activo | Campos | Cuántos días antes se crea la OT, cuántos días hay para hacerla, y si se pausa | — |
| Crear plan / Guardar plan | Botón principal | Guarda el plan | — |

## Acciones
### Crear un plan con técnico
1. Completá **Título** y elegí el **Local**.
2. En **Técnico (opcional)**, elegí quién lo hace.
3. Elegí **Cada**, **Frecuencia** y **Primera fecha**, y tocá **Crear plan**.
**Resultado:** "Plan creado." y arriba se ve "Técnico: (nombre)". Cada OT que genera el plan sale "Asignada" a esa persona.
Si esa persona deja de ser técnico, las OT salen sin asignar.
