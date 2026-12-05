# ADR 016 – Técnicos: especialidades, locales y turnos con guardias

**Estado:** Aceptada · **Fecha:** 2026-12-05

## Contexto
Hace falta saber qué sabe hacer cada técnico (plomería, refrigeración, electricidad…), en qué locales trabaja,
y manejar sus horarios: turnos de trabajo, guardias activas y pasivas, francos, vacaciones y licencias.
Los encargados de local, al hacer un ticket, eligen la especialidad que necesitan.

## Decisión
- **Una sola lista editable**: las especialidades son las **áreas de gestión** que ya clasifican equipos,
  formularios y órdenes. La pantalla se llama "Áreas y especialidades" y permite crear, renombrar, cambiar
  color y desactivar. Así un ticket de "Gas" llega al área Gas y se sugieren los técnicos de Gas.
- `tecnico_especialidades` y `tecnico_locales`: vínculos técnico ↔ área y técnico ↔ local. **No dan permisos**:
  los permisos por local siguen en `membresia_locales`. Sirven para sugerir técnicos y para armar guardias.
  Solo se cambian con `public.guardar_perfil_tecnico()` (reemplaza las dos listas; exige `tecnicos.administrar`).
- `turnos`: persona, tipo (`trabajo`, `guardia_activa`, `guardia_pasiva`, `vacaciones`, `licencia`, `franco`),
  inicio y fin (con hora), especialidad opcional y nota. Reglas en la base:
  - la persona tiene que ser de la empresa; el fin, después del inicio; como máximo 366 días;
  - **dos turnos de la misma persona no se pisan**, salvo una guardia pasiva sobre un franco
    (es el caso normal: de franco, pero atendiendo llamados). Se bloquea por persona para que dos cargas
    simultáneas no dejen turnos superpuestos.
- Permisos nuevos: `tecnicos.administrar` [empresa], `turnos.ver` [empresa, propio], `turnos.editar` [empresa].
  Las plantillas Administrador y Coordinador los reciben; Técnico recibe `turnos.ver` propio
  (ve solo sus horarios, guardias y vacaciones); Solo lectura, `turnos.ver`.
- Panel:
  - `/admin/tecnicos`: tabla con especialidades, locales y turno de hoy; ficha con casillas y próximos turnos.
  - `/admin/turnos`: cuadro **"De guardia ahora"**, grilla semanal personas × días (lista por día en el celular),
    cargar turno con opción **"repetir todos los días hasta"**, editar y borrar. Con alcance propio: "Mis turnos".
  - Al asignar una OT, los técnicos se ordenan y se marcan como **sugeridos** si tienen la especialidad de la OT
    o trabajan en su local. Nadie se quita de la lista: la sugerencia no reemplaza al coordinador.

## Consecuencias
- Los turnos se pueden borrar (no son evidencias); la auditoría guarda el antes y el después.
- Un técnico ve solo lo propio. Si más adelante los encargados necesitan ver "quién está de guardia" para
  su local, se agrega una función que devuelva solo nombre y teléfono del de guardia (sin la agenda completa).
- "Repetir" crea un turno por día; si un día choca, se avisa cuántos se cargaron y cuál falló.
