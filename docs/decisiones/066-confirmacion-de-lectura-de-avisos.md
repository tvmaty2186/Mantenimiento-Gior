# ADR 066 – Campanita de avisos y confirmación de lectura con constancia

**Fecha:** 2026-12-07 · **Estado:** aceptada (pedido del dueño)

## Contexto
Los avisos llegaban al celular (ADR 061) pero en la app no había dónde verlos ni cuántos faltaban leer, y nada
probaba que el técnico los hubiera leído ("no lo vi, no lo leí").

## Decisión
- **Campanita** arriba a la derecha, al lado de ⋮ (Mis OTs y Auditorías), con un globito rojo con la cantidad de
  avisos sin leer (99+). Se actualiza al abrir la app, cada minuto, al volver a la app y cuando llega un aviso.
- Pantalla **Avisos** (también en el menú ☰): los últimos 100, los sin leer resaltados. Tocar uno abre el aviso con
  título, fecha y mensaje, y el botón **Confirmo que lo leí**. Leído = confirmado, no "abierto".
- Tocar un aviso push abre ese aviso (no directo la OT); después de confirmar aparece **Ver OT**.
- **Constancia inmutable** `notificacion_lecturas` (empresa, aviso, persona, origen app/panel, hora del servidor):
  la escribe solo la base (trigger), solo INSERT, con auditoría. La ve la persona y quien tiene `auditoria.ver`.
- `notificaciones.leida_en`: la hora la pone el servidor aunque el cliente mande otra, y una vez puesta no cambia
  ni vuelve a vacío. La app confirma con `public.confirmar_lectura_notificacion(id, 'app')` (security definer,
  solo avisos propios; si ya estaba leído devuelve la misma hora).
- El panel sigue marcando leídos al abrir el aviso o con "marcar todos"; queda constancia con origen `panel`.
- Sin paquetes nativos nuevos: llega por actualización automática.

## Consecuencias
- (+) Prueba de lectura con hora confiable que nadie puede borrar ni cambiar.
- (+) El técnico ve de un vistazo cuántos avisos le faltan.
- (−) Un aviso leído no se puede volver a marcar como no leído.
- Pendiente: mostrar las constancias en el panel (por ahora en la auditoría) y pedir confirmación también en el panel.
