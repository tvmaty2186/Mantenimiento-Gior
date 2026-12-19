# ADR 121 – Inicio de la app de técnicos con botones y burbujas de pendientes

**Fecha:** 2026-12-19 · **Estado:** aceptada (pedido del dueño: inicio "tipo launcher con botones por las distintas
funciones disponibles para cada usuario y en cada botón una burbujita en rojo con la cantidad si tiene acciones
pendientes"). Auditoría: `docs/revisiones/2026-12-19-auditoria-diseno-app-tecnicos.md`. Reemplaza el menú ☰ del ADR 065.

## Decisión
- **Inicio** (`apps/mobile/src/app/index.tsx`): saludo, fecha y turno de hoy; Llegué a un local / Me fui; **Lo que
  sigue** (la OT en curso o la próxima); grilla de botones con ícono, nombre, detalle y burbuja roja. Los botones salen
  de `botonesInicio` (`src/utils/inicio.ts`, con pruebas) según `public.mis_permisos`. Sin menú ☰: el inicio es el menú.
- **Mis OT** pasa a `/ordenes`, agrupada (En curso, Para hoy, Próximas, Pausadas). Pantallas nuevas `/turnos` y `/locales`.
- **Base** (migración `20261219000700_inicio_app_tecnicos.sql`): tres funciones `security definer` con
  `search_path = ''`, solo lectura y siempre sobre `auth.uid()`:
  - `public.resumen_app(empresa)`: avisos sin leer, auditorías y préstamos por responder, entregas por confirmar,
    herramientas vencidas, EPP a reponer, pedidos para retirar, cantidad de locales y turno de hoy. Las OT se cuentan
    en el celular para incluir lo hecho sin señal (ADR 062).
  - `public.mis_turnos(empresa, desde, hasta)` (hasta 62 días): con la ficha (nombre, sigla, color). Hacía falta porque
    con `turnos.ver` "propio" la RLS de `fichas_turno` no deja leer las fichas.
  - `public.mis_locales(empresa)`: locales de `tecnico_locales` y de `membresia_locales` de la persona, con sus OT abiertas.
  - Prueba pgTAP `070_inicio_app_tecnicos.sql` (solo lo propio, aislamiento entre empresas, sin sesión nada).
- Sin señal: permisos, resumen, turnos y locales quedan guardados en el celular (`conCache`).
- Nombres: "A mi cargo" → **Herramientas y EPP**; "Mi perfil" → **Mi credencial**; "Mis OTs" → **Mis OT**.
- Sin paquetes nativos nuevos (íconos de `@expo/vector-icons`): llega por actualización EAS.

## Consecuencias
- (+) Todo lo pendiente se ve en una pantalla; cada rol ve solo lo suyo; los turnos y los locales llegan a la app.
- (−) Una llamada más al abrir (`resumen_app`); si falla, los botones quedan sin burbuja (no tapa nada).
- Manual: `docs/manual/tecnicos/app.md` (Inicio, Mis OT, Mis turnos, Mis locales). Rehacer los videos de la app.
