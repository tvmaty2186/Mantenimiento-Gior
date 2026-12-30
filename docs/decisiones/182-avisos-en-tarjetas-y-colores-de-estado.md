# ADR 182 – Avisos en tarjetas en el panel y el portal, y un solo criterio de color para los estados

**Fecha:** 2026-12-30 · **Estado:** aceptada

## Contexto
La auditoría de diseño del 30/12 (informes oficina-operación 4, 5 y 20; portal del local 1, 10 y 11; oficina-configuración 9)
encontró que la bandeja de avisos del panel y del portal era una lista plana: títulos que arrancaban con códigos
("OT nueva en Palermo Soho: OT-000123"), dos avisos para el mismo hecho (trabajo nuevo y técnico asignado), la tarjeta para
activar avisos del navegador arriba de todo, y "Mis avisos" con grupos que no le tocaban a ese rol y un botón Guardar fácil
de olvidar. Además, cada pantalla elegía sus colores: Pausada gris, En curso amarillo, Por confirmar celeste, Prioridad media
azul… y el `info` verde azulado se confundía con el verde de terminado. La app ya tenía las tarjetas que pidió el dueño
(ADR 161).

## Decisión
- **Cinco sentidos, un color cada uno** (`packages/ui/src/estados.ts`): `urgente` rojo, `espera` amarillo, `curso` azul,
  `listo` verde, `info` gris. `estado(sentido, texto)` da el tono; `BLOQUE_DE_TONO` y `CIRCULO_DE_TONO` dan las clases.
  Todas las tablas de estados del panel (`apps/web/src/componentes/estados.ts`: OT, prioridad, tickets, solicitudes,
  herramientas, auditorías, guardia y turnos, entregas) y los carteles sueltos pasan por ahí. La tabla está en doc 11 §3.3.
- `info` pasa a azul. `Insignia` muestra siempre su ícono por tono (tilde, reloj, !, punto, guion): nunca solo color.
- Lo vencido en la lista de OT se ve en rojo con ícono ("Vencida" para lectores de pantalla).
- **Avisos en tarjetas** (panel `/admin/avisos` y portal `/local/avisos`): círculo de color con dibujo según el tipo, con el
  mismo criterio que la app (`dibujoDeAviso` y `esAvisoUrgente`, nuevos en `@gior/shared`); título en negrita "qué: dónde";
  abajo dónde y cuándo ("Hoy", "Mañana a las 10:00"); código chico al final; hora chica a la derecha; sin leer con sombra y
  punto, leído gris; urgente sin leer arriba en tarjeta roja; grupos Hoy, Ayer, Esta semana y Antes; botón con la acción
  (Asignar, Validar, Ver pedido…). "Estás al día" cuando no hay nada.
- **Un aviso por hecho:** las notificaciones no se pueden cambiar (quedan como evidencia de lectura), así que no se borran:
  `unirRepetidos` esconde "Trabajo nuevo" o "Urgencia" del local cuando después llega "Asignamos a…" del mismo trabajo, y
  al abrir uno se marcan leídos los dos. El número de la campanita cuenta igual.
- **Títulos en la base** (migración `20261230003001`, prueba 107): "Para asignar: …", "Urgente para asignar: …",
  "Para validar: …", "Vencida: …", "Ticket nuevo: …", "Te respondieron: …", "Asignamos a (técnico): …",
  "Empezaron / En pausa / Terminaron: …", "Para aprobar: (quién) necesita (qué)". El código va al final del cuerpo
  (" · OT-000123"). `privado.cuando_aviso` arma "· dd/mm a las hh:mm" o "· Guardia".
- **Avisos del navegador** al pie, en chico; si el navegador no puede, una línea con el enlace a la Ayuda.
- **Mis avisos** según el rol: Mis tareas y Herramientas y entregas solo a quien trabaja en la calle (`avisosParaElegir`).
  En el portal, grupos y textos del encargado (Mis pedidos, Mi local). Cada casilla **se guarda sola** ("Guardando…",
  "Guardado"); casilla "Todos los de este grupo". Sin botón Guardar.

## Consecuencias
- Cambian colores en muchas pantallas (Pausada y Devuelta amarillas; Prioridad media gris; Por confirmar amarillo). Los
  videos que muestran estados se ven distintos; la función no cambia.
- Los avisos viejos guardados en la base conservan su título anterior; los nuevos salen con el formato nuevo.
- La app de técnicos no cambia en esta tanda; puede pasar a usar `dibujoDeAviso` de `@gior/shared` más adelante.
- La migración se aplica a producción aparte (la aplica gerencia del proyecto, no esta rama).
