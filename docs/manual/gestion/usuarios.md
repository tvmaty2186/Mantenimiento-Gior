# Usuarios

**Para qué sirve:** ver quién usa el sistema en la empresa, invitar personas por mail y cambiarles el rol, los locales o si pueden entrar.
**Quién la ve:** administración · permiso `usuarios.ver` (invitar: `usuarios.invitar`; cambiar rol y locales: `usuarios.editar`; activar/desactivar: `usuarios.desactivar`) · **Cómo se llega:** Configuración › Usuarios (`/admin/usuarios`)

## Qué hay en la pantalla
| Elemento (texto exacto) | Tipo | Qué hace | Cuándo no aparece / está deshabilitado |
|---|---|---|---|
| Invitar | Botón | Abre el formulario para invitar a una persona | Sin permiso `usuarios.invitar` |
| Invitaciones sin enviar | Sección | Invitaciones guardadas cuyo mail no salió | Si no hay ninguna |
| Cancelar | Botón (en cada invitación sin enviar) | Cancela esa invitación | Sin permiso `usuarios.invitar` |
| Tabla: Nombre, Email, Rol, Locales a cargo, Estado, Último ingreso | Tabla | Lista de personas. El nombre abre su ficha | — |
| Estado "Activo" | Insignia verde | Ya entró alguna vez y puede entrar | — |
| Estado "Todavía no entró" | Insignia amarilla | Se la invitó y todavía no eligió su contraseña | — |
| Estado "Inactivo" | Insignia gris | No puede entrar a esta empresa | — |

## Acciones
### Invitar a una persona
1. Tocá **Invitar**.
2. Completá **Email** (ejemplo: `nadia@empresa.com`) y **Nombre** (ejemplo: `Nadia Pérez`).
3. Tocá **Rol** y elegilo (solo aparecen los roles que podés dar). Podés escribir parte del nombre en **Buscar**.
4. Si es encargada, tocá **Locales a cargo** y elegí uno o varios locales (ayuda: "Para encargados: elegí los locales que tiene a cargo."). Quedan a la vista como etiquetas con ✕ para quitarlos.
5. Tocá **Invitar**.
**Resultado:** "Listo. Le mandamos el mail de invitación." y aparece en la tabla como "Todavía no entró". Si ya tenía cuenta (de otra empresa): "Ya tenía cuenta: la sumamos a la empresa."
**Captura:** `gestion/usuarios/invitar`

### Cambiar rol, locales o desactivar
1. Tocá el **nombre** de la persona.
2. Cambiá **Rol** o **Locales a cargo** (listas desplegables con Buscar; cada local elegido se quita con su ✕), o desmarcá **Puede entrar**. Si sos vos, la lista **Rol** está deshabilitada.
3. Tocá **Guardar**.
**Resultado:** "Listo. Se guardaron los cambios."
Si la persona tiene herramientas a cargo, arriba aparece "Tiene N herramienta(s) a cargo. Pedí que las devuelva antes de desactivarlo." (o "Está desactivado y sigue con N herramienta(s) a cargo.") con el enlace **Qué tiene cada uno**. Solo avisa: igual se puede desactivar.
**Captura:** `gestion/usuarios/editar`

### Reenviar el mail
1. Tocá el **nombre** de alguien que "Todavía no entró".
2. Tocá **Reenviar mail**.
**Resultado:** "Le volvimos a mandar el mail."
**Captura:** `gestion/usuarios/reenviar`

## Estados y reglas
- Nadie puede dar un rol con más permisos que los propios.
- Nadie puede cambiarse su propio rol ni desactivarse ("Sos vos: no podés cambiar tu rol ni desactivarte.").
- La persona invitada recibe un mail de Supabase con un enlace a **Te damos la bienvenida** (ver `bienvenida.md`).
- El correo incluido manda pocos mails por hora: si no llega, esperá y usá **Reenviar mail**.

## Errores y mensajes
| Mensaje (texto exacto) | Por qué aparece | Qué hacer |
|---|---|---|
| Escribí un email válido. | El email no tiene forma de email | Corregilo |
| Elegí un rol. | No se eligió rol | Elegí uno |
| Esa persona ya es parte de la empresa. | Ya tiene membresía | Buscala en la tabla y editala |
| No podés dar este rol: … | El rol tiene permisos que no tenés | Pedile a un administrador |
| Guardamos la invitación pero no pudimos mandar el mail. Probá de nuevo en un rato. | Límite de mails o falla del correo | Esperá y volvé a invitar |
| Esa persona ya entró al sistema. | Reenviar a quien ya eligió contraseña | No hace falta reenviar |

## + Nuevo … en las listas

En "Rol" y "Locales", al final de la lista está **+ Nuevo …** para crear lo que falta sin salir: ver [Inicio › Crear lo que falta desde una lista](inicio.md#crear-lo-que-falta-desde-una-lista-nuevo-). Lo nuevo queda elegido.
