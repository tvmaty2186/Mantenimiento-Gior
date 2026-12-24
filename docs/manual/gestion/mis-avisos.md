# Avisos y Mis avisos

**Para qué sirve:** ver los avisos (campanita) y elegir cuáles recibir.
**Quién la ve:** todas las personas · **Cómo se llega:** campanita › **Mis avisos** (`/admin/avisos/configurar`)

## Qué hay en la pantalla
| Elemento (texto exacto) | Tipo | Qué hace | Cuándo no aparece / está deshabilitado |
|---|---|---|---|
| Para hacer (n) · Para enterarte (n) | Solapas (en Avisos) | **Para hacer**: lo que espera algo tuyo. **Para enterarte**: llegadas, salidas y novedades. El número es lo que falta leer; **Marcar todo leído** vale para la solapa que estás viendo | En el portal del encargado |
| Mis avisos | Botón (en Avisos) | Abre la configuración | — |
| **Avisos en esta PC o celular** con **Activar avisos** | Tarjeta (arriba de Avisos) | Hace que los avisos lleguen a este navegador aunque el panel esté cerrado (ADR 145). Prendidos dice "Los avisos llegan a este navegador, aunque no tengas el panel abierto."; apagados, "Activalos para enterarte al momento, aunque el panel esté cerrado." | Navegador que no puede recibir avisos: "Este navegador no puede recibir avisos."; en iPhone: "En iPhone, primero agregá el panel a la pantalla de inicio y abrilo desde ahí." |
| Grupos: Mis tareas (suma Publican o cambian mis turnos), Herramientas y entregas (suma Me entregaron algo y tengo que confirmarlo, Me dan una herramienta y tengo que confirmarla, Un préstamo mío está por vencer, Un préstamo mío venció, Me piden una auditoría de herramientas, Mi auditoría de herramientas está por vencer, Otro técnico dice que me prestó una herramienta, Revisaron mi auditoría de herramientas), Mis tickets, Mi local y sus técnicos, Gestión de tareas (suma Un técnico llegó a un local, Un técnico se fue de un local, Un técnico dejó de mandar su ubicación), Solicitudes (Cambia el estado de mi solicitud, Mi pedido está listo para retirar, Hay una solicitud para aprobar, Hay una solicitud para preparar, Hay una solicitud para comprar), Pañol y stock (suma El técnico dice que no recibió una entrega, Un técnico no devolvió un préstamo, Un técnico respondió una auditoría), Documentos | Grupos de casillas | Cada casilla prende o apaga un tipo de aviso | Solo aparecen los grupos que corresponden a tus permisos |
| Guardar | Botón | Guarda lo elegido | — |

## Acciones
### Elegir qué avisos recibir
1. En **Avisos**, tocá **Mis avisos**.
2. Marcá o desmarcá cada aviso.
3. Tocá **Guardar**.
**Resultado:** "Guardamos tus avisos."
**Captura:** `gestion/avisos/mis-avisos`

## Estados y reglas
- **Me asignan una OT**, **Me asignan una urgencia** y **Un técnico no confirmó una OT asignada** no se pueden apagar: aparecen marcados y grises con "Siempre activo: no se puede apagar." (ADR 130). En el celular suenan como alarma.
- Si un técnico no confirma una OT asignada en 5 minutos (o no tiene la app con avisos), a quien asigna técnicos en ese local le llega "(Técnico) no confirmó la OT-000077" con "Llamalo.".
- Por defecto todos vienen prendidos, salvo "Mi local y sus técnicos" para quien ve toda la empresa (gerencia): vienen apagados y se pueden prender.
- Nunca te avisamos de algo que hiciste vos.
- **Llegadas y salidas de técnicos** (ADR 145), para quien ve la ubicación de los técnicos (Administrador y Coordinador): "Nahuel llegó a Kentucky Abasto" – "Llegó a las 10:05."; "Nahuel se fue de Kentucky Abasto" – "Se fue a las 11:20, después de 1 h 15 min."; "Nahuel dejó de mandar su ubicación" – "La última vez estaba en (local), a las hh:mm. Puede tener el celular apagado o sin batería.". Al tocarlo abre el informe diario de ese técnico. Se apagan en **Mis avisos** › Gestión de tareas.
- Qué recibe cada perfil: ver doc 07 § 9.
