# ADR 085 – Marca, localidad, razón social y CUIT de cada local

**Fecha:** 2026-12-14 · **Estado:** aceptada (pedido del dueño)

## Contexto
El dueño pasó el listado de locales del **Grupo GIOR**: 61 locales de 8 marcas (Kentucky, Dandy, Sbarro, Sunny,
Chicken Chill, Guerrin, Capochetta, Puny, fábrica, distribuidora, galpón de mantenimiento), cada uno explotado por una
de unas 35 sociedades con su CUIT. Todos son del mismo grupo y los atiende el mismo equipo de mantenimiento.

## Decisión
- La **empresa** del sistema es el grupo (una sola, `Gior`): mismos técnicos, stock, planes y reportes para todos.
- Cada local suma `marca`, `localidad`, `razon_social` y `cuit` (texto). El CUIT se guarda con 11 números y la base
  controla el dígito verificador (`privado.cuit_valido`); se muestra `30-71430317-8` (`formatoCuit` en `@gior/shared`).
- No hay tabla de sociedades: la razón social es un dato del local. El formulario sugiere las ya cargadas y completa
  el CUIT; la importación rechaza filas donde una razón social tenga dos CUIT o un CUIT dos razones sociales.
  Si más adelante hace falta (facturación, contratos por sociedad), se normaliza en una tabla sin perder datos.
- Importar locales acepta la planilla tal como la usa el grupo (Marca, Local, Localidad, Dirección, Sociedad, CUIT);
  con Marca, el local se llama "Marca Local" para que no se repitan nombres (hay "Urquiza" de Dandy y de Kentucky).

## Consecuencias
- (+) Se filtra y ordena por marca, localidad o razón social en la tabla de locales; base para reportes por sociedad.
- (−) Cambiar el nombre de una sociedad obliga a editar cada local (son pocos y casi no cambia).
- Pruebas: `supabase/tests/database/047_locales_razon_social.sql`, `packages/shared/test/cuit.test.ts`,
  `packages/shared/test/importacion.test.ts`, `apps/web/src/lib/locales.test.ts`, `e2e/estructura.spec.ts`, `e2e/importar.spec.ts`.
