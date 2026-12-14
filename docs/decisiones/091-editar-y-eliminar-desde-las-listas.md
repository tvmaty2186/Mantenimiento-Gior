# ADR 091 – Editar y eliminar desde las listas y tablas

**Fecha:** 2026-12-14 · **Estado:** aceptada (pedido del dueño: "en las listas de técnicos, locales, herramientas,
empresas, etc., no solo tengo que poder agregar ítems nuevos, también se debe poder editar o eliminar algún ítem").
Completa el ADR 086 ("+ Nuevo …").

## Decisión
- **Listas desplegables** (`Desplegable` de `@gior/ui`, prop `gestionar`): cada opción lleva un lápiz y un tacho.
  Una opción del `listbox` no puede tener botones adentro (accesibilidad), así que los íconos quedan fuera del árbol
  accesible (`aria-hidden`, con `title`) y el teclado tiene **F2** (editar) y **Mayúscula + Supr** (eliminar).
  Se conectan solos en `DesplegableConAlta`/`useCrear` para depósitos, artículos, locales, especialidades y
  personas, según el permiso de cada uno. Los roles no (se cambian en su pantalla).
- **Editar** abre una ventana con el **nombre** (lo que más se corrige desde una lista) y **Abrir la ficha** en otra
  pestaña para el resto, sin perder lo que se está cargando. Las personas no se renombran (lo hace cada una).
- **Eliminar** = **dar de baja**, nunca borrar: queda `activo = no` (herramientas: estado "baja"; personas: membresía
  inactiva). Así no se rompen OT, movimientos, firmas ni la auditoría (regla 4 de CLAUDE.md). Siempre con
  confirmación. No se puede eliminar a uno mismo, la empresa activa ni una herramienta que tiene un técnico.
- **Tablas**: columna **Acciones** (`columnaAcciones`) con lápiz (enlace a la ficha) y tacho, en Locales, Técnicos,
  Herramientas, Equipos, Stock, Usuarios / Todo el personal y Empresas (esta solo para el superadministrador).
- Servidor: `apps/web/src/app/admin/crear-rapido/gestionar.ts` (`renombrarRapido`, `eliminarRapido`, `fichaRapida`),
  que controla el permiso y usa los métodos de guardado de siempre del `Repositorio` (sin datos nuevos).

## Consecuencias
- Sin migraciones: todo usa columnas y permisos que ya existían; RLS sigue decidiendo en la base.
- Pruebas: `e2e/editar-desde-lista.spec.ts`.
