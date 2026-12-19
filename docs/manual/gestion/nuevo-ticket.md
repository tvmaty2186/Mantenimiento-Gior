# Nuevo ticket

**Para qué sirve:** que el local (o la administración) avise de un problema.
**Quién la ve:** permiso `tickets.crear` (encargados de local y gestión) · **Cómo se llega:** Operación › Tickets ›
**Nuevo ticket** (`/admin/tickets/nuevo`), o desde la ficha de un equipo.

## Qué hay en la pantalla
| Elemento (texto exacto) | Tipo | Qué hace | Cuándo no aparece / está deshabilitado |
|---|---|---|---|
| Local | Lista desplegable (una opción) con Buscar | Elige el local (si tenés uno solo, ya viene elegido) | — |
| Equipo (opcional) | Lista desplegable (una opción) | **Solo los equipos del local elegido**; la ✕ al lado del campo (o tocarlo otra vez) lo quita | Deshabilitada hasta elegir el local |
| + Nuevo equipo | Última opción de Equipo | Abre "Nuevo equipo" con el local del ticket; **Guardar y volver** regresa con lo cargado y el equipo elegido | Sin permiso `equipos.crear` (los encargados no lo tienen) |
| Qué pasa · Descripción | Campos | El problema | — |
| Especialidad que necesitás (opcional) | Lista desplegable (una opción) | Qué tipo de técnico hace falta | — |
| + Nueva especialidad | Última opción de la lista | Ventana para crearla; queda elegida | Sin permiso `configuracion.administrar` |
| Cuándo se atiende · Prioridad | Listas | Cuándo se atiende: Programada o Inmediata (va a quien está de turno o de guardia). Prioridad: qué tan grave es | — |
| Enviar ticket | Botón principal | Envía el ticket | — |

En la ficha del ticket, al clasificarlo, **Especialidad** es la misma lista desplegable.

## Acciones
### Enviar un ticket
1. Revisá el **Local** y, si es de un equipo, tocá **Equipo (opcional)** y elegilo.
2. Completá **Qué pasa** y, si sabés, **Especialidad que necesitás**.
3. Tocá **Enviar ticket**.
**Resultado:** "El ticket se envió."
**Captura:** `gestion/tickets/nuevo`

### Crear la OT desde el ticket
Quién: gestión con permiso `ordenes.crear`, con el ticket abierto o en revisión.
1. En la ficha del ticket, en **Gestión del ticket**, tocá **Crear OT**.
2. Se abre un formulario corto: **Técnicos (opcional)** (los sugeridos primero; el primero queda como principal) y **Programada para (opcional)**. Si todavía no sabés, dejalos vacíos.
3. Tocá **Crear OT** (o **Volver** para no crearla).
**Resultado:** se abre la OT con el técnico y la fecha elegidos y "La OT se creó.". Si no se pudo asignar, avisa y lo elegís en la OT.

En el mismo formulario se pueden **sumar otros tickets del local** o mandar el ticket a una OT que ya existe: ver `tickets-en-una-ot.md`.

## Datos demo
`encargado@demo.gior` (solo Palermo Soho): el local ya viene elegido; no ve "+ Nuevo equipo".

## + Nuevo … en las listas

En "Local", al final de la lista está **+ Nuevo …** para crear lo que falta sin salir: ver [Inicio › Crear lo que falta desde una lista](inicio.md#crear-lo-que-falta-desde-una-lista-nuevo-). Lo nuevo queda elegido.
