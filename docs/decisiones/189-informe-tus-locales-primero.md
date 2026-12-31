# ADR 189 – Informe diario: tus locales primero, y la unidad de los materiales como lista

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

### Unidad como lista desplegable (mismo día, segundo pedido del dueño)
- En la app, el campo **Unidad** era texto libre. Ahora es una lista desplegable (`SelectorUnidad`) en tres lugares:
  - **Materiales usados** de una tarea del informe;
  - materiales escritos a mano al cerrar una OT (`cierre-ot`);
  - **Pedir materiales**, en un renglón sin artículo. Con artículo del catálogo se muestra la unidad del artículo, fija.
- La lista es la de `@gior/shared` (`UNIDADES_ARTICULO`, la misma del panel), ampliada a 35 unidades: docena,
  kit, bidón, balde, lata, tubo, pomo, frasco, botella, garrafa, tambor, barra, placa, plancha, tira, bobina,
  pallet, cm, mm, m³, cc y tonelada.
- Se guarda el código corto ("kg"). `nombreUnidad` muestra el nombre.
- La lista se abre en una `HojaInferior` con **Buscar** arriba (toda lista desplegable tiene buscador). Se
  desplaza, queda arriba de los botones de Android (ADR 188) y tapa la hoja de atrás con sus botones (Guardar
  tarea, Cancelar), así nada queda encimado. Al elegir, se cierra.
- **Base** (`20261231001000_unidad_en_pedido.sql`, prueba 112): `crear_solicitud_v2` guardaba siempre "u" en un
  renglón sin artículo. Ahora toma la `unidad` que manda la app, con "u" si no viene. Es un cambio puntual sobre la
  función tal como está.
- La base cambia solo en esa función. La app llega por EAS Update.

## Además
`110_revision_de_informes.sql` usaba `current_date` (UTC) contra `privado.hoy_ar()`. Fallaba entre las 00 y las
03 UTC. Ahora usa `privado.hoy_ar()`.
