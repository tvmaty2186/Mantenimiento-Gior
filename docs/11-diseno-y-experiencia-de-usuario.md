# 11 – Diseño y experiencia de usuario (UX/UI)

Este documento define **cómo se ve, cómo se lee y cómo se usa** el sistema. Sus reglas son obligatorias para todo
componente y pantalla, y varias se **verifican automáticamente** en cada cambio (§10), para que no dependan de la memoria
de nadie.

---

## 1. Principios

1. **Claro antes que lindo.** Cada pantalla tiene un objetivo y una acción principal evidente.
2. **Se lee de un vistazo.** Textos cortos, en una línea, sin palabras técnicas innecesarias.
3. **Nada se superpone, nada se corta.** Ningún texto toca bordes, se sale de su caja ni queda debajo de otro elemento.
4. **Pensado para el campo.** Sol fuerte, guantes, manos ocupadas, poca señal, apuro.
5. **Accesible para todos.** Incluye personas con dislexia, baja visión o que usan lectura en voz alta.
6. **Consistente.** El mismo componente se ve y se comporta igual en todo el sistema.
7. **El sistema informa.** Siempre se sabe qué está pasando: guardando, sincronizando, sin conexión, error.
8. **Perdonar errores.** Confirmar lo irreversible, permitir deshacer lo que se pueda, nunca perder lo escrito.

---

## 2. Usuarios y contexto de uso

| Usuario | Dispositivo | Contexto | Implicancias de diseño |
|---------|-------------|----------|------------------------|
| Técnico | Celular Android/iPhone | En el local, de pie, guantes, sol o poca luz, cámaras de frío, sin señal | Botones grandes, alto contraste, una acción principal por pantalla, funciona sin conexión, pocos textos para escribir |
| Encargado de local | Celular | En medio del servicio, apurado | Crear un ticket en menos de 1 minuto y con máximo 3 pantallas |
| Coordinador / Administración | Computadora (y tablet) | Escritorio, muchas tareas a la vez | Densidad de información, filtros, acciones masivas, atajos de teclado |
| Pañol / Suministro | Computadora o tablet en el pañol | Mostrador, escaneando QR | Flujo de entrega rápido con escáner, firma en tablet o celular del técnico |

---

## 3. Sistema de diseño (tokens)

Todo valor visual sale de **tokens** definidos una sola vez en `packages/ui/tokens` y compartidos entre web (Tailwind)
y app (React Native). Está prohibido usar valores sueltos ("números mágicos") en los componentes.

### 3.1 Espaciado (base 4 px)

| Token | Valor | Uso típico |
|-------|-------|-----------|
| `esp-1` | 4 px | Separación ícono–texto mínima |
| `esp-2` | 8 px | Entre ícono y texto en botones, entre elementos chicos |
| `esp-3` | 12 px | Relleno interno de campos |
| `esp-4` | 16 px | Relleno horizontal de botones, margen de pantalla en celular |
| `esp-5` | 20 px | Relleno horizontal de botones grandes |
| `esp-6` | 24 px | Separación entre grupos de campos / tarjetas |
| `esp-8` | 32 px | Separación entre secciones |
| `esp-12` | 48 px | Separación de bloques grandes en escritorio |

### 3.2 Tipografía

- **Fuente:** *Atkinson Hyperlegible Next* (gratuita, diseñada para máxima legibilidad: letras fáciles de diferenciar
  como I/l/1 y O/0, recomendada para baja visión y dislexia). Respaldo: `system-ui`.
- Números en tablas, stock y mediciones con **cifras tabulares** (mismo ancho) para que las columnas queden alineadas.
- **Texto base: 16 px** (nunca menos en campos de formularios: en iPhone, menos de 16 px provoca zoom automático).
- Sin texto justificado, sin cursiva para párrafos, sin MAYÚSCULAS sostenidas (dificultan la lectura con dislexia).
- Interlineado 1,5 en párrafos; 1,25 en títulos y controles.

| Token | Tamaño / interlineado | Uso |
|-------|----------------------|-----|
| `texto-xs` | 12 / 16 px | Solo datos secundarios (hora de sincronización, metadatos). Nunca en acciones. |
| `texto-sm` | 14 / 20 px | Ayudas de campo, tablas densas del panel |
| `texto-base` | 16 / 24 px | Texto general, campos, botones del panel |
| `texto-lg` | 18 / 28 px | Botones y textos principales en la app |
| `titulo-sm` | 20 / 28 px | Títulos de tarjetas y secciones |
| `titulo-md` | 24 / 32 px | Títulos de pantalla en celular |
| `titulo-lg` | 30 / 36 px | Títulos de pantalla en escritorio |

### 3.3 Color

- Paleta neutra (grises) para la estructura; **un color de marca** para acciones principales; colores de estado
  reservados para su significado.
- **Contraste mínimo:** 4,5:1 para texto normal, 3:1 para texto grande e íconos/bordes de controles (WCAG 2.2 AA).
  En la app se apunta a 7:1 en textos principales por el uso al sol.
- **Nunca solo color:** todo estado lleva **color + ícono + texto** (pensado también para daltonismo).

| Token semántico | Significado | Ejemplo |
|-----------------|-------------|---------|
| `marca` | Acción principal | Botón "Guardar", "Iniciar tarea" |
| `exito` | Completado, dentro de rango | "Validada", check-in dentro del radio |
| `alerta` | Atención, por vencer | "Vence mañana", préstamo por vencer |
| `peligro` | Error, vencido, destructivo | "Vencida", "Fuera del local", "Eliminar" |
| `info` | Información neutra | "Sin conexión: se guardará en el celular" |
| `neutro` | Estados sin juicio | "Borrador", "Cancelada" |

**Un solo criterio de color para los estados (ADR 182).** Toda insignia, bloque de agenda, círculo de aviso y cartel de
estado del panel y del portal sale de `estado(sentido, texto)` en `packages/ui/src/estados.ts`. Nadie elige el tono a mano:
se elige el **sentido** y el tono, el ícono y el bloque salen de ahí.

| Sentido | Color (token) | Ícono de la insignia | Qué significa | Ejemplos |
|---------|---------------|----------------------|---------------|----------|
| `urgente` | rojo (`peligro`) | círculo con ! | Urgente, vencido, error o rechazado | Prioridad Urgente, OT vencida, ticket Rechazado, Sin respuesta |
| `espera` | amarillo (`alerta`) | reloj | Espera a alguien o falta algo | Pausada, Devuelta, Por confirmar, Falta firmar, Para retirar, De guardia, Prioridad Alta |
| `curso` | azul (`info`) | punto en círculo | Nuevo o en curso | Nueva, Asignada, En curso, ticket Abierto, En el pañol, En compras, Prestada |
| `listo` | verde (`exito`) | tilde | Terminado, bien | Finalizada, Validada, Resuelto, Disponible, Vigente |
| `info` | gris (`neutro`) | guion en círculo | Informativo o cancelado | Cancelada, Archivado, Unido a otro, Franco, Prioridad Media/Baja |

- `info` pasó de verde azulado a **azul** (`#1d4ed8`, fondo `#eef4ff`; oscuro `#93c5fd` sobre `#172554`) para no
  confundirse con el verde de terminado.
- Lo vencido en las listas se escribe: "Vencida dd/mm/aaaa hh:mm" en rojo, con ícono.
- Los avisos usan los mismos cinco colores en su círculo (rojo urgente, azul trabajo nuevo, verde listo, amarillo espera
  respuesta, gris para enterarte), con `dibujoDeAviso(tipo, titulo)` de `@gior/shared`, igual que la app (ADR 161).

- **Paleta del panel (ADR 018, estilo Odoo):** `marca` ciruela `#714b67`, `acento` verde azulado `#017e84`,
  lienzo gris `#f3f4f6` y contenido en hojas blancas (`.hoja`).
- **Modo oscuro** en panel y app (respeta la preferencia del sistema), con los mismos contrastes mínimos.
- **Modo alto contraste / sol** en la app: activable con un toque.

### 3.4 Bordes, radios y sombras

- Radio: 4 px en campos y botones, 6 px en tarjetas (`.hoja`), 16 px en hojas inferiores (bottom sheets) de la app.
- Bordes de campos con contraste 3:1 contra el fondo (los campos deben distinguirse sin depender de la sombra).
- Sombras solo para elevar (menús, diálogos); no como decoración.

### 3.5 Íconos

- Un solo set (Lucide), trazo uniforme, tamaño 20 px en panel y 24 px en app.
- **Íconos siempre con texto**, salvo acciones universales (cerrar, buscar, menú) que llevan nombre accesible oculto.

---

## 4. Reglas de texto y espacio (obligatorias)

Esta sección responde a la necesidad de que **los textos entren bien, no se encimen y queden centrados**.

### 4.1 Botones

| Regla | Detalle |
|-------|---------|
| Texto en **una sola línea** | `white-space: nowrap`. Un botón nunca parte su texto en dos líneas. |
| Texto **centrado** vertical y horizontalmente | Contenedor `inline-flex` con `align-items: center` y `justify-content: center`. Sin alturas de línea "a ojo". |
| **Nunca toca los márgenes** | Relleno horizontal mínimo: 16 px (panel), 20 px (app). El ancho del botón crece con el texto, nunca al revés. |
| Ancho mínimo | 88 px, para que botones cortos ("Ok") no queden diminutos. |
| Alto | Panel: 40 px (compacto 32 px solo en tablas). App y portal: 48 px; acción principal de pantalla: 56 px. |
| Largo del texto | Máximo **3 palabras / 22 caracteres**. Empieza con un verbo: "Guardar", "Asignar técnico", "Firmar entrega". |
| Ícono + texto | Ícono a la izquierda, separación 8 px, ícono y texto alineados al centro. |
| Si no hay espacio | El grupo de botones **se apila** (uno debajo del otro, a ancho completo). Nunca se achica la letra, nunca se corta el texto, nunca se superponen. |
| Separación entre botones | Mínimo 8 px (panel) y 12 px (app), para no tocar el botón equivocado. |
| Estados | Normal, encima (hover), presionado, foco visible, deshabilitado (con motivo explicado), cargando (el botón mantiene su ancho y muestra un indicador, para que el diseño no "salte"). |
| Jerarquía | Una sola acción principal por pantalla o diálogo. Las demás: secundaria (borde) o terciaria (texto). Destructivas en rojo y con confirmación. |

### 4.2 Campos de formulario

| Regla | Detalle |
|-------|---------|
| Etiqueta **arriba** del campo, siempre visible | El texto de ejemplo (*placeholder*) **no** reemplaza la etiqueta: desaparece al escribir y tiene bajo contraste. |
| Etiqueta en una línea | Máximo ~32 caracteres. Si hace falta explicar más, va en el **texto de ayuda** debajo. |
| Relleno interno | 12 px horizontal; el texto escrito nunca toca el borde. Ícono interno (buscar, calendario) con su propio espacio reservado. |
| Alto | Panel 40 px; app y portal 48 px. Letra 16 px. |
| Ancho según el contenido esperado | Código: corto; fecha: mediano; nombre o dirección: completo. Un campo nunca es más angosto que su contenido típico. |
| Valores largos | Campo de una línea: el texto se desplaza dentro del campo (no se sale). Texto largo: área de texto que **crece sola** con el contenido. |
| Listas desplegables | Todas tienen Buscar, también las cortas (ADR 171). Las opciones se muestran completas en la lista abierta (pueden ocupar 2 líneas *dentro de la lista*). El valor elegido, si no entra, termina en "…" y se ve completo al tocarlo. |
| Listas de otra cosa (ADR 058) | Componente `Desplegable`: se filtran por lo ya elegido en la planilla (estricto o sugerido: "Sugeridos" y "Otros" con el motivo en una segunda línea chica y gris), con buscador, opción múltiple con etiquetas y ✕ (con más de 5 elegidas, las primeras 4 y **+N más**, que abre un cuadro de alto fijo con **Ver menos**; si están todas, el campo dice **Todos (N)** – ADR 126), y "+ Crear …" al final si hay permiso (ventana encima o planilla completa con "Guardar y volver"). |
| Obligatorio / opcional | Se marcan los **opcionales** con "(opcional)" si son minoría; si no, se marca "obligatorio". Nunca solo un asterisco de color. |
| Errores | Debajo del campo, en rojo + ícono + texto que explica **cómo corregir** ("Ingresá una temperatura entre −30 y 10 °C"). Se valida al salir del campo, no mientras se escribe. El error **empuja** el contenido hacia abajo, nunca lo tapa. |
| Teclado correcto | Numérico para números, de email para emails, de teléfono para teléfonos. |
| **Fechas y horas: dd/mm/aaaa y 24 h** (ADR 082) | Siempre, sin depender del idioma del navegador ni del celular. En web, `Entrada type="date|time|datetime-local"` (dibuja `EntradaFecha`: máscara y botón **Elegir fecha**); para mostrar, `fechaLatina` / `fechaHoraLatina` de `@gior/shared`. Nunca `toLocaleDateString` ni `dateStyle`. |
| Unidad visible | Mediciones muestran la unidad pegada al campo ("°C", "bar", "A"). |
| **Contraseñas: siempre con "ver contraseña"** | Todo campo de contraseña (ingreso, cambio, creación, PIN) lleva dentro del cuadro un botón con ícono de ojo para mostrarla u ocultarla (nombre accesible "Mostrar contraseña" / "Ocultar contraseña", 44 × 44 px en celular). Empieza oculta. Ayuda a escribirla bien, sobre todo a personas con dislexia. En web lo resuelve `Entrada type="password"` (no hay forma de hacerla sin el botón); en la app, el componente equivalente. |

### 4.3 Presupuesto de largo de textos

Para que los textos entren en una línea, cada tipo de texto tiene un largo máximo. Los textos de la interfaz viven en
archivos de textos (`packages/ui/textos/es-AR.ts`) y una prueba automática verifica estos límites.

| Elemento | Máximo |
|----------|--------|
| Botón | 22 caracteres |
| Etiqueta de campo | 32 caracteres |
| Elemento de menú / pestaña | 18 caracteres (pestañas inferiores de la app: 12) |
| Etiqueta de estado (badge) | 16 caracteres |
| Título de pantalla en celular | 28 caracteres |
| Título de tarjeta | 40 caracteres (luego "…", completo al abrir) |
| Mensaje breve (toast) | 80 caracteres |
| Texto de ayuda | 2 líneas |

Los **datos cargados por usuarios** (nombres de locales, equipos, artículos) pueden ser largos: cada componente define
qué hace con ellos (ver 4.4).

### 4.4 Datos largos cargados por usuarios

| Lugar | Comportamiento |
|-------|----------------|
| Celdas de tabla | Una línea con "…"; texto completo al pasar el mouse y en el detalle; opción "Ajustar texto" por columna (ver §14) |
| Tarjetas | Título hasta 2 líneas y luego "…" |
| Títulos de pantalla | Una línea con "…"; el nombre completo aparece en el encabezado de la ficha |
| Etiquetas y chips | Una línea con "…" y ancho máximo definido |

Recortar con "…" **solo** se usa con datos variables; nunca en textos fijos de la interfaz (esos se reescriben más cortos).

### 4.5 Nada se encima

- Diseño con **flex/grid y `gap`**; prohibido posicionar contenido con coordenadas absolutas (salvo capas flotantes como menús).
- Barras fijas (acciones abajo en la app, encabezados) **reservan su espacio**: el contenido nunca queda escondido detrás.
- Se respetan las **zonas seguras** del celular (muesca, barra de gestos) y el teclado en pantalla no tapa el campo
  que se está escribiendo (la pantalla se desplaza).
- Diálogos y menús flotantes nunca salen de la pantalla: se reubican si no hay lugar.
- Los mensajes breves (toasts) no tapan la acción principal ni la barra inferior.
- Al cargar datos se muestran **esqueletos** del mismo tamaño que el contenido final, para que nada salte de lugar.

### 4.6 Tamaño de letra del sistema y zoom

- Todo debe funcionar con el **texto del sistema al 200 %** (accesibilidad del celular) y con el navegador al 200 %.
- Con letra grande, los grupos de botones se apilan y las tablas pasan a tarjetas; nada se corta ni se superpone.

---

## 5. Diseño adaptable (responsive)

| Nombre | Ancho | Diseño |
|--------|-------|--------|
| Celular chico | 320–359 px | Una columna, botones a ancho completo |
| Celular | 360–599 px | Una columna; tablas como tarjetas |
| Tablet | 600–1023 px | Dos columnas donde sirva; menú desplegable con el botón "Menú" |
| Escritorio | 1024–1439 px | Barra superior con menús desplegables, lista + detalle |
| Escritorio ancho | ≥ 1440 px | **El contenido usa todo el ancho de la pantalla, de izquierda a derecha** (sin columna angosta centrada, ADR 026; única excepción: las tarjetas del editor de formularios, ADR 175). Los párrafos largos sí tienen ancho de lectura limitado |

- Largo de línea de párrafos: máximo ~75 caracteres.
- Se diseña primero para el celular más chico (320 px) y se expande.

---

## 6. Accesibilidad (WCAG 2.2 nivel AA)

| Tema | Regla |
|------|-------|
| Contraste | §3.3 |
| Áreas táctiles | Mínimo **44 × 44 px** (iOS) / **48 × 48 dp** (Android); en la app de técnicos, 56 px para acciones principales (uso con guantes) |
| Teclado | Todo el panel se usa con teclado; orden de foco lógico; foco **siempre visible** (contorno de 2 px y contraste 3:1) |
| Lectores de pantalla | Nombres accesibles en todos los controles; estados anunciados ("Guardado", "Sin conexión"); imágenes con descripción |
| Lectura en voz alta | Todo texto es texto real (nunca imágenes con texto) para que funcione la lectura en voz alta del sistema. Mensajes importantes no desaparecen antes de poder leerse o escucharse. |
| Dislexia | Fuente legible, texto alineado a la izquierda, frases cortas, sin mayúsculas sostenidas ni cursivas, íconos junto al texto, interlineado amplio, sin bloques largos de texto |
| Movimiento | Animaciones cortas (≤ 200 ms) y desactivadas si el sistema pide "reducir movimiento" |
| Tiempo | Ninguna acción con tiempo límite sin aviso y opción de extender |
| Formularios | Errores asociados al campo y anunciados; resumen de errores al enviar; no se borra lo escrito al haber un error |
| Idioma | Atributo de idioma `es-AR` para lectura correcta en voz alta |

---

## 7. Redacción (UX writing)

- **Voseo rioplatense**, consistente: "Ingresá", "Elegí", "Firmá". Trato cercano y respetuoso.
- **Frases cortas**, una idea por frase. Palabras comunes: "Guardar" (no "Persistir"), "Sin conexión" (no "Offline").
- **Botones con verbo** que dicen qué pasa: "Asignar técnico" en lugar de "Aceptar".
- **Errores = qué pasó + cómo seguir**: "No se pudo enviar. Se guardó en el celular y se enviará cuando haya señal."
  Nunca culpar al usuario ni mostrar códigos técnicos.
- **Confirmaciones destructivas** nombran lo que se pierde: "¿Eliminar el formulario «Control de cámaras»? Esta acción no se puede deshacer." Botones: "Eliminar formulario" / "Cancelar".
- **Estados vacíos** explican y ofrecen la acción: "Todavía no hay equipos en este local. [Agregar equipo]".
- **Números y fechas** en formato argentino: 1.234,5 · 04/12/2026 · 15:30 h. Fechas relativas cuando ayudan ("hace 5 min", "mañana").
- **Glosario único** (ver doc 01): siempre "Orden de trabajo" (OT), "Ticket", "Solicitud", "Entrega"; no mezclar sinónimos.

---

## 8. Componentes base (`packages/ui`)

Cada componente se documenta en **Storybook** con todos sus estados, en claro/oscuro, en anchos de 320 a 1440 px y con
textos de prueba largos.

| Grupo | Componentes |
|-------|-------------|
| Acciones | Botón (principal, secundario, terciario, destructivo), botón de ícono, grupo de botones (se apila solo), barra de acciones fija inferior, botón flotante (solo app) |
| Campos | Texto, área de texto, número, número con unidad, fecha, hora, lista desplegable con búsqueda, opción única, opción múltiple, sí/no, checklist, escala, archivo, imagen (cámara/galería), firma, ubicación, escaneo QR |
| Datos | Tabla estilo Excel (autofiltro, orden, ancho automático y ajustable, vistas guardadas; ver §14) que pasa a tarjetas en celular; tarjeta; lista; ficha de detalle; línea de tiempo (trazabilidad) |
| Estado | Etiqueta de estado (color + ícono + texto), barra de progreso, indicador de sincronización, banner de "sin conexión", indicador de ubicación |
| Respuesta | Mensaje breve (toast), alerta en página, diálogo de confirmación, hoja inferior (celular), esqueleto de carga, estado vacío, página de error |
| Navegación | Barra superior con desplegables y barra de estados (panel), pestañas inferiores (app), migas de pan, pestañas, paginación por "cargar más" |
| Mapas | Mapa con marcador ajustable, marcador de local con radio, marcador de técnico |
| Filtros | Barra de filtros con chips, filtros guardados |

**Regla:** las pantallas se arman **solo** con estos componentes. Si falta uno, se crea en `packages/ui` con su historia en
Storybook y sus pruebas, no dentro de una pantalla.

---

## 9. Patrones por aplicación

### 9.1 Panel de gestión (escritorio)

- **Estructura (ADR 018):** barra superior de color marca con menús desplegables por grupo (Operación, Activos,
  Personal, Materiales, Configuración, según permisos), empresa activa y usuario. Inicio es una grilla de aplicaciones
  con lo de todos los días y, al final, Configuración (ADR 059); el menú de arriba sigue el mismo orden y Configuración
  empieza con "Ver todo".
  Las fichas con flujo (OT, ticket) muestran la **barra de estados** con el paso actual.
- **Lista + detalle:** listados con filtros arriba y detalle en panel lateral o página propia; volver no pierde filtros ni posición.
- **Acciones masivas:** seleccionar varias filas → barra de acciones (asignar, cambiar estado, exportar).
- **Formularios largos** en secciones con índice lateral; guardado automático de borradores.
- **Matriz de permisos:** filas = permisos agrupados por módulo, columnas = roles, encabezados fijos al desplazarse,
  casillas grandes, alcance elegido en un desplegable por celda.
- **Constructor de formularios:** paleta de tipos de campo a la izquierda, lienzo al centro (arrastrar y soltar),
  configuración del campo a la derecha, vista previa celular/escritorio con un botón.
- **Agenda:** vista día/semana/mes y por técnico; arrastrar para reprogramar; colores por estado con texto.
- **Atajos de teclado** para acciones frecuentes (buscar, nueva OT), listados en una ayuda accesible con "?".

### 9.2 App de técnicos (celular)

- **Pestañas inferiores (máx. 5):** Hoy · Órdenes · Pedidos · A cargo · Más.
- **"Hoy"** muestra lo próximo a hacer con un botón grande ("Llegué al local", "Continuar tarea").
- **Una acción principal por pantalla**, abajo, en la zona cómoda del pulgar, a ancho completo y 56 px de alto.
- **Ejecución de una OT** como pasos: Check-in → Formularios (sección por sección, con progreso "3 de 7") →
  Fotos → Firma del encargado → Check-out. Siempre se puede pausar y continuar.
- **Siempre visible:** estado de conexión y sincronización (ícono en el encabezado) y estado de ubicación.
- **Ubicación desactivada:** pantalla completa, clara y amable: qué pasa, por qué se necesita y botón
  "Activar ubicación" que abre la configuración correcta del celular.
- **Formularios en el celular:** un campo importante por bloque, teclado adecuado, botones de opción grandes en vez de
  listas pequeñas cuando hay ≤ 5 opciones, fotos con vista previa y botón de borrar.
- **Firma:** pantalla horizontal opcional, área amplia, botones "Borrar" y "Confirmar firma", nombre y fecha visibles.
- **Escanear QR** accesible desde cualquier pantalla.
- **Sin conexión:** todo sigue funcionando; un banner informa "Sin conexión. Lo que hagas se guarda en el celular."

### 9.3 Portal de encargados (celular)

- Pantalla inicial con un botón grande: **"Reportar un problema"**.
- Crear ticket en **3 pasos**: equipo (lista o QR) → qué pasa (texto + fotos + urgencia) → enviar.
- Lista de tickets con estado claro y mensajes; firmar conformidad desde la notificación.

### 9.4 Flujos críticos y metas

| Flujo | Meta |
|-------|------|
| Encargado crea un ticket | < 60 s, ≤ 3 pantallas |
| Técnico hace check-in | 1 toque + espera de GPS (< 10 s) |
| Coordinador convierte ticket en OT y asigna | < 30 s |
| Pañolero registra una entrega de 3 ítems con firma | < 60 s |
| Encontrar una OT por número o local | < 10 s con el buscador |

---

## 10. Verificación automática (en CI)

Las reglas de §4 y §6 se controlan con **pruebas automáticas** (Playwright + axe-core para web; Storybook test-runner
para componentes). Si alguna falla, el cambio no se acepta.

| Control | Cómo se detecta |
|---------|-----------------|
| Texto que se sale de su caja | Para cada botón, campo, etiqueta y celda: `scrollWidth > clientWidth` o `scrollHeight > clientHeight` sin recorte intencional ("…") |
| Botón con texto en 2 líneas | Cantidad de líneas del texto del botón (`getClientRects()` / alto del texto vs. interlineado) > 1 |
| Texto no centrado / pegado al borde | Distancia del texto a cada borde del botón ≥ relleno mínimo; diferencia izquierda/derecha y arriba/abajo ≤ 1 px |
| Elementos superpuestos | Intersección de rectángulos entre elementos interactivos y de texto visibles |
| Área táctil chica | Tamaño de cada control interactivo ≥ 44 × 44 px |
| Contraste y accesibilidad | axe-core sin violaciones de nivel AA |
| Largo de textos fijos | Prueba unitaria sobre `es-AR.ts` con los límites de §4.3 |
| Regresión visual | Capturas comparadas contra la versión aprobada |
| Contraseña sin botón para verla | Cada `input[type=password]` tiene un botón visible con `aria-controls` hacia ese campo |

**Matriz de prueba:** anchos 320, 360, 390, 768, 1024, 1440 px × tema claro y oscuro × letra al 100 % y 200 %,
con **datos de prueba extremos** (nombres de 80 caracteres, números grandes, listas vacías y con 1.000 elementos).

En la app móvil se corren capturas en emuladores Android e iPhone (tamaño chico y grande, letra del sistema al máximo).

**Estado actual (Fase 0):** implementado en `apps/web/e2e/ayudas.ts` (`controlarDiseno`) y `diseno.spec.ts`:
desborde de texto, botón en dos líneas, aire ≥ 8 px y centrado vertical, superposición, área táctil ≥ 44 px
debajo de 600 px, sin desplazamiento horizontal de la página, axe AA; anchos 320, 390, 768, 1024 y 1440 px y letra
al 150 %, y a 1920 px el contenido ocupa todo el ancho útil (ADR 026). Pendiente: tema oscuro, letra al 200 %, datos extremos y regresión visual por capturas.
Una capa flotante abierta (`data-flotante`, ej.: la lista de un `Desplegable`) puede tapar lo de abajo y no cuenta
como encimado; lo que está dentro de ella sí se controla. En los botones, el texto recortado a propósito con "…"
(con `title`) se mide hasta donde se ve (`e2e/desplegables.spec.ts`, con la lista abierta en todos los anchos).
Notas: los botones sin borde ni fondo (títulos de tabla, enlaces) toman el aire de su contenedor; los elementos
dentro de una tabla con desplazamiento propio no cuentan como superpuestos; los textos `sr-only` no se miden.
El ancho mínimo de cada columna incluye el botón de autofiltro de 44 px y crece con el tamaño de letra.

---

## 11. Investigación y validación con usuarios

- **Antes de construir cada fase:** prototipo navegable de los flujos principales, probado con 3–5 usuarios reales
  (técnicos, encargados, coordinadores).
- **Pruebas de uso:** tareas concretas ("reportá que la heladera no enfría"), observando dónde dudan; se mide éxito,
  tiempo y errores.
- **Pruebas en campo** con técnicos: al sol, con guantes, en una cámara de frío, sin señal.
- **Encuesta SUS** (escala de usabilidad estándar) al terminar cada fase; meta ≥ 75 puntos.
- **Métricas de uso** (sin datos personales en los eventos): pasos donde se abandona, errores de validación más
  frecuentes, tiempo por flujo. Se revisan al cierre de cada fase.
- Canal de **sugerencias** dentro de la app y el panel ("Enviar comentario", con captura opcional).

---

## 12. Proceso de diseño

1. Definir el flujo (pasos y estados) en el documento del módulo.
2. Prototipo de baja fidelidad → prueba rápida con usuarios.
3. Pantallas con componentes del sistema de diseño (Figma opcional; Storybook como fuente de verdad del código).
4. Implementación + pruebas automáticas de §10.
5. Revisión de diseño en el PR con la lista de verificación (§13).

---

## 13. Lista de verificación de diseño para cada PR

- [ ] Usa solo componentes y tokens del sistema de diseño.
- [ ] Ningún botón tiene texto en dos líneas; textos centrados y con relleno.
- [ ] Ningún texto se sale de su caja ni toca bordes; nada se superpone.
- [ ] Probado en 320 px y en escritorio, claro/oscuro, letra al 200 %.
- [ ] Textos nuevos en `es-AR.ts`, con voseo, cortos y dentro del límite.
- [ ] Todo campo de contraseña tiene el botón para ver la contraseña.
- [ ] Estados cubiertos: cargando, vacío, error, sin conexión, sin permiso.
- [ ] Una acción principal clara; destructivas con confirmación.
- [ ] Accesible con teclado y lector de pantalla; contraste AA (axe sin errores).
- [ ] Capturas de antes/después adjuntas.
- [ ] **Recorrido de punta a punta con datos** (ADR 196): no alcanza con mirar la pantalla quieta. Se hace la tarea
      entera como la haría el técnico o el encargado (escribir, equivocarse, corregir, agregar otro, borrar, volver
      atrás, mandar) y se saca una captura por paso. En cada paso: ¿sabe qué hacer ahora? ¿ve que lo que hizo quedó?
      En la app: `apps/mobile/revision/` (ADR 198); en el portal: `apps/web/revision/portal.cjs` (ADR 199).
- [ ] **Antes de agregar o volver a poner un campo, pregunta o botón**, buscar en los ADR si el dueño lo sacó: una
      auditoría no da vuelta una decisión del dueño sin preguntarle (ADR 199).
- [ ] **Listas que se cargan a mano** (materiales, renglones de un pedido, ítems): cada renglón se **confirma** y queda
      como una línea con **Editar** y **Quitar**; recién ahí aparece **Agregar otro** (`useRenglones`, ADR 196).
- [ ] **Buscadores:** comparan con `coincideTexto` de `@gior/shared` (sin tildes, sin mayúsculas, palabras en cualquier
      orden; ADR 200).
- [ ] Toda acción que guarda o suma algo deja una señal visible de que quedó (renglón con tilde, aviso, cambio de estado).

---

## 14. Tablas (estilo Excel)

Toda tabla del sistema usa **un único componente de tabla** (`TablaDatos` en `packages/ui`, basado en TanStack Table),
así todas se comportan igual.

### 14.1 Encabezado de columna: ordenar y autofiltro

Cada encabezado tiene, como en Excel:

- **Título en una línea** (nunca en dos) + **botón de autofiltro** (▼) siempre visible.
- **Ordenar:** clic en el título ordena ascendente → descendente → sin orden. Flecha visible con la dirección.
  Con Mayús + clic se ordena por varias columnas (muestra 1, 2, 3 junto a la flecha).
- **Menú del autofiltro**, según el tipo de dato de la columna:

| Tipo de columna | Opciones del autofiltro |
|-----------------|-------------------------|
| Todas | Ordenar A→Z / Z→A · **Lista de valores con casillas**, buscador y "Seleccionar todo" · "(Vacías)" · Borrar filtro de esta columna |
| Texto | Contiene / no contiene / empieza con / es igual a |
| Número | Igual, mayor, menor, entre (rango) |
| Fecha | Hoy, esta semana, este mes, últimos N días, entre fechas |
| Estado / lista | Casillas con el color e ícono de cada estado |
| Sí / No | Sí · No · Vacías |

- Una columna filtrada muestra el **ícono de filtro resaltado** en su encabezado.
- Arriba de la tabla se ven los **filtros activos como chips** ("Estado: Vencida ✕") y un botón **"Borrar filtros"**.
- Se indica el resultado: "Mostrando 37 de 1.245".
- Con muchos datos, el orden y los filtros se resuelven **en el servidor** (la lista de valores del autofiltro también
  viene del servidor, con buscador), para que sea rápido aunque haya millones de registros.

### 14.2 Ancho de columnas: automático y ajustable

- **Ajuste automático al abrir:** cada columna toma el ancho que necesita su contenido. Se mide el título (con sus
  íconos de orden y filtro) y los valores visibles, con un mínimo y un máximo por tipo de dato:

| Tipo de columna | Mínimo | Máximo automático |
|-----------------|--------|-------------------|
| Número, código, cantidad | Lo que ocupe el título | 160 px |
| Fecha / fecha y hora | 110 / 150 px | 170 px |
| Estado (etiqueta) | Ancho de la etiqueta más larga | 200 px |
| Texto corto (nombre, local, técnico) | 140 px | 320 px |
| Texto largo (descripción) | 200 px | 480 px |

- **El título nunca se amontona:** el ancho mínimo de una columna es siempre el que necesita su título en una línea
  más los íconos de orden y filtro.
- **Ajuste manual:** arrastrar el borde derecho del encabezado cambia el ancho (cursor ↔). Con teclado también se puede.
- **Doble clic en el borde** = ajustar al contenido (como en Excel).
- Menú de la tabla: **"Ajustar todas las columnas"** y **"Restablecer vista"**.
- Si la suma de anchos supera la pantalla, aparece **desplazamiento horizontal** y la primera columna
  (identificador) queda **fija** a la izquierda. Nunca se comprimen las columnas por debajo de su mínimo.

### 14.3 Contenido de las celdas

- Una línea por celda con "…" si no entra, y el **texto completo al pasar el mouse** y en el detalle.
- Opción por columna **"Ajustar texto"** (como en Excel) para ver textos largos en varias líneas cuando se necesite.
- Números alineados a la derecha con cifras tabulares; textos a la izquierda; estados e íconos centrados.
- Relleno de celda: 12 px horizontal (nunca texto pegado al borde de la celda).

### 14.4 Más funciones de la tabla

- **Mostrar / ocultar columnas** y **reordenarlas** arrastrando el encabezado.
- **Fijar columnas** a la izquierda.
- **Densidad:** cómoda o compacta.
- **Encabezado fijo** al desplazarse hacia abajo.
- **Selección de filas** con casillas para acciones masivas.
- **Exportar a Excel** respetando filtros, orden y columnas visibles.
- **Vistas guardadas:** guardar una combinación de filtros, orden y columnas con un nombre ("Mis OTs vencidas").
  Un administrador puede compartir vistas con un rol.

### 14.5 En el celular

Las tablas se muestran como **tarjetas**; ordenar y filtrar se hace desde un botón "Filtrar y ordenar" que abre una
hoja inferior con las mismas opciones del autofiltro.
La hoja (`HojaInferior`, ADR 187) tiene **Ordenar por**, **Filtrar por** (listas con buscador) y **Ver todos los datos**;
cada cambio se aplica al momento y el botón muestra cuántos hay ("Filtrar y ordenar (2)"). Arriba de la lista, la
descripción de la pantalla no se muestra y lo que no es la acción principal va en **Más ▾**.

### 14.6 Controles automáticos (se suman a §10)

- Ningún título de columna en dos líneas ni superpuesto con sus íconos.
- Ninguna columna más angosta que su mínimo.
- Celdas sin texto desbordado (solo "…" intencional).
- Arrastrar el borde, doble clic para ajustar y el autofiltro funcionan con mouse y con teclado.

---

## 15. Preferencias de cada usuario

**Todo cambio que un usuario hace en la configuración de su pantalla queda guardado** y se recupera al volver a entrar,
desde cualquier computadora o celular.

### 15.1 Qué se guarda

| Ámbito | Preferencias |
|--------|--------------|
| Tablas (por cada tabla) | Ancho, orden y visibilidad de columnas, columnas fijas, orden, filtros, densidad, "ajustar texto", filas por página, vistas guardadas y vista por defecto |
| General | Tema (claro / oscuro / según el sistema), alto contraste, tamaño de letra, menú lateral abierto o cerrado |
| Pantallas | Vista de la agenda (día / semana / mes), filtros de bandejas, mapa (zoom y capas), pestaña elegida en fichas |
| Empresa activa | Última empresa y local elegidos (para quien trabaja con varias) |
| Notificaciones | Qué recibir y por qué canal (ver RF-NOT-03) |

### 15.2 Cómo funciona

- Se guarda **automáticamente** al cambiar algo (sin botón "Guardar"), con una pequeña demora para no guardar en cada
  movimiento del mouse.
- Se guarda **en el servidor** (tabla `preferencias_usuario`) y también en el dispositivo para que la pantalla abra al
  instante y funcione sin conexión.
- Cada preferencia tiene una versión: si una tabla cambia (columna nueva o eliminada), la preferencia se **adapta**
  (la columna nueva aparece al final; la eliminada se ignora) en vez de romper la pantalla.
- **"Restablecer vista"** en cada tabla y **"Restablecer mis preferencias"** en el perfil vuelven a lo predeterminado.
- Los valores predeterminados los define el sistema; un administrador puede definir predeterminados por rol.
