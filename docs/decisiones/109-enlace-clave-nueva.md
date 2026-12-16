# ADR 109 – Enlace para elegir clave nueva, para cualquier persona activa

**Fecha:** 2026-12-16 · **Estado:** aceptada (prueba de punta a punta del dueño: "La gestión tiene que ser siempre desde el sistema").

## Contexto
En la prueba de punta a punta, una persona de prueba abrió su enlace de invitación y no eligió la clave. Quedó
"Activo" (Supabase marca el ingreso al abrir el enlace) y el panel solo dejaba pedir un enlace nuevo a quien
"No entró". Quedaba trabada y solo se podía arreglar tocando la base. Lo mismo le pasa a cualquiera que se olvida la
clave: el ingreso no tiene "olvidé mi clave".

## Decisión
- En el usuario del panel, **"Enlace clave nueva"** (WhatsApp) y **"Mail para clave nueva"** aparecen para cualquier
  persona activa, haya entrado o no. Para quien todavía no entró siguen "Enlace por WhatsApp" y "Reenviar mail".
- Nadie ve ni escribe la clave: el enlace (de un solo uso, tipo `recovery`) lleva a Bienvenida, donde la elige la
  persona. El mensaje de WhatsApp dice "elegir una contraseña nueva".
- `public.email_para_reenviar` (migración `20261216000600_enlace_nueva_clave.sql`) ya no frena a quien entró, pero
  para que el enlace no sirva para tomar una cuenta con más poder **no se da** si: es para uno mismo (se cambia en
  Mi legajo); la persona es superadministrador; su rol tiene un permiso que quien pide no tiene; o está activa en otra
  empresa (el enlace le abriría esa también). El superadministrador puede siempre. Prueba `062_enlace_nueva_clave.sql`.
- La Edge Function `invitar` no cambia: ya armaba el enlace con `generateLink` tipo `recovery`.
- De paso: guardar un usuario, invitar o cancelar una invitación vuelve directo a **Personal** (antes iba a
  `/admin/usuarios`, que redirigía otra vez y la pantalla quedaba en blanco).

## Consecuencias
- Una persona trabada o que se olvidó la clave se destraba desde el panel, sin tocar la base.
- Quien tiene `usuarios.invitar` puede generar un enlace de ingreso para personas de igual o menor poder: es el mismo
  poder que invitarlas.
