# ADR 057 – Inicio ordenado de lo más general a lo más particular

**Fecha:** 2026-12-06 · **Estado:** aceptada (pedido del dueño); el orden de Inicio lo reemplaza el ADR 059 (sigue valiendo para el menú de arriba). Complementa el ADR 018 (estilo Odoo).

## Contexto
La grilla de Inicio mostraba las aplicaciones en el orden en que se fueron agregando (Tablero, Reportes, Tickets,
Órdenes de trabajo... y al final Empresas y Marca). No había una lógica: para armar el sistema desde cero había que saltar de
un lado a otro.

## Decisión
- El arreglo `MENU` (`apps/web/src/componentes/menu.ts`) se ordena **de lo más general a lo más particular**, y cada
  botón lleva al siguiente:
  1. **Empresa:** Empresas (superadministrador) › Marca (superadministrador) › Mi empresa.
  2. **Lugares y activos:** Sitios › Locales › Equipos › Importar › Documentos.
  3. **Personas:** Usuarios › Roles y permisos › Especialidades › Técnicos › Turnos y guardias.
  4. **Materiales y herramientas:** Stock › Herramientas › Auditorías › Entregas › Solicitudes.
  5. **Trabajo:** Formularios › Preventivos › Agenda › Tickets › Despacho › Órdenes de trabajo › Seguimiento GPS.
  6. **Resultados y control:** Tablero › Reportes › Historial.
- Inicio sigue siendo una grilla única (sin títulos de sección); cada perfil ve solo lo que sus permisos le dejan,
  en ese mismo orden.
- Los menús desplegables de la barra de arriba usan el mismo arreglo, así que dentro de cada grupo también quedan en
  este orden. El orden de los grupos (Operación, Personal, Activos, Configuración) no cambia.
- Cada botón mide al menos 8,5 rem de ancho para que ningún nombre se corte a mitad de palabra
  ("Especialidades" no entraba en 7,5 rem). Lo controla `apps/web/e2e/inicio.spec.ts` a 360, 768 y 1280 px.

## Consecuencias
- (+) Leída de izquierda a derecha, la grilla es el orden en que se arma y se usa el sistema.
- (−) Tablero y Reportes, que antes estaban primeros, ahora están al final de Inicio (en la barra de arriba siguen
  como enlaces directos junto a Inicio).
