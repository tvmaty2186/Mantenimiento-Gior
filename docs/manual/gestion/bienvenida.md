# Te damos la bienvenida (elegir contraseña)

**Para qué sirve:** que la persona invitada elija su contraseña y entre por primera vez.
**Quién la ve:** cualquier persona que llega desde el mail de invitación o de "Reenviar mail" · sin sesión · **Cómo se llega:** enlace del mail (`/bienvenida`)

## Qué hay en la pantalla
| Elemento (texto exacto) | Tipo | Qué hace | Cuándo no aparece / está deshabilitado |
|---|---|---|---|
| Nueva contraseña | Campo con botón para verla | La contraseña elegida (8 a 72 caracteres) | Si el enlace venció |
| Repetir contraseña | Campo con botón para verla | Para confirmar que se escribió bien | Si el enlace venció |
| Guardar y entrar | Botón | Guarda la contraseña y abre el panel | Si el enlace venció |

## Acciones
### Elegir la contraseña
1. Abrí el enlace del mail.
2. Escribí **Nueva contraseña** y repetila en **Repetir contraseña** (usá el ojo para verla).
3. Tocá **Guardar y entrar**.
**Resultado:** entra al panel en **Mi legajo** con el aviso "Bienvenido. Completá tu legajo y tocá Guardar legajo." (ver [Mi legajo](mi-legajo.md)). Si la invitación llegó por WhatsApp, el enlace es el mismo: sirve una sola vez.
**Captura:** `gestion/bienvenida/elegir-contrasena`

## Errores y mensajes
| Mensaje (texto exacto) | Por qué aparece | Qué hacer |
|---|---|---|
| Este enlace ya no sirve · El enlace venció o ya se usó. Pedí que te inviten de nuevo. · "Pedile a quien te invitó un enlace nuevo. Si ya tenés contraseña, entrá con tu usuario." y el botón **Ir a ingresar** (ADR 184) | Enlace viejo o ya usado | Pedir "Reenviar mail" o entrar con **Ir a ingresar** |
| Usá entre 8 y 72 caracteres. | Contraseña corta o muy larga | Elegir otra |
| Es muy fácil de adivinar. Probá con tres palabras y un número. | La contraseña es de las que prueba cualquiera (12345678, gerente123) | Elegir otra |
| Las contraseñas no coinciden. | Las dos no son iguales | Escribirlas de nuevo |
