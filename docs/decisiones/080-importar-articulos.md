# ADR 080 – Importar artículos de stock desde Excel

**Fecha:** 2026-12-13 · **Estado:** aceptada

## Contexto
Para arrancar con stock hay que cargar el catálogo del pañol: cientos de repuestos, insumos y EPP. Uno por uno desde
**Nuevo artículo** lleva horas. Locales y equipos ya se importan desde Excel (revisar primero, guardar todo o nada).

## Decisión
- `TipoImportacion` suma `articulos`, con columnas Código y Nombre (obligatorias), Categoría, Unidad, Marca,
  Stock mínimo, Descripción y Reposición cada (días) (ADR 072) (`packages/shared/src/importacion.ts`, `analizarArticulos`).
- El código se pasa a mayúsculas y se valida como en la base (`^[A-Za-z0-9._-]{1,30}$`); se marcan los repetidos en la
  planilla y los que ya existen en la empresa. Categorías aceptadas sin importar tildes ni plural; vacía = Repuesto.
- El permiso para importar cada tipo es el mismo que para el alta a mano (`PERMISO_IMPORTAR`): para artículos,
  `articulos.administrar`. Lo usan la acción, la página, la plantilla y el menú.
- Se guarda con `importarArticulos` en un solo `insert` (Supabase, todo o nada) o deshaciendo lo creado (demo).
  La base vuelve a validar códigos, largos y la unicidad `(empresa_id, codigo)`.
- Los saldos no se importan: entran como movimientos de ingreso, para que quede el historial.
- Sin migraciones.

## Consecuencias
- (+) El catálogo inicial se carga en minutos con la misma pantalla que ya conocen.
- (−) No actualiza artículos existentes: un código repetido frena la importación y hay que sacarlo de la planilla.
- Pruebas: `packages/shared/test/importacion.test.ts` (artículos) y `e2e/importar.spec.ts`
  ("importa artículos de stock y avisa los códigos que ya existen").
