# ADR 189 – Informe diario: tus locales primero al elegir dónde hiciste la tarea

**Fecha:** 2026-12-31 · **Estado:** aceptada

## Contexto
En la app, al cargar una tarea propia en el informe diario, **Dónde la hiciste** mostraba debajo de **Buscar local**
los primeros seis locales de la empresa, por orden alfabético. El dueño pidió que, si el técnico tiene locales
asignados, se vean primero esos.

Además, la lista de locales de la empresa (`localesParaVisita`) y **Mis locales** (`misLocales`) se guardaban en el
celular con la misma clave (`locales.<empresa>`). La que se cargaba último pisaba a la otra.

## Decisión
- `localesParaElegir` (`utils/visitas.ts`, con prueba) arma la lista:
  - sin texto buscado, muestra los locales a cargo del técnico (los de `mis_locales`, ADR 088), todos y por
    nombre, bajo el título **Tus locales**;
  - si no tiene ninguno, muestra los primeros seis por nombre, como antes;
  - al escribir en **Buscar local**, busca en todos los locales de la empresa, bajo **Locales que coinciden**.
- **Otro lugar** queda igual, abajo de todo.
- La lista de locales de la empresa pasa a la clave `localesEmpresa.<empresa>`.
- No cambia la base: llega por EAS Update.
