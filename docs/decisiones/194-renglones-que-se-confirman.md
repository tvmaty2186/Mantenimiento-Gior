# ADR 194 – Los materiales se confirman de a uno y quedan como renglón

**Fecha:** 2026-12-31 · **Estado:** aceptada

## Contexto
El dueño cargó un material en una OT de la app: quedaban los campos abiertos, sin **Confirmar**, sin una señal de que
el material había quedado anotado y sin una forma clara de seguir con el próximo. Pasaba lo mismo en **Pedir
materiales** y en las tareas del informe diario.

Las auditorías de diseño anteriores miraron las pantallas quietas y no hicieron la tarea de punta a punta, por eso no
lo vieron.

## Decisión
- **Un solo comportamiento en los tres lugares** (cierre de la OT, Pedir materiales e informe diario):
  - `useRenglones` y los componentes `RenglonConfirmado` y `PieRenglonAbierto` (`components/renglon-material.tsx`);
  - la lógica sin efectos está en `utils/renglones.ts`, con pruebas.
- **Renglón abierto:** muestra sus campos y, abajo, **Quitar** y **Confirmar** en una línea. Si falta algo, dice qué:
  "Escribí qué material es." o "La cantidad tiene que ser mayor que cero.".
- **Renglón confirmado:**
  - es una línea con tilde verde, como "1 l · Pintura blanca", con la aclaración abajo si tiene;
  - tiene un lápiz (Editar) y un tacho (Quitar).
- **Agregar otro material** (o **Agregar otro** en el pedido) aparece cuando no hay ningún renglón abierto.
- **Al abrir otro renglón, agregar uno o mandar todo:**
  - el renglón abierto se confirma solo si está bien;
  - si está vacío, se descarta;
  - si está a medias, no deja seguir y dice qué falta.
- Al abrir la pantalla con un borrador, queda abierto el primer renglón a medias.
- **Proceso** (doc 11 §13): toda revisión de diseño hace la tarea entera con datos y saca una captura por paso. Las
  listas que se cargan a mano usan este patrón.

Sin cambios en la base ni en el panel.
