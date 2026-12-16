# ADR 105 – Solo técnicos en las listas de técnicos, feriados en turnos y eliminar lo que nunca se usó

**Fecha:** 2026-12-16 · **Estado:** aceptada (pedido del dueño: "Repara todo lo del informe"; sigue al ADR 104).

## Contexto
El informe de prueba del 15/12 pedía, entre los cambios grandes: que el administrador no aparezca como técnico;
que los feriados se vean en turnos; y poder borrar de verdad lo cargado de prueba o por error (hasta ahora todo se
daba de baja y quedaba para siempre, y los archivos no se podían sacar, ADR 038).

## Decisión
- **Técnico** es quien tiene un rol con `ordenes.ejecutar` y **sin** `roles.administrar`. Se cambió
  `privado.es_tecnico` (migración `20261216000200_tecnico_sin_admin.sql`), así el administrador deja de aparecer en
  Técnicos, Asignar técnicos, Turnos, Despacho y Seguimiento GPS, y no se le pueden asignar OT. El GPS solo muestra
  en el mapa y la lista a los técnicos.
- **Feriados** nacionales de Argentina calculados en `@gior/shared` (`feriados.ts`): los fijos, Carnaval y Viernes
  Santo (según la Pascua) y los trasladables (17/6, 17/8, 12/10 y 20/11, que se corren al lunes). La planilla del
  mes, la semana y la agenda marcan el día con fondo amarillo y el nombre del feriado. Los días puente que decide el
  gobierno cada año **no** están.
- **Eliminar para siempre** (migración `20261216000300_eliminar_sin_uso.sql`, función `eliminar_sin_uso`): planes,
  equipos, artículos, documentos y formularios en borrador sin versiones. Solo si nunca se usaron: si algo los
  nombra (OT, movimientos, tickets…), la base no deja ("Ya se usó: no se puede eliminar. Dalo de baja."). El
  formulario publicado nunca se borra. Botón **Eliminar** al pie de la ficha, con confirmación, solo con el
  permiso de editar o administrar eso.
- **Quitar archivo** (función `quitar_archivo`): en tickets, OT y solicitudes abiertos, quien lo subió o quien
  gestiona puede sacarlo. La tabla `archivos` sigue sin poder borrarse por otro camino. Lo de auditorías no se saca.

## Consecuencias
- El archivo quitado queda en Storage pero nadie lo puede abrir (la política de lectura pide su fila en `archivos`).
- Quitar archivos y eliminar quedan en auditoría.
- La app de técnicos recibe los textos nuevos por EAS Update.
