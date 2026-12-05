# ADR 033 – Sin doble verificación (MFA) al entrar

**Fecha:** 2026-12-05 · **Estado:** aceptada (reemplaza el MFA de RF-USR-11 y RNF-SEG-04)

## Contexto
El plan pedía un segundo código (MFA) para los administradores. La persona dueña decidió no usarlo.

## Decisión
No se pide doble verificación a nadie. Se entra con email y contraseña (con botón para verla).

## Consecuencias
- Se compensa con: contraseñas de 8 caracteres o más, sin registro abierto (solo por invitación), RLS en todas
  las tablas, auditoría de todo cambio y nadie puede darse más permisos de los que tiene.
- Si más adelante se quiere, Supabase Auth lo permite sin cambiar la base.
