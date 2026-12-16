# ADR 110 – Importar personal sin mail ni teléfono

**Fecha:** 2026-12-16 · **Estado:** aceptada (pedido del dueño: "por ahora no los tengo [los teléfonos], podés crear los perfiles de cada usuario").

## Contexto
El dueño mandó el organigrama de mantenimiento (30 personas) sin teléfonos ni mails. **Importar › Personal**
(ADR 106) exigía mail o teléfono en cada fila, así que no se podían crear los perfiles hasta tener los datos.

## Decisión
- En **Importar › Personal** el mail y el teléfono son opcionales. Sin mail, la persona se crea con su nombre de
  usuario (el que propone el sistema: inicial y apellido) y el mail interno `<usuario>@sin-mail.invalid`, como ya
  hacía la invitación por WhatsApp (ADR 093). No se manda nada.
- Para no cargar dos veces a la misma persona, sin mail ni teléfono se controla el nombre y apellido repetidos en la
  planilla ("El mail, teléfono o nombre "…" está repetido…").
- En la revisión, la fila muestra "Sin mail ni teléfono".
- Después, desde **Personal**, se le manda el enlace con **Enlace por WhatsApp** (eligiendo el contacto, no hace
  falta el número cargado) y el teléfono se completa en su legajo cuando se tenga.
- Sin cambios en la base ni en la Edge Function `invitar`.

## Consecuencias
- Se pueden crear los perfiles de todo el personal antes de tener sus datos de contacto.
- Los locales de cada técnico se asignan cuando la persona acepta (hasta entonces no es técnico de la empresa).
