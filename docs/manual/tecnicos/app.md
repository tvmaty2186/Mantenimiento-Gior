# App Gior Técnicos (celular)

**Para qué sirve:** ver las OTs que tenés asignadas y moverlas (iniciar, pausar, finalizar) desde el celular.
**Quién la ve:** técnicos (permiso `ordenes.ejecutar` para mover las OTs) · **Cómo se llega:** abrí la app
"Gior Técnicos" en el celular.

## Qué hay en la pantalla
### Ingresar al sistema
| Elemento (texto exacto) | Tipo | Qué hace | Cuándo no aparece / está deshabilitado |
|---|---|---|---|
| Email | Campo | Tu email de usuario | – |
| Contraseña | Campo | Tu contraseña | – |
| Mostrar contraseña / Ocultar contraseña | Botón (ojo) | Muestra u oculta lo que escribiste en Contraseña | – |
| Ingresar | Botón | Entra a la app | Deshabilitado si la app no está configurada |

### Elegí la empresa
| Elemento (texto exacto) | Tipo | Qué hace | Cuándo no aparece |
|---|---|---|---|
| Un botón por empresa | Botón | Entra a esa empresa (la app la recuerda) | Si tenés una sola empresa, no aparece la pantalla |
| Probar de nuevo | Botón | Vuelve a cargar las empresas | Solo si hubo un error |
| Salir | Botón | Cierra la sesión | – |

### Términos de uso
| Elemento (texto exacto) | Tipo | Qué hace |
|---|---|---|
| Aviso "Para usar la app tenés que leer y aceptar estos términos. Queda registrado con fecha y hora." | Aviso | Explica la pantalla |
| Versión: dd/mm/aaaa | Texto | Fecha de la versión de los términos |
| Para qué es esta app · Ubicación · Fotos, firmas y registros · Tus datos | Secciones | Texto de los términos |
| Acepto | Botón | Registra tu aceptación (fecha y hora del servidor, celular) y entra a Mis OTs |
| Salir | Botón | Cierra la sesión sin aceptar |

### Mis OTs
| Elemento (texto exacto) | Tipo | Qué hace | Cuándo aparece |
|---|---|---|---|
| Tarjeta de OT | Botón | Muestra código (OT-000123), título, local, estado, prioridad y fecha. Al tocarla abre el detalle | Una por OT asignada a vos en Asignada, En curso, Pausada o Devuelta |
| Tirar hacia abajo | Gesto | Actualiza la lista | Siempre |
| Probar de nuevo | Botón | Vuelve a cargar | Solo si hubo un error |
| Cambiar empresa | Botón | Vuelve a "Elegí la empresa" | Si tenés más de una empresa |
| Salir | Botón | Cierra la sesión | Siempre |

### Detalle de la OT
| Elemento (texto exacto) | Tipo | Qué hace | Cuándo aparece |
|---|---|---|---|
| Título, estado y prioridad | Texto e insignias | Datos de la OT (el código va arriba) | Siempre |
| Local · Programada para · Descripción · Equipos · Formularios | Datos | Lo que hay que hacer | Si la OT los tiene |
| "Los formularios de la OT todavía se completan desde el panel." | Ayuda | Por ahora los formularios no se completan en la app | Si la OT tiene formularios |
| Iniciar | Botón | Pasa la OT a En curso | OT Asignada |
| Seguir con la OT | Botón | Vuelve a En curso | OT Pausada o Devuelta |
| Finalizar | Botón | Pasa la OT a Finalizada | OT En curso |
| Pausar | Botón | Pide el motivo | OT En curso |
| Por qué la pausás · Confirmar · Volver | Campo y botones | Escribís el motivo y confirmás la pausa, o volvés sin pausar | Después de tocar Pausar |

## Acciones
### Entrar por primera vez
1. Abrí **Gior Técnicos**.
2. Escribí **Email** y **Contraseña** (con el ojo podés ver lo que escribiste).
3. Tocá **Ingresar**.
4. Si tenés más de una empresa, tocá la tuya.
5. Leé los términos y tocá **Acepto**.
**Resultado:** ves **Mis OTs**. La aceptación queda registrada; no se vuelve a pedir hasta que cambien los términos.
**Captura:** `tecnicos/app/ingresar`, `tecnicos/app/terminos`

### Empezar una OT
1. En **Mis OTs**, tocá la OT.
2. Tocá **Iniciar**.
**Resultado:** aviso "Empezaste la OT." y el estado pasa a **En curso**.
**Captura:** `tecnicos/app/iniciar`

### Pausar una OT
1. En la OT en curso, tocá **Pausar**.
2. Escribí **Por qué la pausás** (por ejemplo: falta un repuesto).
3. Tocá **Confirmar**.
**Resultado:** aviso "Pausaste la OT." y el estado pasa a **Pausada**. Para retomarla tocá **Seguir con la OT**.
**Captura:** `tecnicos/app/pausar`

### Finalizar una OT
1. En la OT en curso, tocá **Finalizar**.
**Resultado:** aviso "Finalizaste la OT."; la OT sale de Mis OTs y queda para que la valide el coordinador.
**Captura:** `tecnicos/app/finalizar`

## Estados y reglas
- Solo ves las OTs asignadas a vos. La base de datos controla qué podés ver y hacer, igual que en el panel.
- Asignada → En curso → (Pausada ↔ En curso) → Finalizada. Si el coordinador la devuelve, aparece Devuelta y la seguís.
- Para finalizar, los formularios de la OT tienen que estar enviados (por ahora desde el panel).

## Errores y mensajes
| Mensaje (texto exacto) | Por qué aparece | Qué hacer |
|---|---|---|
| Email o contraseña incorrectos. Revisalos y probá de nuevo. | Datos mal escritos o vacíos | Revisalos (usá el ojo) |
| No pudimos conectarnos. Revisá la señal y probá de nuevo. | Sin internet | Buscá señal y tocá Probar de nuevo o tirá hacia abajo |
| Tu usuario no tiene acceso a ninguna empresa activa. | No tenés empresa asignada | Avisale a administración |
| La app no está configurada. Avisale a administración. | La app se compiló sin los datos de conexión | Avisale a administración |
| Contá por qué la pausás (por ejemplo: falta un repuesto). Mínimo 3 letras. | Motivo vacío o muy corto | Escribí el motivo |
| No tenés OTs abiertas asignadas. | No hay OTs para vos | Nada: cuando te asignen una, aparece |
| Completá y enviá los formularios de la OT antes de finalizarla. | Hay formularios sin enviar | Completalos en el panel y volvé a tocar Finalizar |
