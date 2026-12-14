# ADR 088 – Todo el personal con sus roles y el personal de cada local

**Fecha:** 2026-12-14 · **Estado:** aceptada (pedido del dueño: en Personal solo figuraban los técnicos; hay
encargados de suministros, coordinadores, administrativos y, del lado de los locales, encargados de sucursal y
supervisores regionales con varios locales; a cada local se le asigna un encargado y un supervisor, y a cada
persona uno o varios locales).

## Contexto
La arquitectura ya lo soportaba (ADR 003 y doc 06): roles configurables con alcance `empresa`,
`locales_asignados` o `propio`, y cada membresía con sus locales (`membresia_locales`, uno o varios). Faltaba
verlo y usarlo: Personal solo tenía Técnicos, no había roles para supervisor regional ni administrativo, y desde el
local no se veía quién lo tiene a cargo.

## Decisión
- **Plantillas nuevas** (migración `20261214000200`, copiadas también a las empresas existentes):
  **Supervisor regional** (pedidos, conformidades, órdenes, preventivos y reportes con alcance locales asignados;
  usa el portal Mi local, que ya muestra varios locales) y **Administrativo** (ver todo, cargar pedidos, exportar).
  El Encargado de local se describe como "Encargado de sucursal" y Pañol / Suministro como "Encargado de suministros".
- **Personal › Todo el personal** (`/admin/personal`): todas las personas con rol y locales a cargo, filtros por rol
  con la cantidad de cada uno.
- **Ficha del local › Personal del local:** quiénes lo tienen a cargo (con su rol), **Asignar al local** y
  **Quitar**. Usa la misma membresía: asignar desde el local o desde la persona es lo mismo (sin tablas nuevas).
- Sin tablas nuevas ni permisos nuevos: lo controla la RLS de `membresia_locales` (`usuarios.editar`).
- Prueba pgTAP `048_roles_supervisor_administrativo.sql` (el supervisor ve solo sus locales, el administrativo ve
  todo pero no crea locales, aislamiento por empresa).

## Consecuencias
- Usuario demo `supervisor@demo.gior` (Palermo y Belgrano).
- Manual: `gestion/personal.md` (nueva), `gestion/locales.md` (Personal del local).
