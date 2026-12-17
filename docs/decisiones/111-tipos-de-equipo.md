# ADR 111 – Tipos de equipo en una lista gestionable

**Fecha:** 2026-12-17 · **Estado:** aceptada (pedido del dueño: "en el campo tipo de equipo, debe ser una lista
desplegable, para lo cual debe haber una tabla gestionable y editable de tipos de equipos. Lo cual después permitirá
una mejor gestión de los formularios").

## Contexto
El tipo del equipo era texto libre. Los formularios "para tipos de equipo" (ADR 051) y los planes en varios locales
(ADR 052) se cruzan con ese texto, así que "Heladera", "heladera" y "Heladeras" quedaban como tipos distintos y los
formularios no se sugerían.

## Decisión
- Tabla nueva `public.tipos_equipo` por empresa (nombre único sin importar mayúsculas, hasta 60 letras, baja lógica,
  versión, auditoría y RLS). La ven los miembros; la crean quienes administran la configuración o cargan equipos; la
  cambian (renombrar, dar de baja) solo `configuracion.administrar`. Sin permisos nuevos.
- `equipos.tipo` y `formularios.tipos_equipo` **siguen guardando el nombre** (no cambian la app de técnicos, los
  planes, las sugerencias ni los reportes). La base exige que sea un tipo **activo** de la lista y lo escribe igual
  que en la lista; lo que ya tenían y no cambia se respeta (un equipo con un tipo dado de baja se sigue editando).
- **Renombrar** un tipo lo renombra en sus equipos y formularios (trigger).
- Lista inicial: los tipos ya usados en equipos y formularios, más los de siempre en gastronomía (18). Cada empresa
  nueva arranca con esos 18.
- Panel: pantalla **Tipos de equipo** (Configuración › Trabajo, `/admin/tipos-equipo`), como Especialidades. En el
  equipo, **Tipo** es una lista desplegable con **+ Nuevo tipo de equipo** y editar desde la lista (ADR 058/091).
  Los formularios muestran las casillas de la lista. Importar equipos valida el tipo contra la lista.
- Migración `20261217000100_tipos_equipo.sql`; prueba `063_tipos_equipo.sql`.

## Consecuencias
- Los formularios por tipo de equipo se sugieren siempre bien: el nombre es uno solo.
- Para un tipo que no está hay que crearlo primero (desde la misma lista del equipo, sin salir).
