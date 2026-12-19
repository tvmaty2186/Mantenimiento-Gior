# Avisos y Mis avisos

**Para qué sirve:** ver los avisos (campanita) y elegir cuáles recibir.
**Quién la ve:** todas las personas · **Cómo se llega:** campanita › **Mis avisos** (`/admin/avisos/configurar`)

## Qué hay en la pantalla
| Elemento (texto exacto) | Tipo | Qué hace | Cuándo no aparece / está deshabilitado |
|---|---|---|---|
| Mis avisos | Botón (en Avisos) | Abre la configuración | — |
| Grupos: Mis tareas, Herramientas y entregas (suma Me entregaron algo y tengo que confirmarlo, Me asignan o prestan una herramienta, Un préstamo mío está por vencer, Un préstamo mío venció, Me piden una auditoría de herramientas, Mi auditoría de herramientas está por vencer, Otro técnico dice que me prestó una herramienta, Revisaron mi auditoría de herramientas), Mis tickets, Mi local y sus técnicos, Gestión de tareas, Solicitudes (Cambia el estado de mi solicitud, Hay una solicitud para aprobar, Hay una solicitud para preparar, Hay una solicitud para comprar), Pañol y stock (suma El técnico dice que no recibió una entrega, Un técnico no devolvió un préstamo, Un técnico respondió una auditoría), Documentos | Grupos de casillas | Cada casilla prende o apaga un tipo de aviso | Solo aparecen los grupos que corresponden a tus permisos |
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
- Qué recibe cada perfil: ver doc 07 § 9.
