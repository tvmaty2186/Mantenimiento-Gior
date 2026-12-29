# ADR 133 – Nueva OT: técnico y local arriba, formulario obligatorio y fecha sin hora

**Fecha:** 2026-12-19 · **Estado:** aceptada (pedido del dueño por llamada: "arriba, en la primera sección, el campo
de técnico y el de locales; si primero selecciono el técnico, veo los locales de la lista del técnico"; "si primero
selecciono un local, veo como preferidos los técnicos asignados a ese local y después el resto"; "inmediatamente
después me tiene que pedir el formulario"; "el formulario tiene que ser obligatorio"; "la fecha sí tiene que ser
obligatoria, pero el horario no: fecha y horario en dos campos diferentes"; "el horario está incómodo para
seleccionar").

> Desde el ADR 165 el técnico es **opcional** al crear.

## Decisión
- **Primera sección de Nueva OT:** **Técnicos** y **Local**, y enseguida **Formularios a completar** y **Equipos**
  (en celular, uno abajo del otro en ese orden). El resto (título, prioridad, fecha…) va después.
- **El primero que se elige filtra al otro:**
  - Técnico primero → en **Local** solo los locales de los técnicos elegidos (`tecnico_locales`, filtro estricto). Si
    el técnico no tiene locales asignados se ven todos (con la ayuda que lo dice). El local ya elegido nunca se
    pierde de la lista. Si se cambia el técnico y el local elegido no es de ninguno, el local se vacía.
  - Local primero → en **Técnicos**, grupo **Sugeridos** con los asignados a ese local (aunque les falte la
    especialidad o no estén de turno: el motivo se ve en gris) y **Otros** con el resto (filtro sugerido, ADR 058).
  - Si se vacían los dos, vuelve a empezar. Lo elegido primero se guarda con el borrador (ADR 058) al ir a crear un
    local, equipo o formulario.
- **Obligatorios al crear:** local, al menos un formulario, la fecha y —si quien crea puede asignar— al menos un
  técnico. Excepción: con despacho **Automático** (ADR 029) el técnico es opcional porque lo elige el sistema.
  Se valida en el servidor (`crearOrden`); editar una OT no cambia (la fecha sigue opcional ahí).
- **Fecha y hora separadas** (también al editar la OT): **Fecha** con el calendario de siempre y **Hora (opcional)**
  en la lista desplegable del panel, cada 15 minutos (00:15 a 23:45), con Buscar (se escribe "14" y salen 14:00 a
  14:45). Reemplaza al selector de fecha y hora del navegador, que se desplazaba mal.
- **"Sin hora" sin columna nueva:** la OT sin hora se guarda a las **00:00 de Argentina** de ese día. Por eso la
  lista no ofrece 00:00 (una OT de medianoche va a 23:45 o 00:15). Helpers en `@gior/shared` (`esSinHora`,
  `horaProgramada`, `fechaProgramadaLatina`, `unirFechaHora`, `HORAS_PROGRAMADA`):
  - Agenda: queda primera en su día (orden por hora); en el mes no muestra hora y en semana/día dice **Sin hora**.
    Moverla de día la deja sin hora.
  - Lista de OT, plan, portal de los locales y exportación a Excel: solo el día.
  - App de técnicos: "Hoy" / "Mar 22/12" sin hora; en la ficha, "Programada para" muestra fecha y hora (o solo
    fecha). Cambio solo de JavaScript: va por actualización EAS.
  - Sugerencia de técnicos por turno: con OT sin hora se mira el mediodía de ese día.
  - Despacho automático (sin cambios en la base): una OT programada sin hora se evalúa a las 00:00 de ese día
    (solo cuenta si el técnico está de vacaciones, licencia o franco); una inmediata, en el momento.
  - Aviso "Te asignaron la OT-…" (manual o automático): sin hora dice solo el día ("· 21/12"). Migración
    `20261219001500_aviso_ot_sin_hora.sql` (`privado.avisar_tecnico_asignado`; prueba pgTAP 077).

## Alternativas descartadas
- Columna nueva `programada_con_hora`: más correcta en teoría, pero obliga a tocar la base, las funciones que crean
  OT (planes, tickets, despacho), la app y el portal. La convención de las 00:00 da lo mismo sin migración.
- Filtro estricto de técnicos por local: el dueño pidió explícitamente ver "después el resto".
