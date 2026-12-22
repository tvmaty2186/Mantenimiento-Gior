# Configurar seguimiento

**Para qué sirve:** decidir cuándo y cada cuánto se guarda la posición de los técnicos.
**Quién la ve:** administración · permiso `configuracion.administrar` · **Cómo se llega:** Personal › Seguimiento ›
Configurar seguimiento (`/admin/seguimiento/configuracion`)

## Qué hay en la pantalla
| Elemento (texto exacto) | Tipo | Qué hace |
|---|---|---|
| "Fuera de estos días y horas el celular no manda la posición y la base no la guarda." | Ayuda | Explica la pantalla |
| Seguir a los técnicos | Casilla | Prende o apaga el seguimiento de la empresa. Apagado, no se sigue a nadie (ni a los de 24 horas) |
| "Es para quien no tiene turnos. Con turnos, se sigue en sus turnos; Seguir las 24 horas está en la ficha del técnico." | Aviso azul | El horario de abajo vale solo para los técnicos sin turnos publicados (ADR 152) |
| Días: Lunes … Domingo | Casillas | Días en que se sigue |
| Desde · Hasta | Campos de hora | Horario laboral (hora de Argentina) |
| Enviar posición cada (segundos) | Campo | Entre 30 y 120 (2 minutos como máximo). Las posiciones se guardan 15 días |
| O cada (metros recorridos) | Campo | Si se mueve esa distancia, manda la posición antes de que pase el tiempo (10 a 1000) |
| Mismo lugar: menos de (metros) | Campo | Si el técnico se movió menos que esto desde la última posición guardada, no se guarda otra (sí una cada 30 minutos). Entre 10 y 500; viene en 50 |
| Guardar | Botón | Guarda la configuración |

## Acciones
### Cambiar la distancia de "mismo lugar"
1. Entrá a **Seguimiento** y tocá **Configurar seguimiento**.
2. En **Mismo lugar: menos de (metros)** escribí la distancia (ejemplo: 50).
3. Tocá **Guardar**.
**Resultado:** volvés a Seguimiento con el aviso "Listo. Se guardó la configuración.".
**Captura:** `gestion/seguimiento-configuracion/mismo-lugar`

## Estados y reglas
- **Quién usa este horario (ADR 152):** solo los técnicos sin turnos publicados (de 7 días antes a 7 después).
  Con turnos, se los sigue en sus turnos de trabajo y guardia activa (no en franco, vacaciones, licencia ni guardia
  pasiva). Con **Seguir las 24 horas** (ficha del técnico › Seguimiento GPS), siempre.
- Mientras el técnico está quieto en un local se guarda una posición al llegar y después una cada 30 minutos.
  Cuando se mueve más de la distancia elegida, se vuelve a guardar cada 2 minutos (ADR 056).
- Las posiciones de acciones (empezar una OT, firmas) y las consultas de ubicación se guardan siempre.

## Errores y mensajes
| Mensaje (texto exacto) | Por qué aparece | Qué hacer |
|---|---|---|
| Mínimo 10 m. · Máximo 500 m. | Distancia fuera de rango | Poné un número entre 10 y 500 |
| Revisá los campos marcados. | Hay campos con error | Corregí los marcados en rojo |
