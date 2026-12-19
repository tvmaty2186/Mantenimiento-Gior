# ADR 130 – El aviso de OT asignada no se puede pasar por alto

**Fecha:** 2026-12-19 · **Estado:** aceptada (pedido del dueño: "si a un técnico se le asigna una OT es muy importante
que le suene el teléfono y sí o sí lo notifique; tal vez sea un caso de vida o muerte, no puede no verla"). El dueño
eligió: si no responde, avisar al coordinador; y que suene aunque el celular esté en silencio o en No molestar.

## Contexto (revisión del 19/12 en producción)
- **Solo 1 de 25 técnicos tenía el celular registrado** para recibir avisos: al resto no le llegaba nada
  (`sin_dispositivo`). Es lo más grave y no se arregla con código: cada técnico tiene que instalar la app, entrar y
  dar el permiso de avisos.
- El técnico podía **apagar** "Me asignan una OT" y "Me asignan una urgencia" en Mis avisos.
- El envío pedía prioridad alta solo si el tipo decía "urgencia": las urgencias reales (`ot.asignada_urgente`) y las OT
  comunes salían con prioridad normal, que Android puede demorar con la pantalla apagada (Doze).
- Sonaba una sola vez, con el sonido de notificación (mudo con el celular en silencio), y nadie se enteraba si el
  técnico no lo veía.

## Decisión
- **No se pueden apagar** `ot.asignada`, `ot.asignada_urgente` ni el nuevo `ot.sin_confirmar`
  (`privado.aviso_critico`; en `@gior/shared`, `siempre: true` y `avisoObligatorio`). En Mis avisos aparecen
  marcados y deshabilitados: "Siempre activo: no se puede apagar.". Las preferencias que los apagaban se borraron.
- **Prioridad alta y canal de alarma**: los críticos salen con `priority: high`, `ttl` de una hora,
  `interruptionLevel: time-sensitive` (iPhone) y el canal de Android **`ot-asignada`** ("OT asignada (alarma)"):
  importancia máxima, sonido por el **volumen de alarma** (suena con el celular en silencio), vibración larga, luz
  roja, visible en la pantalla bloqueada y `bypassDnd`. Las otras urgencias (`%urgen%`) también van con prioridad alta.
- **Insiste**: mientras el técnico no confirme la lectura (**Confirmo que lo leí**) y la OT siga sin empezar
  (`nueva` o `asignada`), el aviso vuelve a sonar cada 2 minutos con el título "Sin confirmar: …", hasta 15 veces
  (30 minutos). Lo hace `privado.insistir_avisos_ot()` dentro de la revisión de cada minuto (`procesar_push`).
- **Avisa a quien asigna** (`ordenes.asignar` en ese local: coordinador, supervisor, administrador) con
  `ot.sin_confirmar` ("Juan Pérez no confirmó la OT-000077" · "No respondió al aviso en 5 minutos. Llamalo."), también
  con alarma: a los **5 minutos** sin confirmar, o **enseguida** si el técnico no tiene la app con avisos o el envío
  falló ("No tiene la app con avisos en el celular. Llamalo."). Una sola vez por aviso.
- **App**: con la app abierta, al llegar una OT asignada se abre el aviso para confirmarlo. En el Inicio, si los
  avisos del celular están apagados, cartel rojo "Los avisos están apagados: no te vas a enterar cuando te asignen una
  OT." y **Activar avisos**. En Android, una vez, cartel amarillo para que la alarma suene en No molestar y
  **Sonar en No molestar** (abre el permiso "Acceso a No molestar" del celular).
- Migración `20261219001100_avisos_ot_insistentes.sql` (columnas `insistencias`, `ultima_insistencia`, `escalada_en`).

## Consecuencias
- (+) Una OT asignada suena como alarma, se repite y, si nadie responde, se entera quien asigna para llamar.
- (−) **Necesita una APK nueva** para el permiso de No molestar (`ACCESS_NOTIFICATION_POLICY`). Lo demás (canal de
  alarma, carteles, abrir el aviso) llega con la actualización automática. Un canal de Android no se puede cambiar
  después de creado: si hay que cambiarle algo, va con otro nombre.
- (−) En iPhone, sonar en silencio exige el permiso "Critical Alerts" de Apple (se pide aparte); hoy la app es Android.
- Hay que probarlo en un celular real: el sonido por volumen de alarma y No molestar dependen de la marca de Android.
- Pruebas: `supabase/tests/database/074_avisos_ot_insistentes.sql` y `apps/web/e2e/avisos.spec.ts`.
