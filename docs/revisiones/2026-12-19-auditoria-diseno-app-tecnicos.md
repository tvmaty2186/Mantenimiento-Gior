# Auditoría de diseño e interfaz – App de técnicos (19/12/2026)

Pedido del dueño: "hace una auditoría de diseño e interfaz de usuario, no me gusta. La pantalla de inicio quiero que
sea tipo launcher con botones por las distintas funciones disponibles para cada usuario, y en cada botón una
burbujita en rojo con la cantidad si tiene acciones pendientes… pensala hasta que quede muy bien y facilísima de usar."

Método: la app compilada para web con datos de prueba (técnico con 4 OT, avisos, entregas, préstamo vencido,
auditoría y pedidos), capturas de cada pantalla a 390 px, revisión contra el doc 11 (§1 principios, §4 reglas de
texto, §9.2 app de técnicos) y los permisos reales de cada rol en producción (25 técnicos, 3 supervisores
regionales, 2 coordinadores).

## 1. Hallazgos

| # | Pantalla | Problema | Gravedad |
|---|----------|----------|----------|
| 1 | Inicio | El inicio era la lista de OT: no había un lugar que mostrara todo lo que el técnico tiene que hacer. Las demás funciones estaban escondidas en el menú ☰. | Alta |
| 2 | Inicio | Lo pendiente fuera de las OT no se veía: entregas por confirmar, herramientas vencidas, pedidos para retirar y EPP a reponer solo se descubrían entrando a cada pantalla. Las auditorías aparecían como un aviso amarillo y un botón metidos arriba de la lista. | Alta |
| 3 | Turnos | El técnico tiene permiso para ver sus turnos (`turnos.ver` propio) y la planilla existe en el panel, pero la app no tenía pantalla de turnos. Además, con alcance "propio" la base no le dejaba leer las fichas (nombre y color del turno). | Alta |
| 4 | Locales | 17 técnicos tienen locales a cargo (96 asignaciones) y no los podían ver en la app con su dirección, horario y teléfono. | Media |
| 5 | Mis OT | Lista sin grupos: no se distinguía lo de hoy de lo de la semana. Solo la fecha (19/12/2026), sin hora. Todo blanco, sin jerarquía visual. | Media |
| 6 | Llegué a un local | Era un botón secundario más, siendo la acción principal del día (doc 11 §9.2: "Hoy muestra lo próximo con un botón grande"). | Media |
| 7 | General | Sin íconos en la navegación, todo texto; nombres poco claros ("A mi cargo", "Mi perfil" para la credencial). | Baja |
| 8 | Llegué a un local | En web (sin GPS) muestra un error; en el celular está bien. Sin cambios. | Info |

Lo que estaba bien y se mantiene: botones de 48 px y una línea, estados con texto y color (insignias), trabajo sin
señal con lo último guardado, Volver y campanita en todas las pantallas, ⋮ con actualizaciones y Salir.

## 2. Qué se hizo (ADR 121)

- **Inicio tipo launcher**: saludo con la fecha y el **turno de hoy** (punto del color de la ficha y horario),
  **Llegué a un local** grande (56 px) o la tarjeta verde con **Me fui**, la tarjeta **Lo que sigue** (la OT en curso o
  la próxima, con **Seguir con la OT**) y una grilla de 2 columnas con un botón por función: ícono, nombre, detalle
  ("4 abiertas", "Al día") y **burbuja roja** con la cantidad pendiente.
- **Qué ve cada uno** (por permisos, `public.mis_permisos`):

  | Botón | Burbuja roja = | Lo ve quien tiene |
  |-------|----------------|-------------------|
  | Mis OT | OT abiertas asignadas (con lo hecho sin señal) | `ordenes.ver` o `ordenes.ejecutar` |
  | Avisos | Avisos sin leer | Todos |
  | Herramientas y EPP | Entregas por confirmar + herramientas vencidas + ropa o EPP para reponer | `herramientas.ver` |
  | Auditorías | Auditorías para responder + préstamos por confirmar | `herramientas.ver` |
  | Mis pedidos | Pedidos para retirar | `solicitudes.ver` |
  | Pedir materiales | — | `solicitudes.crear` |
  | Mis turnos | — (el detalle dice el turno de hoy) | `turnos.ver` |
  | Mis locales | — (cada local muestra sus OT abiertas) | Quien tiene locales a cargo |
  | Mi credencial | — | Todos |

  Un técnico ve los 9. Un supervisor regional ve Mis OT, Avisos, Mis locales y Mi credencial.
- **Mis OT** agrupada: En curso, Para hoy (incluye atrasadas y sin fecha), Próximas y Pausadas; tarjeta con franja
  del color de la prioridad y "Hoy 13:00" / "Mañana 09:00" / "Mar 22/12 11:00".
- **Mis turnos**: calendario del mes (lunes primero) con la sigla y el color de cada día y la lista de hoy en adelante.
- **Mis locales**: dirección, horario, "1 OT tuya abierta", **Cómo llegar** y **Llamar**.
- **Base** (migración `20261219000700_inicio_app_tecnicos.sql`, prueba `070`): `public.resumen_app`,
  `public.mis_turnos` y `public.mis_locales`, siempre sobre la persona de la sesión.
- Sin paquetes nativos nuevos: llega por actualización EAS, sin APK.

## 3. Pendiente para otra vuelta

- Pantalla de OT (detalle) como pasos (doc 11 §9.2: Llegué → Formularios con progreso → Fotos → Firma → Me fui).
- Recorridas y tickets de mis locales en la app para supervisores regionales (hoy los hacen en el panel o en Mi local).
- Probar con 2 o 3 técnicos reales (doc 11 §11) y medir cuánto tardan en encontrar cada cosa.
