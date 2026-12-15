# ADR 099 – Agente de IA para tickets: sugerencias que aprueba una persona

**Fecha:** 2026-12-15 · **Estado:** aceptada (pedido del dueño: "Dale hace todo", punto 6; Fase 8 del plan).

## Contexto
La Fase 8 pide un agente que clasifique y priorice tickets, sugiera técnico y escriba borradores de respuesta,
siempre como **propuesta** que aprueba un coordinador, con registro de cada decisión.

## Decisión
- En la ficha de un ticket abierto o en revisión, quien tiene `tickets.gestionar` ve la sección
  **Sugerencia de la IA** con **Pedir sugerencia**. Corre solo cuando alguien aprieta el botón: si nadie lo usa,
  no gasta nada.
- El agente (`apps/web/src/lib/ia/agente.ts`) llama a la API de Claude (`claude-opus-5-5`, esfuerzo bajo,
  salida JSON con esquema y fallback del servidor ante rechazos). Recibe las especialidades activas, los técnicos
  de **Técnicos cerca** (hasta 15, con especialidad, si trabajan en el local y distancia) y el título y la
  descripción del ticket, marcados como datos y no como instrucciones. Devuelve especialidad, urgencia, atención,
  técnico, borrador de respuesta y una justificación.
- La propuesta se guarda en `public.propuestas_ia` (migración `20261215000600_agente_ia.sql`) con
  `registrar_propuesta_ia`, que controla el permiso y el estado del ticket, anula especialidades o técnicos que no
  son de la empresa y marca como descartada la propuesta pendiente anterior. El alta queda en `auditoria` con
  `actor_tipo = 'agente_ia'`. La tabla no se escribe directo (sin insert, update ni delete para `authenticated`).
- **Aplicar sugerencia** cambia especialidad, urgencia y atención del ticket (la misma clasificación de siempre,
  con control de versión) y marca la propuesta como aplicada. **Descartar** la marca como descartada.
- El técnico queda solo como sugerencia: se asigna al crear la OT, como siempre.
- El borrador no se manda solo: **Usar como respuesta** lo pone en el cuadro de la conversación y la persona lo
  revisa y lo envía.
- Sin `ANTHROPIC_API_KEY` en Vercel el botón aparece deshabilitado con "La IA todavía no está configurada.".
  En modo demo hay una propuesta fija, sin red, para las pruebas.

## Fuera de esta parte
- Usuario de servicio "Agente IA" con rol propio: no hace falta mientras una persona apruebe todo (la propuesta
  la registra quien aprieta el botón, con `actor_tipo = 'agente_ia'` en la auditoría).
- Resumen del historial de un equipo: queda para más adelante.

## Consecuencias
- Hay que cargar `ANTHROPIC_API_KEY` en Vercel (proyecto `mantenimiento-gior` › Settings › Environment Variables)
  para usarlo en producción. Cada sugerencia consume la cuenta de Anthropic de la empresa.
- Sin cambios en la app de técnicos.
