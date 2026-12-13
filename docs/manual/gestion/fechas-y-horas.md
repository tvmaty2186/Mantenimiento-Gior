# Fechas y horas (en todas las pantallas)

**Para qué sirve:** cargar y leer fechas y horas siempre igual: **dd/mm/aaaa** y hora de **24 h** (hh:mm), en hora
de Argentina, aunque la computadora o el navegador estén en otro idioma (ADR 082).
**Quién la ve:** todos los perfiles · **Cómo se llega:** cualquier campo de fecha u hora (por ejemplo **Programada
para** en Nueva OT, **Desde** y **Hasta** en Reportes, **Vence** en Documentos).

## Qué hay en la pantalla
| Elemento (texto exacto) | Tipo | Qué hace | Cuándo no aparece / está deshabilitado |
|---|---|---|---|
| dd/mm/aaaa | Campo (texto gris de ejemplo) | Fecha. Se escriben solo los números: las barras se ponen solas (`07122026` → `07/12/2026`) | — |
| hh:mm | Campo (texto gris de ejemplo) | Hora de 24 h (`2030` → `20:30`). No hay AM/PM | — |
| dd/mm/aaaa hh:mm | Campo (texto gris de ejemplo) | Fecha y hora juntas (`071220262030` → `07/12/2026 20:30`) | — |
| Elegir fecha | Botón (ícono de calendario, dentro del cuadro) | Abre el calendario para elegir el día con el mouse; la fecha elegida aparece escrita en dd/mm/aaaa | En los campos de hora sola |

## Acciones
### Escribir una fecha
1. Tocá el campo.
2. Escribí el día, el mes y el año con 4 cifras (ejemplo: `7/1/2027` o `07012027`).
3. Salí del campo.
**Resultado:** queda `07/01/2027` (se completan los ceros).
**Captura:** `gestion/fechas-y-horas/escribir-fecha`

### Elegir una fecha en el calendario
1. Tocá **Elegir fecha** (ícono de calendario a la derecha del campo).
2. Elegí el día.
**Resultado:** el campo muestra la fecha en dd/mm/aaaa.
**Captura:** `gestion/fechas-y-horas/calendario`

## Estados y reglas
- Todas las fechas que se muestran (tablas, fichas, avisos, PDF y Excel) están en dd/mm/aaaa y las horas en 24 h.
- El año va con 4 cifras. Se aceptan `/`, `-` o `.` entre números.

## Errores y mensajes
| Mensaje (texto exacto) | Por qué aparece | Qué hacer |
|---|---|---|
| (el cuadro se pone rojo al salir) | La fecha no existe (`31/02/2026`), le falta el año completo o la hora pasa de 23:59 | Corregí la fecha; al guardar, la pantalla dice qué campo revisar |

## Datos demo
Cualquier pantalla con fechas del panel demo (`admin@demo.gior`): Nueva OT, Reportes, Documentos, Turnos.
