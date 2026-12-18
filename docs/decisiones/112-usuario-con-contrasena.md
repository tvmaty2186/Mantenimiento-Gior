# ADR 112 – Crear un usuario con contraseña y poner una contraseña nueva

**Fecha:** 2026-12-18 · **Estado:** aceptada (pedido del dueño: "que los administradores puedan crear usuarios de
punta a punta, asignarle nombre de usuario, contraseña, etc.", además de la invitación).

## Contexto
Hasta ahora la contraseña la elegía siempre la persona con el enlace de la invitación (ADR 093) o con el enlace para
clave nueva (ADR 109): "nadie ve ni escribe la clave". En la práctica muchos técnicos no tienen mail, el enlace por
WhatsApp a veces no se abre a tiempo y el dueño quiere dejar la cuenta lista y pasarle los datos en persona.

## Decisión
- **Invitar** suma un tercer canal, **Con contraseña**: quien da de alta escribe la contraseña (8 a 72 caracteres,
  igual que Bienvenida) y la repite. La Edge Function `invitar` (canal `contrasena`) primero llama a
  `public.invitar_usuario` como siempre (permiso `usuarios.invitar`, rol y locales que puede dar) y después crea la
  cuenta con `auth.admin.createUser` (mail confirmado y los datos del legajo). El disparador
  `privado.aplicar_invitaciones` la suma a la empresa. No se manda ningún mail ni enlace. Sin mail, usa el interno
  `<usuario>@sin-mail.invalid` (como WhatsApp); el teléfono no es obligatorio.
- En la ficha de la persona, **Poner contraseña** (acción `contrasena` de la misma función, con
  `auth.admin.updateUserById`). Usa los mismos controles que el enlace para clave nueva
  (`public.email_para_reenviar`, ADR 109): nunca a uno mismo, ni a un superadministrador, ni a alguien con permisos
  que quien la pone no tiene, ni a quien está activo en otra empresa.
- La contraseña viaja solo del panel a la función por HTTPS; no se guarda en ningún lado fuera de Supabase Auth ni se
  muestra después. El aviso por WhatsApp de **Usuario creado** lleva la dirección y el usuario, **no** la contraseña.
- Sin migración: la base ya tenía todo lo necesario.
- Demo: el usuario guarda la contraseña puesta en memoria y el ingreso la exige (los demás siguen con `demo1234`).

## Consecuencias
- (+) Se puede dar de alta y destrabar a cualquiera desde el panel, sin depender del mail ni del enlace.
- (−) Quien da de alta conoce la contraseña inicial: el manual recomienda que la persona la cambie en Mi legajo.
  Cambia lo dicho en ADR 109 ("nadie ve ni escribe la clave"), que sigue valiendo para los enlaces.
- Pruebas: `apps/web/e2e/legajo.spec.ts` (alta con contraseña, contraseñas distintas, entrar, poner otra y entrar).
