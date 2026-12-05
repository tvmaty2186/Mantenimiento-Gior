# ADR 030 – Avisos por persona: quién recibe qué y cada uno elige

**Fecha:** 2026-12-05 · **Estado:** aceptada

## Contexto
Cada perfil necesita avisos distintos: el técnico, de sus tareas y entregas; el encargado, de su local, sus tickets
y los técnicos que van; pañol y administración, de entregas, stock y documentos; la gerencia quiere elegir qué ver.

## Decisión
1. **Catálogo único** en `packages/shared/src/avisos.ts` (`TIPOS_AVISO`): tipo, grupo, texto, permisos que lo
   habilitan y destino (`propio`, `gestion`, `local`). La pantalla **Avisos → Mis avisos** muestra solo los que
   corresponden a los permisos de la persona.
2. **Elección por persona** en `preferencias_avisos` (empresa, usuario, tipo, activo), con RLS: cada uno ve y
   cambia solo las suyas. `public.guardar_preferencias_avisos` guarda varias de una vez.
3. **Valor por defecto:** todos prendidos, salvo los de "mi local" para quien ve toda la empresa (gerencia,
   coordinación): vienen apagados y los puede prender.
4. **La base decide**: `privado.notificar` no inserta si la persona lo apagó; `privado.avisar_local` y
   `privado.avisar_con_permiso` arman los destinatarios. **Nunca se avisa a quien hizo la acción.**
5. **Avisos nuevos:**
   - Técnico: OT devuelta o cancelada (además de asignada / urgente y entregas).
   - Encargado: urgencia u OT nueva en su local, técnico asignado, OT empezada / en pausa / terminada,
     cambio de estado de su ticket y respuestas.
   - Gestión: ticket nuevo (urgente si es inmediato), OT terminada para validar, mensajes en tickets.
   - Pañol / administración: entrega recibida, artículo bajo el mínimo (una vez al cruzarlo), documento por
     vencer (tarea diaria `gior-vencimientos`, a quien administra documentos y al encargado del local).
6. El rol **Encargado de local** suma `ordenes.ver` con alcance de sus locales (plantilla y roles copiados), para
   poder abrir las OTs de las que le avisamos.
7. La demo replica las mismas reglas (salvo la tarea diaria de documentos).

## Consecuencias
- Solicitudes de ropa, herramientas y compras se suman al catálogo cuando exista ese módulo (Fase 6).
- El push al celular (app Expo) leerá los mismos avisos: la elección vale para la campanita y para el push.
