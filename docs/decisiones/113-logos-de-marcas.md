# ADR 113 – Logo de cada marca de locales

**Fecha:** 2026-12-18 · **Estado:** aceptada (pedido del dueño: "cargá en la lista de locales las fotos de cada
marca", con los logos bajados de internet).

## Contexto
Los 65 locales del grupo tienen su **marca** como texto (ADR 085: Kentucky, Dandy, Sbarro, Chicken Chill…). La
imagen de cada local (ADR 040) es una por local: cargar el mismo logo 38 veces no tiene sentido y la lista no la
mostraba.

## Decisión
- Tabla `public.marcas_locales` (empresa, nombre único sin importar mayúsculas, `logo_ruta`, versión y auditoría):
  un logo por marca. Se une a `locales.marca` por nombre; la marca de cada local sigue siendo texto, así no cambian
  la importación, el formulario ni los filtros. La fila se crea sola al subir el primer logo de esa marca.
- El logo va al bucket público `marca` (como ADR 040) en `marca_local/{id}/{uuid}.{ext}`; un `check` exige que la
  ruta sea de esa marca y un disparador que el archivo esté subido. `privado.puede_subir_marca` suma esa carpeta con
  `locales.editar` en la empresa. Ven las marcas todos los miembros; las cambia quien tiene `locales.editar`. No se
  borran ni se renombran (migración `20261218000100_logos_marcas.sql`).
- Pantalla **Locales › Marcas** (`/admin/locales/marcas`): una tarjeta por marca de los locales activos con su logo y
  cuántos locales tiene, y el formulario de imagen de siempre. En la tabla de locales, la columna **Marca** muestra el
  logo; sin logo, un recuadro con las iniciales (`componentes/LogoMarcaLocal.tsx`).
- Logos cargados en producción el 18/12, bajados de los sitios oficiales: Kentucky (kentucky.com.ar), Chicken Chill
  (chickenchill.com.ar, el ícono), Sbarro (sbarro.com) y Capochetta (capochetta.com.ar). Dandy, Sunny, Güerrín y
  Puny no tienen sitio propio con logo descargable: quedan con iniciales hasta que alguien los suba.

## Consecuencias
- (+) Un logo sirve para todos los locales de la marca; la lista se reconoce de un vistazo.
- (−) Una marca escrita distinto en un local ("Dandy Deli") es otra marca y lleva su propio logo.
- Pruebas: `supabase/tests/database/064_logos_marcas.sql` (aislamiento, ruta, archivo subido, sin borrar),
  `apps/web/src/lib/datos/marcas.test.ts`, `apps/web/e2e/marca.spec.ts`, `apps/web/e2e/diseno.spec.ts`.
