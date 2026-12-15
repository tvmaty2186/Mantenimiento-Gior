# ADR 093 – Legajo de cada persona, invitación por WhatsApp e ingreso con usuario

**Fecha:** 2026-12-14 · **Estado:** aceptada (pedido del dueño: "cada usuario debe tener un legajo, que completa el
mismo usuario con la invitación o el administrador que crea el usuario: nombre completo, foto, teléfono, mail, talles
de remera, pantalón, zapatos y campera, vehículo a cargo, sector, en caso de los técnicos especialidad, contraseña,
nombre de usuario (primera letra del nombre seguido del apellido). La invitación se debe poder compartir por mail o
por WhatsApp. Ordenalo bien y fijate si me olvidé de algo").

## Decisión
- **Orden del legajo** (de lo personal a lo del sistema): **Datos personales** (foto, nombre, apellido) ·
  **Contacto** (teléfono/WhatsApp, mail) · **Trabajo** (rol, locales, sector, especialidades, vehículo a cargo) ·
  **Ropa de trabajo** (talles de remera, pantalón, zapatos y campera) · **Acceso al sistema** (nombre de usuario y
  contraseña).
- **Solo lo pedido, sin datos personales sensibles.** El 14/12 se agregaron DNI, Cuil, fecha de nacimiento,
  domicilio, contacto y teléfono de emergencia, fecha de ingreso y vencimiento del registro; el 15/12 el dueño dijo
  que no van ("son datos demasiado personales") y se borraron de la base
  (`20261215000100_legajo_sin_datos_personales.sql`; no había ninguno cargado). No volver a agregarlos sin que lo
  pida. Todo opcional menos el nombre.
- **Base:** `public.legajos` (uno por persona y empresa, RLS: lo ve la persona y quien tiene `usuarios.ver`; se
  guarda solo con `public.guardar_legajo`, que permite a la persona, a `usuarios.editar` y a `usuarios.invitar`).
  Nombre, apellido y teléfono siguen en `public.usuarios`. **Foto:** la misma de "Mi perfil" de la app
  (`fotos_perfil`, ADR 067, solo INSERT); ahora también la carga quien edita usuarios (`public.guardar_foto_legajo`).
  **Especialidades:** se muestran; se cambian en la ficha del técnico (ADR 058) para no tener dos lugares.
- **Nombre de usuario** (`usuarios.nombre_usuario`, único): inicial del nombre + apellido sin tildes ni espacios
  (`mgomez`); si existe, `mgomez2`... Se arma solo al crear la cuenta (también para las cuentas que ya había) y se
  puede cambiar. **Ingreso con usuario** en el panel y en la app: si lo escrito no tiene "@", `public.email_para_ingresar` (reemplazada el 15/12 por `public.ingresar_con_usuario`, que pide la contraseña: ADR 102)
  (sin sesión) devuelve el mail de esa cuenta y se entra con él. Contrapartida aceptada: quien conozca un usuario puede
  saber su mail; no da acceso sin la contraseña.
- **Contraseña:** la elige siempre la persona con el enlace de la invitación; nadie más la ve ni la escribe.
- **Invitación por WhatsApp:** la Edge Function `invitar` con canal `whatsapp` crea la cuenta y genera el enlace de
  invitación (`generateLink`) en vez de mandar el mail; el panel muestra **Invitación lista** con **Mandar por
  WhatsApp** (`wa.me/<número>` con el mensaje, el enlace y el usuario) y **Copiar enlace**. El enlace no pasa por la
  dirección de la página (no queda en historiales ni registros). Si no tiene mail, la cuenta usa uno interno
  `<usuario>@sin-mail.invalid` (dominio reservado, nunca llega nada) que el panel no muestra. **Enlace por WhatsApp**
  arma uno nuevo para quien todavía no entró.
- Al elegir la contraseña, la persona llega a **Mi legajo** para completarlo. **Mi legajo** se abre tocando el nombre
  arriba a la derecha.

## Consecuencias
- Migración `20261214000400_legajos.sql`, prueba pgTAP `050_legajos.sql` (nombre de usuario, ingreso, permisos,
  versión y aislamiento entre empresas). Hay que publicar la Edge Function `invitar` (BITACORA §6).
- Los mails de invitación salen del remitente de Supabase (pocos por hora) hasta que se cargue el mail de la empresa
  como SMTP en Supabase (Authentication › Emails › SMTP Settings).

## Cambio del 16/12/2026
**Por WhatsApp** viene elegido de entrada y aparece primero: el dueño va a invitar casi siempre así. **Por mail**
sigue disponible.
