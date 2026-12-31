# Avisos y Mis avisos

**Para qué sirve:** ver los avisos (campanita) y elegir cuáles recibir.
**Quién la ve:** todas las personas · **Cómo se llega:** campanita › **Mis avisos** (`/admin/avisos/configurar`)

## Qué hay en la pantalla
| Elemento (texto exacto) | Tipo | Qué hace | Cuándo no aparece / está deshabilitado |
|---|---|---|---|
| Tarjeta de aviso | Tarjeta (en Avisos) | Círculo de color con dibujo por tipo (rojo urgente o vencido, azul trabajo nuevo, verde listo, amarillo espera tu respuesta o falta algo, gris para enterarte). Arriba, en negrita, qué pasó ("Para asignar: Pileta tapada", "Ticket nuevo: …", "Para validar: …"); abajo dónde y cuándo; el código chico al final; la hora chica a la derecha. Sin leer: blanca con sombra y punto de color; leída: gris. Lo urgente sin leer va arriba y en rojo (ADR 182) | — |
| Hoy · Ayer · Esta semana · Antes (y Urgente) | Títulos | Agrupan los avisos por día. **Urgente** junta lo urgente sin leer de días anteriores | Si no hay avisos de ese día |
| Asignar · Validar · Ver OT · Ver ticket · Ver pedido · Ver entrega · Ver herramienta · Ver vehículo · Ver en el mapa · Ver documento · Ver turnos · Ver stock · Ver | Botón (en la tarjeta) | Abre lo que avisa y lo marca leído | Si el aviso no lleva a ninguna pantalla |
| Estás al día | Mensaje | "No hay nada que hacer. Te avisamos acá cuando llegue algo." (o "No hay novedades. Te contamos acá lo que pase." en Para enterarte) | Si hay avisos |
| Para hacer (n) · Para enterarte (n) | Solapas (en Avisos) | **Para hacer**: lo que espera algo tuyo. **Para enterarte**: llegadas, salidas y novedades. El número es lo que falta leer; **Marcar todo leído** vale para la solapa que estás viendo | En el portal del encargado |
| Mis avisos | Botón (en Avisos) | Abre la configuración | — |
| **Avisos en esta PC o celular** con **Activar avisos** | Tarjeta chica (al pie de Avisos) | Hace que los avisos lleguen a este navegador aunque el panel esté cerrado (ADR 145). Prendidos dice "Los avisos llegan a este navegador, aunque no tengas el panel abierto."; apagados, "Activalos para enterarte al momento, aunque el panel esté cerrado." | Navegador que no puede recibir avisos: "Este navegador no recibe avisos." con el enlace **Cómo recibir avisos en el celular**; en iPhone: "En iPhone, primero agregá el panel a la pantalla de inicio y abrilo desde ahí." |
| Grupos: Mis tareas (suma Publican o cambian mis turnos), Herramientas y entregas (suma Me entregaron algo y tengo que confirmarlo, Me dan una herramienta y tengo que confirmarla, Un préstamo mío está por vencer, Un préstamo mío venció, No me dan más días para una herramienta, Me piden una auditoría de herramientas, Mi auditoría de herramientas está por vencer, Otro técnico dice que me prestó una herramienta, Revisaron mi auditoría de herramientas), Mis tickets, Mi local y sus técnicos, Gestión de tareas (suma Un técnico llegó a un local, Un técnico se fue de un local, Un técnico dejó de mandar su ubicación), Solicitudes (Hay novedades de mi pedido, Mi pedido está listo para retirar, Hay un pedido para aprobar, Hay un pedido para entregar, Hay un pedido para comprar), Pañol y stock (suma El técnico dice que no recibió una entrega, Un técnico no devolvió un préstamo, Un técnico pide más días para una herramienta, Un técnico respondió una auditoría), Documentos | Grupos de casillas | Cada grupo es una tarjeta con su dibujo; cada casilla prende o apaga un tipo de aviso y **se guarda sola** | Solo aparecen los grupos de tu rol: **Mis tareas** y **Herramientas y entregas** solo a quien trabaja en la calle (técnicos y coordinación regional, ADR 182) |
| Todos los de este grupo | Casilla | Prende o apaga todo el grupo | Grupos con un solo aviso que se puede apagar |
| Guardando… · Guardado | Mensaje (arriba) | Dice que el cambio se guardó. Si falla: "No se guardó. Probá de nuevo." | Antes de tocar algo dice "Cada cambio se guarda solo." |

## Acciones
### Elegir qué avisos recibir
1. En **Avisos**, tocá **Mis avisos**.
2. Marcá o desmarcá cada aviso (o **Todos los de este grupo**).
**Resultado:** arriba dice "Guardando…" y enseguida "Guardado". No hay botón Guardar.
**Captura:** `gestion/avisos/mis-avisos`

## Estados y reglas
- **Me asignan una OT**, **Me asignan una urgencia** y **Un técnico no confirmó una OT asignada** no se pueden apagar: aparecen marcados y grises con "Siempre activo: no se puede apagar." (ADR 130). En el celular suenan como alarma.
- Si un técnico no confirma una OT asignada en 5 minutos (o no tiene la app con avisos), a quien asigna técnicos en ese local le llega "(Técnico) no confirmó: (trabajo)" con "Llamalo." y el código al final.
- Por defecto todos vienen prendidos, salvo "Mi local y sus técnicos" para quien ve toda la empresa (gerencia): vienen apagados y se pueden prender.
- Nunca te avisamos de algo que hiciste vos.
- Los títulos dicen qué pasó, sin códigos al principio (ADR 182): "Ticket nuevo: (qué)", "Para asignar: (trabajo)", "Para validar: (trabajo)", "Vencida: (trabajo)", "Mensaje nuevo: (pedido)". El código (OT-…, TK-…, SOL-…) va al final, chico.
- **Llegadas y salidas de técnicos** (ADR 145), para quien ve la ubicación de los técnicos (Gerente y Jefe de área): "Nahuel llegó a Kentucky Abasto" – "Llegó a las 10:05."; "Nahuel se fue de Kentucky Abasto" – "Se fue a las 11:20, después de 1 h 15 min."; "Nahuel dejó de mandar su ubicación" – "La última vez estaba en (local), a las hh:mm. Puede tener el celular apagado o sin batería.". Al tocarlo abre el informe diario de ese técnico. Se apagan en **Mis avisos** › Gestión de tareas.
- Qué recibe cada perfil: ver doc 07 § 9.
