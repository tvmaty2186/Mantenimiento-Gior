# Sugerencia de la IA (ficha del ticket)

**Para qué sirve:** pedirle a la IA que proponga cómo clasificar un ticket y qué contestarle al local. No cambia
nada hasta que una persona aplica la sugerencia.
**Quién la ve:** coordinación y administración · permiso `tickets.gestionar` · **Cómo se llega:** Operación › Tickets ›
un ticket abierto o en revisión (`/admin/tickets/<id>`), sección **Sugerencia de la IA**.

## Qué hay en la pantalla
| Elemento (texto exacto) | Tipo | Qué hace | Cuándo no aparece / está deshabilitado |
|---|---|---|---|
| Pedir sugerencia | Botón | Le pide a la IA una propuesta para este ticket | Deshabilitado si la IA no está configurada |
| Especialidad, Prioridad, Mandar a la guardia, Técnico sugerido | Datos | Lo que propone la IA | Solo con una sugerencia pendiente |
| Por qué | Texto | La explicación de la IA | Solo con una sugerencia pendiente |
| Borrador de respuesta | Texto | Una respuesta para el local | Si la IA no escribió borrador |
| Usar como respuesta | Botón | Copia el borrador al cuadro **Mensaje** de la conversación | Si no hay borrador |
| Aplicar sugerencia | Botón | Cambia especialidad, urgencia y atención del ticket | Solo con una sugerencia pendiente |
| Descartar | Botón | Deja la sugerencia sin aplicar | Solo con una sugerencia pendiente |

## Acciones
### Pedir y aplicar una sugerencia
1. Tocá **Pedir sugerencia**.
2. Leé la propuesta y el **Por qué**.
3. Tocá **Aplicar sugerencia**.
**Resultado:** "El ticket se actualizó." La sugerencia desaparece.
**Captura:** `gestion/sugerencia-ia/aplicar`

### Contestarle al local con el borrador
1. Tocá **Usar como respuesta**: el borrador aparece en **Mensaje**.
2. Corregilo si hace falta y tocá **Enviar mensaje**.
**Captura:** `gestion/sugerencia-ia/borrador`

## Estados y reglas
- Pedir una sugerencia nueva descarta la anterior que estaba pendiente.
- El técnico sugerido no se asigna solo: se elige al crear la OT.
- Cada sugerencia queda en **Historial** como hecha por el agente de IA.

## Errores y mensajes
| Mensaje (texto exacto) | Por qué aparece | Qué hacer |
|---|---|---|
| La IA dejó una sugerencia. Revisala antes de aplicarla. | La IA respondió | Revisarla |
| La IA todavía no está configurada. | Falta la clave de la IA en el servidor | Pedirle al administrador del sistema que la cargue |
| La IA está ocupada. Probá en un rato. | Muchos pedidos a la vez | Probar más tarde |
| Esta sugerencia ya se resolvió. | Otra persona la aplicó o la descartó | Recargar la página |

## Datos demo
TK-000003 "Salta la térmica del tablero": la sugerencia propone Electricidad.
