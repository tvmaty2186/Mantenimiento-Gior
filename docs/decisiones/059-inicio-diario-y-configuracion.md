# ADR 059 – Inicio con lo de todos los días; lo que se arma una vez, en Configuración

**Fecha:** 2026-12-06 · **Estado:** aceptada (pedido del dueño). Reemplaza el orden de Inicio del ADR 057
(el orden del menú de arriba se mantiene).

## Contexto
Inicio tenía 28 botones que mezclaban el trabajo diario con lo que se configura una vez. Con las listas
desplegables del ADR 058, especialidades, sitios y otros datos auxiliares se crean "de pasada" desde las mismas
planillas, así que ya no hace falta tenerlos a mano.

## Decisión
- **Inicio (14 botones + Configuración)**, primero lo que se mira y después el trabajo, los lugares, las personas
  y los materiales: Tablero › Tickets › Órdenes de trabajo › Agenda › Preventivos › Locales › Equipos › Documentos ›
  Técnicos › Seguimiento GPS › Stock › Herramientas › Entregas › Solicitudes › **Configuración**
  (`ORDEN_INICIO` y `appsInicio` en `componentes/menu.ts`).
- **Configuración** (`/admin/configuracion`), con títulos por grupo (`GRUPOS_CONFIGURACION`):
  Empresa (Empresas, Mi empresa, Marca) · Personas (Usuarios, Roles y permisos, Especialidades) ·
  Lugares y datos (Sitios, Importar) · Trabajo (Formularios, Despacho) · Control (Historial).
  El botón aparece si el usuario ve al menos una de esas pantallas; cada grupo muestra solo lo permitido.
- **Adentro de su pantalla madre:** Reportes (botón en Tablero), Turnos (botón en Técnicos), Auditorías (botón en
  Herramientas). Especialidades también sigue en Técnicos.
- Cada ítem de `MENU` dice dónde va con `inicio?: 'configuracion' | 'adentro'`. **El menú de arriba no cambia:**
  todo sigue a un clic. La grilla de íconos es un solo componente (`componentes/GrillaApps.tsx`) para Inicio y
  Configuración.

**Ajustes tras la revisión de diseño:** Inicio usa el mismo encabezado que el resto (título y saludo a la izquierda);
la grilla tiene al menos 2 columnas también en celular con letra grande; en Configuración los grupos van uno al lado
del otro (botones de ancho fijo, `GrillaApps fila`) con el título del grupo subrayado.

**Ajustes tras la revisión de UX (docs/revisiones/2026-12-06-ux-inicio-y-listas.md):** lo de "adentro" aparece
suelto en Inicio si el usuario no puede entrar a la pantalla madre (el técnico ve Turnos y guardias); si de
Configuración ve una sola pantalla, va directo en Inicio; el botón dentro de Técnicos se llama igual que la pantalla
("Turnos y guardias"); el grupo Configuración del menú de arriba queda marcado en la pantalla Configuración; en Nueva
OT el campo se llama "Especialidad" (como su "+ Nueva especialidad").

**Ajustes tras la prueba con usuario inexperto (docs/revisiones/2026-12-06-usuario-inexperto.md):** Reportes suma
"Este mes", "Mes pasado" y "Últimos 30 días" y avisa si una fecha llega mal escrita (`leerPeriodo().invalida`,
`atajosPeriodo()` en `lib/periodo.ts`); Técnicos suma "Sumar persona" y la ficha del local "Sumar encargado" (invitar con
rol y local elegidos); Solicitudes muestra "En stock: N" a quien ve el stock; en Auditorías una herramienta
Perdida no dice cómo está y el aviso de revisión queda en su tarjeta; "Atención" pasa a "Cuándo se atiende" (no se confunde con Urgencia o Prioridad) y la sección
"Entregar" de la herramienta a "Prestar o asignar"; el mapa de Seguimiento tiene la leyenda arriba
y el tipo de cada lugar al pasar el mouse; Cargar turno sugiere a los técnicos primero
y, si el horario se pisa, dice con qué turno. El menú de arriba usa el mismo orden (`armarMenu` en `componentes/menu.ts`): Operación, Activos,
Personal, Materiales (nuevo: Stock, Herramientas, Auditorías, Entregas, Solicitudes) y Configuración, que empieza
con "Ver todo" (la pantalla). En Nueva OT, Equipos va al lado de Local. Queda pendiente: el formato de los campos de fecha lo pone el idioma
del navegador (es el control nativo; en uno en inglés se ve mm/dd).

## Consecuencias
- (+) De 28 a 15 botones para el administrador; el encargado ve 4 o 5.
- (+) Nada desaparece: menú de arriba, Configuración y botones dentro de cada pantalla.
- (−) Lo de configuración queda a un clic más desde Inicio (a propósito: se usa poco).
- Controles: `e2e/inicio.spec.ts` (orden, grupos, botones adentro, encargado) y `e2e/diseno.spec.ts` (Configuración).
