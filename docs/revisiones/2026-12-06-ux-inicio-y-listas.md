# Revisión de UX – Inicio, Configuración y listas desplegables (ADR 058 y 059)

**Fecha:** 2026-12-06 · **Revisor:** gerente de UX (Claude) · **Alcance:** panel web en modo demo
(`admin`, `coordinador`, `tecnico` y `encargado@demo.gior`), anchos 1440 y 390 px, con mouse y con teclado.
Capturas y guiones de la revisión: fuera del repo, en el espacio de trabajo de la sesión.

## Resumen
El cambio va en la dirección correcta. Inicio pasó de 28 a 15 botones y se lee de un vistazo. Configuración agrupa bien
lo que se arma una vez. El `Desplegable` es sólido: buscador, teclado, etiquetas con ✕, filtro estricto de equipos y
"Guardar y volver" con recuperación del borrador. Los problemas están en los bordes:
- el técnico no tiene cómo llegar a "Mis turnos" desde Inicio;
- el menú de arriba y las pantallas nuevas usan otro orden y otros nombres;
- faltan detalles de las listas: concordancia de género, cómo vaciar una opción opcional y el caso "nadie sugerido".

No hay nada que bloquee la entrega. Conviene corregir los hallazgos 1 a 4 antes de grabar los videos tutoriales.

## Hallazgos

### 1. El técnico no llega a sus turnos desde Inicio · **Alta**
- **Dónde:** `/admin` con `tecnico@demo.gior`; `/admin/turnos` ("Mis turnos").
- **Qué pasa:** Turnos quedó como botón dentro de Técnicos (ADR 059). Pero el técnico no puede entrar a Técnicos
  (`/admin/tecnicos` le da 404). Para él, "Mis turnos" solo se encuentra en el menú de arriba, en Personal › Turnos y
  guardias. En Inicio no hay ningún camino. Pasa algo parecido con Auditorías: el técnico tiene una auditoría
  pendiente de responder ("Sí, la tengo / No la tengo") y la única pista es un botón dentro de Herramientas.
- **Por qué importa:** "¿cuándo trabajo?" y "tengo que contestar una auditoría" son tareas personales y frecuentes del
  técnico. La regla "va adentro de su pantalla madre" falla cuando el usuario no tiene permiso para la pantalla madre.
- **Recomendación:** en `appsInicio`, si el usuario ve un ítem `inicio: 'adentro'` pero no ve su pantalla madre,
  mostrar ese ítem como botón propio. Para el técnico quedaría Turnos con el título "Mis turnos". Además, avisar la
  auditoría pendiente en Inicio o en la campana. Agregar el caso a `e2e/inicio.spec.ts`.

### 2. El técnico ve un botón "Configuración" que solo tiene Formularios · **Media**
- **Dónde:** `/admin` y `/admin/configuracion` con `tecnico@demo.gior`.
- **Qué pasa:** con `formularios.ver` le aparece Configuración. Adentro hay un solo grupo, Trabajo, con un solo botón,
  Formularios, que además es de consulta. El coordinador ve dos botones sueltos: Usuarios y Formularios.
- **Por qué importa:** "Configuración" le dice al técnico que puede cambiar cosas del sistema, y no es así. Además,
  entrar para encontrar un solo botón es un clic de más.
- **Recomendación:** mostrar el botón Configuración solo si hay al menos un ítem que el usuario pueda **administrar**,
  o si hay 2 ítems o más. Si queda uno solo, mostrarlo directo en Inicio. Para el técnico, conviene evaluar sacar
  Formularios del panel: los completa desde la app.

### 3. El menú de arriba, Inicio y Configuración no coinciden en orden ni en grupos · **Media**
- **Dónde:** barra superior (`componentes/menu.ts`, `MENU`) contra `ORDEN_INICIO` y `GRUPOS_CONFIGURACION`.
- **Qué pasa:**
  - **Operación:** el menú dice Preventivos, Agenda, Tickets, Órdenes de trabajo. Inicio dice Tickets, Órdenes de
    trabajo, Agenda, Preventivos. Es el orden inverso.
  - **Configuración:** el menú dice Empresas, Marca, Mi empresa, Sitios, Importar, Usuarios… La pantalla dice
    Empresas, Mi empresa, Marca, Usuarios, Roles, Especialidades, Sitios… En el menú es una lista sin los subtítulos
    Empresa / Personas / Lugares y datos / Trabajo / Control.
  - **Grupos:** Inicio junta "materiales" (Stock, Herramientas, Entregas, Solicitudes). En el menú, Stock está en
    Activos y los otros tres en Personal.
  - Con el mismo nombre, "Configuración", hay dos cosas distintas: el menú desplegable y la pantalla. El menú no tiene
    un enlace a la pantalla. Estando en `/admin/configuracion`, ningún ítem de la barra queda marcado como actual.
- **Por qué importa:** el usuario aprende posiciones. Si la misma lista cambia de orden según por dónde entra, se
  pierde la memoria espacial y el manual tiene que explicar dos órdenes.
- **Recomendación:** que el menú desplegable Configuración use `GRUPOS_CONFIGURACION`, con subtítulos y en el mismo
  orden, y que su primer ítem lleve a la pantalla. Que Operación siga el orden de `ORDEN_INICIO`. Mover Herramientas,
  Entregas y Solicitudes a Activos, o crear un grupo "Materiales". Hoy "Personal" mezcla personas con cosas. Marcar
  Configuración como actual en `/admin/configuracion`. Si el ADR 057 obliga a mantener el menú, dejar escrita la
  excepción.

### 4. Un mismo concepto con dos nombres: "Área" y "Especialidad"; Turnos con tres nombres · **Media**
- **Dónde:** `/admin/ordenes/nueva` (campo "Área (opcional)", cuya opción de crear dice "+ Nueva especialidad"). Botón
  "Turnos" en Técnicos, "Ver turnos" en la ficha, "Turnos y guardias" en el menú y en el título de la pantalla, y
  "Mis turnos" para el técnico.
- **Qué pasa:** dentro de una misma lista, la etiqueta dice Área y el botón de crear dice especialidad. En la pantalla
  de Turno el mismo dato se llama "Especialidad".
- **Por qué importa:** el doc 11 §7 pide un glosario único. En los videos va a sonar como dos cosas distintas.
- **Recomendación:** usar "Especialidad" en todo el panel (OT, ticket, plan, filtros, tablas) y nombrar el botón de
  Técnicos como el ítem del menú, "Turnos y guardias" (18 caracteres, entra), o acortar el ítem del menú a "Turnos".

### 5. Concordancia de género en las listas: "2 elegidas" equipos, "Elegí una o varias" locales · **Media**
- **Dónde:** `Desplegable` (`textos.etiquetas.elegidas` / `elegirVarias`). Se ve en Equipos de Nueva OT, en Locales
  donde trabaja (ficha del técnico) y en Locales a cargo (usuario).
- **Qué pasa:** muestra "3 elegidas" para locales y "Elegí una o varias" para equipos.
- **Por qué importa:** se lee como un error y pasa en las listas más usadas.
- **Recomendación:** que el componente reciba el sustantivo de la lista en singular y en plural. Así el
  resumen dice "2 equipos" o "3 locales", y el texto vacío "Elegí uno o varios" o "Elegí una o varias" según
  corresponda.

### 6. Una opción opcional ya elegida no se puede vaciar sin saber el truco · **Media**
- **Dónde:** `/admin/documentos/nuevo` (Local, vacío = "Toda la empresa"), `/admin/turnos/nuevo` (Especialidad),
  `/admin/solicitudes/nueva` (Local) y `/admin/ordenes/nueva` (Área).
- **Qué pasa:** al elegir Belgrano y reabrir la lista, no aparece "Toda la empresa". Para volver hay que tocar de nuevo
  la opción elegida, y nada en la pantalla lo indica.
- **Por qué importa:** un documento puede terminar atado a un local por error, sin una forma visible de corregirlo.
- **Recomendación:** cuando `opcional` está activo, poner arriba de la lista una primera opción con el `textoVacio`
  ("Toda la empresa", "Sin especialidad") y/o una ✕ dentro del campo para vaciarlo.

### 7. Asignar técnicos: si nadie cumple, solo aparece "Otros" sin explicación · **Media**
- **Dónde:** `/admin/ordenes/ot-1` › Técnicos asignados (390 y 1440 px).
- **Qué pasa:** la lista abre directamente con el subtítulo "Otros" y los tres técnicos con sus motivos. No dice que no
  hay sugeridos ni por qué. Los motivos están muy bien.
- **Por qué importa:** el coordinador no sabe si "Sugeridos" está oculto, falló o no existe. Es justo el caso del ADR
  ("el que la tiene no está").
- **Recomendación:** mostrar el grupo "Sugeridos" con una línea gris: "Nadie cumple todo (especialidad Gas, este
  local y de turno). Elegí de Otros."

### 8. Lo que salió de Inicio "porque se crea de pasada" no siempre se puede crear de pasada · **Media**
- **Dónde:** `/admin/entregas/nueva` ("Dónde retira": sin "+ Nuevo sitio"), Artículo (sin "+ Nuevo artículo") y
  `/admin/turnos/nuevo` (Persona).
- **Qué pasa:** el ADR 059 justifica sacar Sitios de Inicio porque se crean desde las planillas, pero las listas de
  sitios no tienen "+ Crear". Además, en Turno, "Persona" muestra a todos, también a la encargada y al coordinador,
  sin filtro ni Sugeridos. El ADR lo deja para una próxima entrega.
- **Por qué importa:** quien necesita un sitio nuevo tiene que saber que está en Configuración › Lugares y datos.
- **Recomendación:** agregar "+ Nuevo sitio" (dato simple, en ventana) en las listas de lugar y depósito. En Turno,
  mostrar primero a los técnicos (Sugeridos) y al resto en Otros con el motivo "No es técnico".

### 9. "Guardar y volver": falta decir de dónde venís y confirmar a la vuelta · **Baja**
- **Dónde:** `/admin/locales/nuevo?volver=…` y `/admin/equipos/nuevo?volver=…`, al llegar desde Nueva OT.
- **Qué pasa:** el flujo funciona bien. "Volver" y "Guardar y volver" recuperan el título, la prioridad y el local
  nuevo ya elegido. Pero la planilla del local no dice que estás en medio de una OT, y al volver no hay ningún mensaje.
  La ventana de especialidad, en cambio, sí avisa "Se creó la especialidad y quedó elegida."
- **Por qué importa:** en el celular, con una planilla larga, el usuario puede creer que salió de la OT y que perdió lo
  cargado.
- **Recomendación:** arriba de la planilla, una línea: "Al guardar, volvés a la nueva OT con este local elegido." Al
  volver, el mensaje "Se creó el local y quedó elegido."

### 10. Lo buscado no pasa a la ventana de "+ Nueva especialidad" · **Baja**
- **Dónde:** ficha del técnico (`/admin/tecnicos/usr-tec2`) y cualquier lista con "+ Nueva especialidad".
- **Qué pasa:** se busca "plome", aparece "No hay opciones con ese nombre." y Enter abre la ventana (muy bien), pero
  el campo Nombre llega vacío.
- **Recomendación:** precargar el Nombre con lo buscado, con la primera letra en mayúscula.

### 11. En Nueva OT, Equipos queda lejos de Local · **Baja**
- **Dónde:** `/admin/ordenes/nueva`.
- **Qué pasa:** Local está primero y Equipos casi al final, después de Prioridad, Atención, Área y las fechas. Equipos
  depende de Local: se habilita y se filtra con él.
- **Recomendación:** poner Equipos justo debajo de Local (lugar → qué equipo → qué pasa) y Formularios después de
  Equipos.

### 12. Detalles de Inicio y Configuración · **Baja**
- Saludo con doble punto: "Estás trabajando en **Gastronomía Demo S.A.**." Si el nombre termina en punto, no agregar
  otro.
- Inicio tiene el título centrado; Configuración, que usa la misma grilla, lo tiene alineado a la izquierda. Conviene
  unificar.
- A 1440 px, Configuración usa 5 filas de 2 o 3 íconos y obliga a desplazarse para ver 11 botones. Se podrían poner
  los grupos en columnas, o 2 grupos por fila desde 1024 px.

### 13. Accesibilidad del buscador del Desplegable · **Baja**
- **Dónde:** `packages/ui/src/componentes/desplegable/Desplegable.tsx`.
- **Qué pasa:** al abrir, el foco pasa a un combobox cuyo nombre es solo "Buscar". El lector de pantalla no anuncia
  de qué lista se trata ("Buscar" en Local o en Equipos). Al abrir hacia arriba, la capa tapa la etiqueta del propio
  campo; en 390 px se ve en "Formularios a completar".
- **Recomendación:** `aria-label={`Buscar en ${etiqueta}`}` o `aria-labelledby` con la etiqueta del campo. Evaluar
  que la capa que abre hacia arriba deje visible la etiqueta, o repetirla como encabezado de la capa.

## Lo que está bien
- **Inicio para el administrador:** 15 botones en 2 filas a 1440 px, en un orden que sigue el día (Tablero → Tickets →
  OT → Agenda…). El encargado ve 5 botones (Tickets, Órdenes de trabajo, Locales, Equipos, Documentos), sin
  Configuración, y `/admin/configuracion` le da 404. Así debe ser.
- **Configuración:** los grupos Empresa / Personas / Lugares y datos / Trabajo / Control son entendibles. La ayuda "Lo
  que se arma una vez…" explica bien el criterio. Los grupos sin permiso no se muestran.
- **Encontrabilidad para quien tiene la pantalla madre:** el botón Reportes está en Tablero; Turnos y Especialidades
  en Técnicos; Auditorías en Herramientas, siempre arriba a la derecha y en el mismo lugar. Todo sigue en el menú de
  arriba, también en el menú "Menú" del celular, con grupos titulados.
- **Desplegable con teclado:** Enter abre, el foco va al buscador, las flechas recorren la lista (incluido "+ Crear"),
  Enter elige, Escape cierra y el foco vuelve al campo. La búsqueda ignora tildes ("palerm" encuentra "Palermo
  Soho"). Dentro de la ventana, Escape la cierra sin romper nada.
- **Filtro estricto de equipos:** sin local, el campo está deshabilitado y explica "Elegí el local para ver sus
  equipos."; con local, solo aparecen sus equipos.
- **Sugeridos / Otros con motivos:** los motivos son concretos y cortos ("Sin especialidad Gas · No está de turno · 1
  OT abierta"), en gris y en una segunda línea, como pide el ADR.
- **"Guardar y volver":** recupera todo lo cargado (título, prioridad, área) y deja elegido el local o el equipo nuevo.
  "Volver" sin guardar también recupera el borrador.
- **Celular (390 px):** sin desplazamiento horizontal en las planillas revisadas. Las etiquetas con ✕ miden 44 px, la
  lista abre hacia arriba cuando abajo no entra, y los nombres largos ("Recoleta Shopping Gastronómico Patio Norte")
  ocupan 2 líneas dentro de la lista sin romper nada.
- **Textos:** voseo correcto y consistente ("Elegí", "Cargá", "Usá"), mensajes cortos, y "No hay opciones con ese
  nombre." es claro.
