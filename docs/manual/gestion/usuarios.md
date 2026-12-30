# Usuarios

**Para qué sirve:** ver quién usa el sistema en la empresa, invitar personas por WhatsApp (o por mail) y cambiarles el rol, los locales o si pueden entrar.
**Quién la ve:** administración · permiso `usuarios.ver` (invitar: `usuarios.invitar`; cambiar rol y locales: `usuarios.editar`; activar/desactivar: `usuarios.desactivar`) · **Cómo se llega:** Personal › Todo el personal (`/admin/personal`)

## Qué hay en la pantalla
| Elemento (texto exacto) | Tipo | Qué hace | Cuándo no aparece / está deshabilitado |
|---|---|---|---|
| Invitar | Botón | Abre el formulario para invitar a una persona | Sin permiso `usuarios.invitar` |
| Invitaciones sin enviar | Sección | Invitaciones guardadas cuyo mail no salió | Si no hay ninguna |
| Cancelar | Botón (en cada invitación sin enviar) | Cancela esa invitación | Sin permiso `usuarios.invitar` |
| Tabla: Nombre, Email, Rol, Locales a cargo, Técnicos a cargo, Estado, Último ingreso | Tabla | Lista de personas. El nombre abre su ficha. **Técnicos a cargo** aparece solo si alguien tiene técnicos a cargo | — |
| Estado "Activo" | Insignia verde | Ya entró alguna vez y puede entrar | — |
| Estado "No entró" | Insignia amarilla | Se la invitó y todavía no eligió su contraseña | — |
| Estado "Inactivo" | Insignia gris | No puede entrar a esta empresa | — |

## Acciones
### Invitar a una persona (con su legajo)
1. Tocá **Invitar**.
2. En **Cómo le mandamos la invitación** dejá **Por WhatsApp** (viene elegido de entrada), elegí **Por mail** (ayuda: "Por WhatsApp no hace falta que tenga mail: entra con su nombre de usuario.") o **Con contraseña** (ayuda: "La cuenta queda lista: vos le ponés la contraseña y se la pasás. No le llega nada."). Ver [Crear un usuario con contraseña](#crear-un-usuario-con-contraseña).
3. Lo que no hace falta para empezar va plegado en **Más datos (opcional)**: **Foto, sector y vehículo** (Foto, Sector, Vehículo a cargo) y **Ropa de trabajo** (Talle de remera, **Talle de pantalón** —una lista: 36 a 60 o letras—, Talle de zapatos, Talle de campera).
   Completá el legajo, en este orden (todo es opcional menos el **Nombre**; ver [Mi legajo](mi-legajo.md)):
   - **Datos personales:** **Nombre** (ejemplo: `Lucas`), **Apellido** (`Pérez`), **Teléfono (WhatsApp)** (`11 5555-0000`), **Email** (obligatorio solo **Por mail**). **Por WhatsApp** el teléfono es obligatorio.
   - **Trabajo:** **Rol**. Si es un rol de técnico (ADR 184), también **Especialidades** (con Buscar, varias) y **Locales donde trabaja**: queda la ficha de técnico completa en el mismo paso. **Locales a cargo** (para encargados; arriba de la lista, **Seleccionar todos** elige todos los locales de una vez y, si ya están todos, el mismo botón dice **Quitar todos**; con todos elegidos el campo dice **Todos (66)**. Con más de 5 locales elegidos se ven los primeros 4 y **+N más**: tocalo para ver todos en un cuadro con desplazamiento y **Ver menos** para achicarlo), **Sector**, **Vehículo a cargo**.
   - **Acceso al sistema:** **Nombre de usuario** se arma solo con la inicial del nombre y el apellido (`lperez`); se puede cambiar. **Contraseña**: "La elige la persona con el enlace, o se la ponés con Poner contraseña." (con **Con contraseña**, la escribís acá).
4. Tocá **Invitar**.
**Resultado por mail:** "Listo. Le mandamos el mail de invitación." y aparece en la tabla como "No entró". Si ya tenía cuenta (de otra empresa): "Ya tenía cuenta: la sumamos a la empresa."
**Resultado por WhatsApp:** aparece **Invitación lista** con "Mandale este enlace por WhatsApp. Sirve una sola vez.", el enlace y los botones **Mandar por WhatsApp** (abre WhatsApp con el mensaje listo, al número cargado) y **Copiar enlace** (cambia a "Enlace copiado").
Al terminar se ve el **Nombre de usuario** con el que va a entrar y los botones **Ver su ficha**, **Invitar a otra persona** e **Ir a Personal** (ADR 184). Si no se pudo guardar la ficha de técnico, lo avisa para completarla desde **Ficha de técnico**.
**Captura:** `gestion/usuarios/invitar`, `gestion/usuarios/invitacion-whatsapp`

### Crear un usuario con contraseña
Para dar de alta a alguien de punta a punta, sin mandarle nada: vos elegís el usuario y la contraseña.
1. Tocá **Invitar** y elegí **Con contraseña**.
2. Completá el legajo como en la invitación. **Teléfono** y **Email** son opcionales.
3. En **Acceso al sistema**, revisá el **Nombre de usuario** (`mgomez`) y escribí la **Contraseña** dos veces (**Contraseña** y **Repetir contraseña**; ayuda: "Entre 8 y 72 caracteres. Pasásela a la persona; la puede cambiar en Mi legajo."). El ojo muestra lo que escribiste.
4. Tocá **Crear usuario**.
**Resultado:** aparece **Usuario creado** con "Listo. Ya puede entrar con su usuario y la contraseña que le pusiste.", el **Nombre de usuario** y **Dónde entra** (la dirección del panel), y los botones **Avisar por WhatsApp** (mensaje con la dirección y el usuario; **la contraseña no va en el mensaje**, pasásela vos), **Copiar datos** (cambia a "Enlace copiado") e **Ir a Personal**. En la tabla aparece como "No entró" hasta que entre por primera vez.
**Errores:** "Usá entre 8 y 72 caracteres.", "Es muy fácil de adivinar. Probá con tres palabras y un número.", "Las contraseñas no coinciden.", "Ya hay una cuenta con ese mail o usuario.".
**Captura:** `gestion/usuarios/crear-con-contrasena`, `gestion/usuarios/usuario-creado`

### Cambiar rol, locales o desactivar
1. Tocá el **nombre** de la persona.
2. Cambiá **Rol**, **Locales a cargo** o **Técnicos a cargo** (listas desplegables con Buscar; cada local elegido se quita con su ✕; si hay más de 5, tocá **+N más** para verlos todos; **Seleccionar todos** / **Quitar todos** elige o quita todos los que muestra la lista: si escribiste en Buscar, solo los encontrados), o desmarcá **Puede entrar**. Si sos vos, la lista **Rol** está deshabilitada.
3. Tocá **Guardar**.
**Resultado:** "Listo. Se guardaron los cambios."
Si la persona tiene herramientas a cargo, arriba aparece "Tiene N herramienta(s) a cargo. Pedí que las devuelva antes de desactivarlo." (o "Está desactivado y sigue con N herramienta(s) a cargo.") con el enlace **Qué tiene cada uno**. Solo avisa: igual se puede desactivar.
**Captura:** `gestion/usuarios/editar`

### Reenviar el mail o mandar un enlace nuevo por WhatsApp
1. Tocá el **nombre** de alguien que "No entró".
2. Tocá **Reenviar mail** (no aparece si no tiene mail) o **Enlace por WhatsApp**.
**Resultado:** "Le volvimos a mandar el mail.", o **Invitación lista** con **Mandar por WhatsApp** y **Copiar enlace**.

### Poner una contraseña nueva a una persona
Sirve para quien se olvidó la contraseña o para darle una a quien se cargó sin entrar (por ejemplo, desde Importar).
1. Tocá el **nombre** de la persona (no aparece para vos mismo: la tuya se cambia en Mi legajo).
2. Tocá **Poner contraseña**.
3. En **Poner contraseña**, escribí **Nueva contraseña** y **Repetir contraseña**.
4. Tocá **Guardar contraseña** (o **Cancelar**).
Si es de las que prueba cualquiera (12345678, el nombre de la persona), dice "Es muy fácil de adivinar. Probá con tres palabras y un número.".
**Resultado:** "Listo. (usuario) ya entra con la contraseña nueva." La anterior deja de servir.
**Reglas:** lo puede hacer quien invita personas, y solo para personas con igual o menos permisos (nunca a un superadministrador ni a alguien que también está en otra empresa). Si no se puede: "No podés pedir un enlace para esta persona: tiene permisos que vos no tenés."
**Captura:** `gestion/usuarios/poner-contrasena`

### Agregar o cambiar el mail de una persona (ADR 139)
1. Tocá el **nombre** de la persona.
2. En **Legajo › Contacto**, escribí el **Email** (vacío: "Vacío: queda sin mail y entra con su usuario.").
3. Tocá **Guardar legajo**.
**Resultado:** "Listo. Se guardó el legajo." Desde ese momento entra con el mail nuevo (o con su nombre de usuario). La contraseña no cambia.
**Reglas:** lo pueden hacer el gerente y el jefe de área (quien edita o invita usuarios) con personas de un rol menor, en cualquier momento, aunque estén dadas de baja. Cada persona cambia el suyo en **Mi legajo** (o en la app, **Editar mis datos**). Si la persona también está en otra empresa, lo cambia un superadministrador. Si otra cuenta lo usa: "Ya hay otra cuenta con ese mail." y no se guarda nada.
**Captura:** `gestion/usuarios/cambiar-mail`

### Eliminar a una persona para siempre (ADR 139)
Para quien ya no trabaja más y no va a volver. Si solo querés que no entre por un tiempo, desmarcá **Puede entrar** (o usá el tacho de la tabla): eso la da de baja, aparece en **Bajas** y se puede volver a activar.
1. Tocá el **nombre** de la persona.
2. Abajo de todo, tocá **Eliminar para siempre** (botón rojo).
3. Se abre **¿Eliminar a (nombre)?** con el texto "No vuelve a entrar ni aparece en Bajas. Su historial (OT, firmas) queda.".
4. Tocá **Eliminar** (o **Cancelar**).
**Resultado:** vuelve a **Personal** con "Listo. Se eliminó a la persona de la empresa.". Ya no aparece en ninguna lista, no puede entrar y su mail y su nombre de usuario quedan libres para dar de alta a otra persona. Las OT, firmas y movimientos que hizo siguen mostrando su nombre.
**Reglas:**
- Antes hay que reasignar sus OT abiertas y que devuelva las herramientas; si no, dice "Tiene N OT abiertas: reasignalas antes de eliminarlo." o "Tiene N herramientas a cargo: que las devuelva antes de eliminarlo.".
- Lo puede hacer quien desactiva usuarios, solo con personas de un rol menor, nunca con uno mismo, y nunca con el último gerente.
- Si la persona también está en otra empresa, solo sale de esta y sigue entrando a la otra.
**Captura:** `gestion/usuarios/eliminar`

### Ver y cambiar el legajo de una persona
1. Tocá el **nombre** de la persona.
2. Abajo está **Legajo** con todos sus datos. Las **Especialidades** de los técnicos se ven pero se cambian en la ficha del técnico.
3. Cambiá lo que haga falta y tocá **Guardar legajo**.
**Resultado:** "Listo. Se guardó el legajo."
**Captura:** `gestion/usuarios/reenviar`

## Estados y reglas
- Nadie puede dar un rol con más permisos que los propios.
- Cada uno gestiona solo a personas de un rol **menor** que el suyo y solo da roles menores (ADR 116). Por ejemplo, el Jefe de área da de alta, cambia y desactiva a Coordinadores regionales y Técnicos, pero no a otro Jefe de área ni al Gerente. El Gerente puede gestionar a todos, también a otros gerentes.
- A alguien de tu mismo nivel o de uno mayor lo ves, pero no lo podés cambiar: arriba aparece "Es de tu mismo nivel o de uno mayor: solo lo podés ver.", **Rol**, **Locales a cargo** y **Puede entrar** quedan deshabilitados, no aparecen el enlace ni **Poner contraseña**, y en la tabla no tiene tacho.
- Nadie puede cambiarse su propio rol ni desactivarse ("Sos vos: no podés cambiar tu rol ni desactivarte.").
- La persona invitada recibe un mail de Supabase con un enlace a **Te damos la bienvenida** (ver `bienvenida.md`).
- El correo incluido manda pocos mails por hora: si no llega, esperá y usá **Reenviar mail**.

## Errores y mensajes
| Mensaje (texto exacto) | Por qué aparece | Qué hacer |
|---|---|---|
| Escribí un email válido. | El email no tiene forma de email | Corregilo |
| Elegí un rol. | No se eligió rol | Elegí uno |
| Esa persona ya es parte de la empresa. | Ya tiene membresía | Buscala en la tabla y editala |
| No podés dar este rol: … | El rol tiene permisos que no tenés o es de tu mismo nivel | Pedile a un gerente |
| No podés cambiar a alguien de tu mismo nivel o de uno mayor. | Intentaste cambiar a un par o a un jefe | Pedíselo a un gerente |
| Guardamos la invitación pero no pudimos mandar el mail. Probá de nuevo en un rato. | Límite de mails o falla del correo | Esperá y volvé a invitar |
| Esa persona ya entró al sistema. | Reenviar a quien ya eligió contraseña | No hace falta reenviar |
| Ya hay otra cuenta con ese mail. | Al cambiar el mail, ese mail ya lo usa otra persona | Usá otro mail |
| Tiene N OT abiertas: reasignalas antes de eliminarlo. | Al eliminar, la persona tiene OT sin terminar | Reasigná sus OT y volvé a probar |
| Tiene N herramientas a cargo: que las devuelva antes de eliminarlo. | Al eliminar, la persona tiene herramientas sin devolver | Registrá la devolución y volvé a probar |
| La empresa tiene que tener al menos un gerente activo. | Era el último gerente | Dale el rol a otra persona antes |

## + Nuevo … en las listas

En "Rol" y "Locales", al final de la lista está **+ Nuevo …** para crear lo que falta sin salir: ver [Inicio › Crear lo que falta desde una lista](inicio.md#crear-lo-que-falta-desde-una-lista-nuevo-). Lo nuevo queda elegido.

## Técnicos a cargo de un coordinador regional (ADR 132)

Para que un **Coordinador regional** siga a sus técnicos aunque trabajen en locales que no son suyos.

1. En **Personal**, tocá el nombre del coordinador regional.
2. En **Técnicos a cargo** (aparece cuando el rol tiene locales a cargo; ayuda: "Para supervisores: ve las OT y
   pedidos de estos técnicos. Cada técnico nuevo arranca con sus mismos locales."), elegí los técnicos. Es la misma
   lista con Buscar, ✕ en cada elegido y **+N más** si son más de 5.
3. Tocá **Guardar**. Vuelve a **Personal** con "Listo. Se guardaron los cambios." y la columna **Técnicos a cargo**.

Qué pasa:
- Cada técnico que sumás **arranca con los mismos locales que el coordinador regional** (se suman a los que ya tenía). Después
  se cambian en **Técnicos › ficha del técnico › Locales**.
- El coordinador regional ve las OT de sus técnicos, los pedidos que hicieron o que están en esas OT, sus técnicos en la
  **Agenda**, y los reportes con ese trabajo. Solo para ver: no ejecuta ni asigna esas OT.
- Para sacarle un técnico, tocá su ✕ y **Guardar**. Los locales del técnico no se tocan.
