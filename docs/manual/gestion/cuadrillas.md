# Cuadrillas

**Para qué sirve:** ver y armar qué técnicos trabajan juntos cada día. Lo que carga uno en su informe diario queda para toda la cuadrilla (ADR 154).
**Quién la ve:** permiso `cuadrillas.gestionar` (Administrador y Coordinador: todos los técnicos; Supervisor regional: sus técnicos a cargo) ·
**Cómo se llega:** Personal › Técnicos › **Cuadrillas** (`/admin/tecnicos/cuadrillas`). El supervisor regional: Personal › **Cuadrillas**, o su botón en Inicio.

Ayuda: "Quién trabaja con quién. Lo que carga uno en el informe diario queda para toda la cuadrilla."

## Qué hay en la pantalla
| Elemento (texto exacto) | Tipo | Qué hace | Cuándo no aparece |
|---|---|---|---|
| "Hoy, jueves, 24/12/2026" | Título | El día que se está viendo (de entrada, hoy) | — |
| **Día anterior** / **Día siguiente** / **Hoy** | Botones | Cambian el día. Se puede ir hasta 31 días adelante, para dejar armado el día siguiente | **Hoy** solo en otro día |
| **Ir a otro día** y **Ver día** | Campo de fecha (dd/mm/aaaa) y botón | Abre ese día | — |
| **Armar cuadrilla** | Botón principal | Abre la ventana para elegir quiénes van | En días que ya pasaron (son solo para mirar) |
| Tarjeta **Cuadrilla N** | Tarjeta con color | Una por cuadrilla: número, "La armó … a las hh:mm" y sus técnicos | Sin cuadrillas: "No hay cuadrillas armadas para este día." |
| **Confirmó** (verde) "desde las hh:mm" / **Falta confirmar** (amarillo) | Estado de cada técnico | Si ya confirmó en la app y desde cuándo está | — |
| ⋮ ("Acciones de cuadrilla: …") o **clic derecho** | Menú del técnico | **Armar otra cuadrilla**, **Mover a** (la lista de las otras cuadrillas con sus nombres) y **Sacar de la cuadrilla** | Técnicos que no tenés a cargo |
| "Kangoo 1 · Lo tiene Tomás Técnico" | Texto | El vehículo que tiene alguno de la cuadrilla (ADR 156) | Sin vehículo |
| **Elegir vehículo** / **Cambiar vehículo** | Botón | Abre la ventana del vehículo (ver `cuadrillas-en-vivo.md`). También está en el menú ⋮ de quien anda solo | Días que ya pasaron |
| **Sumar a alguien** | Botón | Abre la ventana "Sumar a Cuadrilla N" | Días que ya pasaron |
| **Terminar** | Botón | Termina la cuadrilla: todos quedan solos | Si hay técnicos que no tenés a cargo |
| **Sin cuadrilla (N)** | Lista | Los técnicos sueltos. Su menú tiene **Armar cuadrilla** y **Sumar a** | Días que ya pasaron |
| **Terminadas** | Lista | Las que ya terminaron ese día, con el horario de cada uno | Sin terminadas |

En la computadora también se puede **arrastrar** a un técnico: a otra tarjeta para moverlo ("Soltá acá para sumarlo") o a **Sin cuadrilla** para sacarlo ("Soltá acá para sacarlo de su cuadrilla").

### Ventana "Armar cuadrilla" / "Sumar a Cuadrilla N"
| Elemento | Tipo | Qué hace |
|---|---|---|
| Lista de técnicos | Casillas | Se tildan los que van. Si uno ya está en otra dice "Está en la Cuadrilla N" |
| Buscar compañero | Campo | Busca por nombre (con más de 8 técnicos) |
| **Armar cuadrilla** / **Sumar** | Botón | Guarda. Para armar hacen falta dos ("Elegí al menos dos técnicos.") |

## Acciones
### Armar una cuadrilla
1. Tocá **Armar cuadrilla**.
2. Tildá a los técnicos (ejemplo: `Tomás Técnico` y `Tamara Técnica`).
3. Tocá **Armar cuadrilla**.
**Resultado:** "Cuadrilla armada. Les llegó el aviso para confirmar." Si alguno estaba en otra, sale de esa. Si alguno tiene
franco, vacaciones o licencia ese día, la arma igual y avisa: "Ojo, ese día no trabajan: Tomás Técnico (vacaciones)."
**Captura:** `gestion/cuadrillas/armar`

### Dejar armada la de mañana
1. Tocá **Día siguiente**.
2. Armala igual que hoy. A los técnicos les aparece en la app con la fecha.
**Captura:** `gestion/cuadrillas/manana`

### Mover o sacar a un técnico
1. Hacé clic derecho en su nombre (o tocá ⋮).
2. Elegí la cuadrilla en **Mover a**, o **Sacar de la cuadrilla**.
**Resultado:** "Listo. La cuadrilla quedó actualizada." Si queda uno solo, la cuadrilla termina.
**Captura:** `gestion/cuadrillas/mover`

### Armarla desde la tabla de Técnicos
1. En **Técnicos**, tildá dos o más.
2. Tocá **Armar cuadrilla (2)**.
**Captura:** `gestion/cuadrillas/desde-tecnicos`

## Avisos
Al técnico le llega un aviso cuando lo suman, lo mueven o lo sacan. A quien gestiona, cuando un técnico cambia de cuadrilla o sale por su cuenta ("Un técnico cambia o sale de una cuadrilla" en Mis avisos).

## Datos demo
Hoy: Cuadrilla 1 con Tomás (confirmó) y Tamara (falta confirmar), armada por Carlos Coordinador. Ayer: Cuadrilla 1 de Tomás y Tamara, con una tarea compartida en el Taller central.
