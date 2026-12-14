# ADR 092 – Planilla mensual de turnos con fichas de color

**Fecha:** 2026-12-14 · **Estado:** aceptada (pedido del dueño: "la idea es poder crear turnos, por ejemplo de 08 a 17
o de 17 a 01 o el que se me ocurra; eso genera una ficha de color para cada turno; después, en una tabla donde cada
fila es un técnico y cada columna es un día del mes, voy cargando una ficha en cada día… También hay fichas de franco,
cumpleaños, enfermedad, falta sin aviso, falta con aviso y vacaciones" y "la vista por defecto es la mensual, la
semanal es elegible"). Completa el ADR 058 (turnos).

## Decisión
- **Fichas de turno** (`public.fichas_turno`): nombre (único por empresa), sigla de 1 a 5 letras (lo que se ve en
  la celda), color `#rrggbb`, tipo (`tipo_turno`: trabajo, guardias, vacaciones, licencia, franco) y horario
  `hora_desde`/`hora_hasta` (las dos vacías = todo el día; si "hasta" ≤ "desde" termina al día siguiente, ej. 17 a 01).
  No se borran: se marcan "en uso" o no (`activo`), así los turnos viejos siguen mostrando su ficha.
  Cada empresa arranca con 8: Mañana (08 a 17), Noche (17 a 01), Franco, Cumpleaños, Enfermedad, Falta con aviso,
  Falta sin aviso y Vacaciones (cumpleaños, enfermedad y faltas son `licencia`).
- **Una celda = un turno**: `turnos.ficha_id` y `turnos.fecha` (día de la planilla), con índice único
  (empresa, persona, fecha). `public.asignar_ficha_turno(empresa, persona, fecha, ficha)` reemplaza lo que había en
  ese día y crea el turno con el horario de la ficha (null = deja el día vacío). Como el turno sigue siendo un turno
  común, la asignación de técnicos de la OT, "De guardia ahora" y la vista semanal no cambian.
  `privado.validar_turno` deja que la Noche de un día (17 a 01) toque la Mañana del siguiente, porque son celdas
  distintas; contra los turnos cargados a mano sigue controlando que no se pisen.
- **Panel**: `/admin/turnos` es la **planilla del mes** (vista por defecto): paleta de fichas arriba, una fila por
  técnico (y por quien tenga turnos), una columna por día con el fin de semana sombreado. Se elige una ficha y se toca
  cada día; la misma ficha otra vez (o **Borrar**) deja el día vacío. Se guarda al instante (sin botón Guardar) y si
  falla vuelve atrás con el aviso. Botones **Mensual / Semanal** para cambiar de vista (`/admin/turnos/semana`, la
  grilla de antes), **Fichas** (`/admin/turnos/fichas`: crear y cambiar fichas) y **Cargar turno** (un turno suelto,
  como antes). Quien solo ve sus turnos (técnico) ve su fila, sin paleta.
- Los turnos cargados a mano aparecen en la planilla como un punto gris (con su detalle al pasar el mouse y para
  lectores de pantalla).

## Consecuencias
- Seguridad: la tabla nueva tiene `empresa_id`, RLS (`turnos.ver` para ver, `turnos.editar` para crear y cambiar),
  auditoría y prueba pgTAP `049_fichas_turno.sql` (aislamiento entre empresas, permisos, reemplazo de la celda,
  turno que cruza la medianoche).
- Las celdas con muchos técnicos y 31 días se recorren con desplazamiento horizontal dentro de la tabla, con la
  columna del nombre fija (doc 11: la página no se desplaza a lo ancho).
