# ADR 029 – Despacho de OTs y tickets (manual o automático, programada o inmediata)

**Fecha:** 2026-12-05 · **Estado:** aceptada

## Contexto
Las OTs y los tickets entran al sistema de gestión. La empresa decide si el sistema elige al técnico solo
(automático) o si lo elige una persona (manual). El técnico recibe el aviso recién cuando tiene la OT asignada.
Hay tareas para programar y otras que necesitan asistencia inmediata: se manejan distinto.

## Decisión
1. **Configuración por empresa** (`config_despacho`, pantalla Configuración → Despacho, permiso
   `configuracion.administrar`): modo `manual` | `automatico`, si los tickets pasan solos a OT en automático
   y los minutos de respuesta para una inmediata (5 a 480, por defecto 30). Sin fila = manual.
2. **Atención** en OTs y tickets: `programada` (por defecto) o `inmediata`. La OT de un ticket hereda su atención.
3. **Automático:** al crear la OT (al confirmar la transacción, con un *constraint trigger* diferido) se elige el
   mejor candidato con `privado.candidatos_despacho`:
   - Tiene que tener la **especialidad** (área), **cubrir el local** (sin locales cargados = cubre todos) y no estar
     de vacaciones, licencia o franco en esa fecha.
   - **Inmediata:** si la empresa carga turnos, solo quien está de turno o de guardia **ahora**.
   - Puntaje: cubre el local +20, guardia activa +30, turno +25, guardia pasiva +10, −5 por cada OT abierta.
     Desempata la **cercanía** (última posición de las 12 h previas) y después la carga.
   - La OT guarda el motivo en `asignacion_automatica` (se ve en el detalle: "La asignó el sistema: …").
   - Sin nadie apto: queda sin técnico y quien gestiona recibe "Sin técnico disponible".
4. **Manual:** la OT queda nueva. Si es inmediata, quien gestiona recibe "Urgente para asignar".
5. **Aviso al técnico** siempre al asignarlo (a mano o solo): `ot.asignada` o `ot.asignada_urgente`.
6. **Control de inmediatas:** `privado.revisar_inmediatas()` corre cada 5 minutos (pg_cron `gior-inmediatas`);
   si una inmediata no empezó en el tiempo configurado, avisa una sola vez a quien gestiona.
7. La demo replica la misma regla (`candidatosDespacho` en `@gior/shared`).

## Consecuencias
- Para que el automático elija bien hay que cargar en cada técnico: especialidades, locales que cubre y turnos.
- Las pruebas pgTAP usan `set constraints all immediate` para ver el despacho en la misma transacción.
- Más adelante: reasignar si el técnico rechaza, y push real cuando exista la app (Expo).
