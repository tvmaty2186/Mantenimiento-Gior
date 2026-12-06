# ADR 058 – Listas desplegables: filtradas, con "+ Crear …" y Sugeridos / Otros

**Fecha:** 2026-12-06 · **Estado:** aceptada (pedido del dueño). Primera entrega (piloto): especialidades del técnico
y asignación de técnicos en la OT.

## Contexto
Para cargar un técnico con una especialidad que no existía había que salir de su ficha, ir a Configuración ›
Especialidades, crearla y volver. Lo mismo pasa con equipos, locales, formularios, etc. Además, varias listas
muestran todo (por ejemplo, todos los técnicos al asignar una OT) en vez de lo que corresponde a lo que se está
cargando. El dueño pidió: listas que tengan que ver con lo que se está cargando, crear lo que falta desde la misma
lista, y que si hace falta elegir "otra cosa" (un técnico sin la especialidad porque el que la tiene no está) se pueda.

## Decisión
**Regla para toda lista que se elige en una planilla del panel:**
1. **Se filtra por lo que ya se eligió** en esa planilla. Dos tipos de filtro:
   - **Estricto**: solo se ve lo que corresponde, cuando otra cosa sería un error (equipos del local elegido).
   - **Sugerido**: primero "Sugeridos" (cumplen todo) y abajo "Otros", **con el motivo a la vista** en una segunda
     línea chica y gris (ej.: "Sin especialidad Gas · No está de turno · 2 OT abiertas"). Elegir de "Otros" no
     pide confirmación ni justificación.
2. **Buscador** arriba (sin tildes ni mayúsculas, palabras en cualquier orden) y, cuando corresponde,
   **opción múltiple**: lo elegido queda a la vista como etiquetas con ✕ para quitar.
3. **"+ Crear …" al final de la lista**, solo si el usuario tiene permiso para crear eso:
   - dato simple (solo nombre): **ventana encima** (`Ventana`, `<dialog>` nativo); al guardar, lo nuevo queda elegido;
   - dato con ficha completa (equipo, local, técnico…): planilla completa con **"Guardar y volver"** (próximas
     entregas), sin perder lo cargado y heredando lo ya elegido (ej.: el equipo nuevo viene con el local de la OT).
4. Cada lista sigue teniendo su **acceso directo** para cargar sin estar armando otra cosa
   (ej.: botón "Especialidades" en Técnicos).

**Componente:** `Desplegable` en `packages/ui` (lógica pura en `desplegable/logica.ts`, con pruebas). La lista abierta
es una capa flotante (`data-flotante`): no empuja el diseño; se abre hacia arriba si abajo no entra; los nombres y
motivos pueden ocupar 2 líneas dentro de la lista (doc 11 §4.2); el valor elegido termina en "…" si no entra.

**Primera entrega:**
- Ficha del técnico: Especialidades y Locales donde trabaja pasan de casillas a desplegables múltiples; "+ Nueva
  especialidad" abre la ventana y la deja elegida. `crearArea` devuelve el id de la nueva.
- Técnicos: botón "Especialidades" (acceso directo, con `configuracion.administrar`).
- OT › Técnicos asignados: desplegable con Sugeridos / Otros (`sugerirTecnicos`): sugerido = tiene la especialidad
  de la OT, atiende su local y está de turno en el momento de la OT (programada o ahora). El turno solo cuenta si la
  empresa carga turnos y el usuario puede verlos. Las OT abiertas se muestran para todos y ordenan (menos cargados
  primero), pero no sacan a nadie de Sugeridos.

**Segunda entrega (mismo día):** Nueva OT, Nuevo ticket y Nuevo plan preventivo.
- Local, Equipo(s), Área / Especialidad y Formulario(s) pasan al `Desplegable`. Equipos: filtro estricto por el local
  (al cambiar de local se sacan los elegidos). Formularios: Sugeridos / Otros según el tipo de equipo (ADR 051).
- "+ Nuevo local" y "+ Nuevo equipo" llevan a la planilla completa con `?volver=<planilla>?borrador=1`
  (`lib/volver.ts`: solo rutas internas `/admin/…`). Esa planilla muestra **"Guardar y volver"** y, al crear, redirige
  a la planilla de origen con `local=<id>` y `equipoNuevo=<id>`. Lo cargado se guarda antes de salir en
  `sessionStorage` (`componentes/borrador.ts`, se borra al leerlo) y se recupera al volver. El equipo nuevo viene con
  el local de la tarea.
- "+ Nueva especialidad" abre la ventana (`componentes/NuevaEspecialidad.tsx`, la misma de la ficha del técnico).
- En la edición de un plan y en "Plan en varios locales" no hay "+ Nuevo local/equipo" (los locales de "varios"
  siguen como casillas con "Todos los locales").

**Tercera entrega (mismo día):** el resto de las planillas.
- Documento: Local (opcional, vacío = "Toda la empresa") y Equipo (estricto por el local, "+ Nuevo equipo" con
  "Guardar y volver"; lo cargado se recupera con el hook `useBorrador`).
- Turno: Persona y Especialidad ("+ Nueva especialidad" en ventana).
- Entrega, movimiento de stock, herramientas (alta, cambiar de lugar, entregar) y solicitud: técnico, lugar o
  depósito, artículo y destino pasan al `Desplegable` (en la transferencia, el destino no muestra el origen).
- Usuario: Rol y Locales a cargo (múltiple). Deshabilitado sigue mandando lo elegido (campos ocultos del componente).
- Quedan como lista común (`Selector`) las listas cortas y fijas que no son "otra cosa" (tipo, categoría, estado,
  prioridad, urgencia, modalidad): no tienen nada que buscar ni crear.

**Ajustes tras la revisión de diseño (docs/revisiones/2026-12-06-diseno-inicio-y-listas.md):**
- La lista abierta mide el lugar real arriba y abajo del campo (restando las barras fijas, marcadas con
  `data-barra-fija`), se abre del lado con más lugar y se achica a ese lugar; si no entra de ningún lado, centra el
  campo primero. Control: `e2e/desplegables.spec.ts` (letra al 100 % y 150 %).
- En pantallas táctiles el buscador no toma el foco solo (no abre el teclado).
- Opción múltiple: el campo dice "Elegiste N"; los nombres, solo en las etiquetas. Opción única opcional: ✕ al lado
  del campo para vaciarla.
- Nueva OT suma la lista Técnicos (Sugeridos / Otros, con la especialidad, el local y la fecha programada que se
  van eligiendo); `crearOrden` asigna después de crear (el primero es el principal).
- Si nadie queda en Sugeridos, la lista lo avisa arriba ("Sugeridos: nadie cumple todo. Elegí de Otros.").
- Lo escrito en Buscar llega como nombre a "+ Nueva especialidad"; el buscador se anuncia "Buscar en <campo>"
  (toma la etiqueta del campo al abrir).
- Al volver con "Guardar y volver" desde un equipo nuevo, la planilla avisa "Guardaste el equipo y ya quedó elegido."
- "Dónde retira" (entregas) suma "+ Nuevo sitio" en una ventana (`FormularioSitio` con `enVentana`), sin salir.
- En Cargar turno, la lista Persona pone a los técnicos en Sugeridos.
- `Selector` usa la misma flecha que el desplegable (`select.selector-gior`, variable `--gior-flecha` por tema).

## Consecuencias
- (+) Se carga todo sin salir de la tarea; las pantallas de listas auxiliares podrán salir de Inicio (ADR 057).
- (+) Un solo control, igual en todo el panel, con su control de diseño con la lista abierta (`e2e/desplegables.spec.ts`).
- (−) El control de "encimados" (doc 11 §10) ignora lo que tapa una capa flotante abierta; lo de adentro se controla igual.
  El control de "aire" de los botones mide el texto recortado con "…" (dato largo, doc 11 §4.4) hasta donde se ve.
- Próximas entregas: técnicos sugeridos también en turnos; reordenar Inicio y Configuración (sacar de Inicio lo que
  ahora se carga "de pasada").
