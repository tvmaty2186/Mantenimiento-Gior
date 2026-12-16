# ADR 107 – Sitios y Depósitos, una sola lista

**Fecha:** 2026-12-16 · **Estado:** aceptada (pedido del dueño: "Repara todo lo del informe"; sigue al ADR 106).

## Contexto
El informe de prueba del 15/12 marcaba que había dos listas para lo mismo: **Sitios** (con tipos Depósito y Pañol,
usada por Entregas y el GPS) y **Depósitos** (usada por Stock y Herramientas). Entregas usaba una y Stock la otra.

## Decisión
- No se borra ninguna de las dos tablas: los sitios necesitan ubicación (mapa, GPS, retiro) y los depósitos guardan
  el stock (movimientos inmutables). Se **enlazan** por `depositos.sitio_id`, que ya existía.
- Migración `20261216000400_sitio_con_deposito.sql`, disparador `deposito_del_sitio`: todo sitio de tipo Depósito o
  Pañol tiene su depósito. Si ya hay uno suelto con el mismo nombre, se enlaza; si no, se crea (central si la
  empresa no tiene, si no secundario). Renombrar o dar de baja el sitio hace lo mismo con su depósito.
- **Depósitos** (Materiales) es la lista única para el stock: muestra dónde queda cada uno (sitio) y cuántos
  artículos tiene con stock. El formulario tiene **Dónde queda (sitio)**. En **Sitios**, los de tipo Depósito o
  Pañol muestran el enlace **Depósito de stock**.

## Consecuencias
- Crear un pañol en Sitios ya deja listo dónde cargar stock y guardar herramientas.
- El depósito móvil del técnico no tiene sitio.
- La app de técnicos recibe los textos nuevos por EAS Update.
