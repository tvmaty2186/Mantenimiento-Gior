# ADR 128 – Portal de los locales con inicio de botones: pedidos, técnicos, equipos y visitas

**Cambiada por ADR 157:** a los técnicos en turno se les puede escribir por WhatsApp.

**Fecha:** 2026-12-19 · **Estado:** aceptada (pedido del dueño: "está horrible y casi sin funcionalidad"; quiere un
inicio con botones: técnicos asignados y quién está disponible, referente técnico, mis equipos y panel de tickets,
web y cómodo en el celular). Completa los ADR 068 y 125.

## Decisión
1. **Inicio con botones** (`/local`), como la app de técnicos (ADR 121): saludo, el local (logo de la marca, nombre y
   dirección), **Reportar un problema** grande, aviso **Firmar ahora** si hay trabajos para firmar y un botón por
   función con una línea de detalle y burbuja roja con lo pendiente: **Pedidos**, **Técnicos**, **Mis equipos**,
   **Próximas visitas**, **Avisos** y **Mi legajo**. Dos por fila en el celular, tres en pantallas grandes.
2. **Un local por vez.** Quien tiene varios (supervisores regionales) ve **Cambiar local** y elige en `/local/elegir`
   (con buscador). La elección queda en la cookie `gior_local_portal` (solo un local suyo y activo; si no, el primero por
   nombre). Pedidos, Terminados, Técnicos, Equipos, Visitas y Reportar un problema usan ese local.
3. **Pedidos** (`/local/pedidos`): pestañas **Abiertos** y **Para firmar**, Reportar un problema y los 3 últimos
   terminados con **Ver todos** (Terminados, ADR 125).
4. **Técnicos** (`/local/tecnicos`): arriba el **Referente técnico** (personal del local con rol Supervisor regional,
   o un rol copiado de esa plantilla) con **Llamar** y **WhatsApp**; abajo los **Técnicos del local** (asignados en su
   ficha de técnico) con especialidades y cómo están hoy: **En tu local** (con la hora de llegada), **En otro local**,
   **Trabajando** (OT en curso), **Disponible** (turno de hoy), **De guardia**, **Franco**, **No disponible**
   (vacaciones o licencia, sin decir el motivo) o **Sin turno hoy**. Sale de `public.tecnicos_del_local(local)`.
   - **Privacidad:** el teléfono es solo del referente (es a quien llama el local); de los técnicos, nunca. Nunca el
     nombre de una ausencia (Enfermedad, Falta...): eso no es del local.
5. **Mis equipos** (`/local/equipos`): los que tienen problemas primero, buscador y filtro **Con problemas**; la ficha
   (`/local/equipos/<id>`) muestra los datos, **Pedidos de este equipo** y **Reportar un problema** con el equipo elegido.
   Usa el permiso `equipos.ver` que el encargado ya tenía.
6. **Próximas visitas** (`/local/visitas`): lo que se está haciendo ahora y las OT del local programadas para los
   próximos 31 días, agrupadas por día, con tipo (Mantenimiento preventivo o Arreglo), hora y técnicos. Sale de
   `public.proximas_visitas_local(local)`. El encargado sigue sin ver las OT en sí.

Las dos funciones son `security definer` con `search_path = ''`, de solo lectura y piden `locales.ver` sobre ese local
(`privado.tiene_permiso`). Migración `20261219000900_portal_locales.sql`; prueba pgTAP `072_portal_locales.sql`
(quién ve qué, teléfono solo del referente, ausencia sin motivo, otra empresa y sin sesión no ven nada). Sin tablas
nuevas ni permisos nuevos.

## Alternativas descartadas
- Dar al encargado `tecnicos.ver`, `turnos.ver` y `ordenes.ver`: vería datos que no son del local (turnos con motivo,
  OT de otros locales con su alcance, teléfonos). Las funciones devuelven solo lo justo.
- Mostrar todos los locales juntos para el supervisor: con 66 locales, las pantallas quedan ilegibles en el celular.

## Consecuencias
- (+) El local ve en un vistazo qué tiene pendiente, quién está y a quién llamar.
- (−) Una consulta más por pantalla para técnicos y visitas.
- (−) El referente se reconoce por el nombre del rol (Supervisor regional) o su plantilla: si se renombra el rol sin
  plantilla, el local deja de ver al referente.
- Manual: `docs/manual/encargados/portal.md`. Rehacer el video del portal.
