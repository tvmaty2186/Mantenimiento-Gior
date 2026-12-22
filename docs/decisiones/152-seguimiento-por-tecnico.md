# ADR 152 – Horario de seguimiento por técnico: sus turnos, el de la empresa o las 24 horas

**Fecha:** 2026-12-22 · **Estado:** aceptada · **Completa:** ADR 027, 060 y 147.

Pedido del dueño (22/12): "el horario para los que no tengan turnos asignados, desde configuraciones está ok, y
después el otro horario para los técnicos basado en los turnos. Y agregale a cada técnico la opción de seguir las
24 horas. Todavía no agregues el texto, no cambies las condiciones."

## Contexto
Hasta ahora el horario de seguimiento era uno solo para toda la empresa (Configurar seguimiento: días y horas). Los
técnicos con turnos de noche o de fin de semana quedaban sin seguir en su horario real, y se los seguía en un
horario en que no trabajaban.

## Decisión
El horario de seguimiento se decide **por técnico**, en este orden:
1. Si el seguimiento de la empresa (**Seguir a los técnicos**) está apagado, no se sigue a nadie (llave general).
2. Con el tilde **Seguir las 24 horas** de su ficha, se lo sigue siempre.
3. Si tiene **turnos publicados** (de 7 días antes a 7 días después, o uno que esté corriendo), se lo sigue solo
   dentro de un turno de **trabajo** o **guardia activa**. En franco, vacaciones, licencia o guardia pasiva, no.
   Se usan los turnos publicados (ADR 147), no el borrador.
4. Si no tiene turnos, el horario de la empresa (Configurar seguimiento), como antes.

- **Base:** `membresias.seguir_24h`. `privado.en_horario_seguimiento(empresa, usuario, momento)` aplica la regla y la
  usan `registrar_ubicacion` (descarta las posiciones fuera de horario), `pedir_ubicacion` y la revisión de
  presencias (no avisa salidas fuera de horario). `mi_seguimiento(empresa)` le da a la app el tilde y sus turnos
  cercanos; `seguimiento_tecnicos(empresa)` le dice al panel cómo se sigue a cada uno; `guardar_seguimiento_24h()`
  cambia el tilde (permiso `configuracion.administrar`, el mismo de Configurar seguimiento).
- **Compartido:** `enHorarioTecnico()` en `packages/shared/src/ubicacion.ts`, igual que la función de la base.
- **App:** antes de mandar una posición usa `enHorarioTecnico()`; lee el tilde y los turnos con la configuración
  (cada 30 minutos; sin señal, lo último guardado; si nunca pudo leerlos, el horario de la empresa).
- **Panel:** en la ficha del técnico, sección **Seguimiento GPS**: **Cómo se lo sigue** (24 horas, según sus turnos
  o con el horario de la empresa), la casilla **Seguir las 24 horas** y **Guardar seguimiento**. En Configurar
  seguimiento, un aviso: el horario es para quien no tiene turnos.
- **No cambia todavía** (lo pidió el dueño): los términos y condiciones de la app ni el aviso fijo del celular
  ("Compartís tu ubicación en el horario de trabajo."). Se ajustan en la próxima etapa: con el tilde de 24 horas el
  aviso al técnico tiene que decirlo (Ley 25.326, ADR 027).

## Consecuencias
- Publicar turnos cambia también cuándo se sigue a cada técnico.
- Un técnico con turnos y sin turno ese día (ni franco cargado) no se sigue ese día.
- Pendiente para la próxima etapa: actualizar términos, condiciones y aviso del celular para el seguimiento de 24 horas.
