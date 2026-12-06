# Revisión de diseño visual – Inicio, Configuración y listas desplegables (ADR 058 y 059)

**Fecha:** 2026-12-06 · **Revisor:** gerente de diseño visual · **Panel:** demo (`GIOR_MODO_DEMO=1`), usuarios admin,
coordinador y encargado · **Anchos:** 390, 768 y 1440 px, letra al 100 % y al 150 % · Reglas: doc 11.

## Resumen

Inicio quedó más limpio y ordenado (15 íconos, sin desbordes ni desplazamiento horizontal en ningún ancho), y los
botones nuevos de encabezado ("Reportes", "Turnos", "Auditorías") son iguales a los que ya había. El `Desplegable` se ve
prolijo: buscador, etiquetas con ✕, "+ Nuevo …" fijo abajo y motivos en gris con buen contraste (7,85:1).
Lo más importante a corregir es que **la lista abierta se sale de la pantalla** (con letra al 150 % siempre, y a
veces con letra normal en celular) y que queda tapada o encima de la barra superior fija. Después siguen Configuración,
que a 1440 px usa una sola franja angosta a la izquierda (grupos de 1 a 3 íconos apilados), y detalles de coherencia
entre Inicio y Configuración.

## Hallazgos

### 1. La lista abierta se sale de la pantalla y no tiene en cuenta la barra fija – **Alta**
- **Dónde:** todas las planillas con `Desplegable`. Medido con la lista abierta (borde de la capa flotante fuera de la
  ventana visible):
  - 390 px, letra 150 %: `/admin/ordenes/nueva` Local (arriba en −252 px) y Área (abajo hasta 975 de 844),
    `/admin/ordenes/ot-1` Área y Técnicos (arriba en −193), `/admin/turnos/nuevo` Persona y Especialidad,
    `/admin/usuarios/m-usr-enc` Rol (−278), `/admin/entregas/nueva` Artículo (hasta 1037 de 844).
  - 768 px, letra 150 %: `/admin/ordenes/nueva` Local y Área; `/admin/entregas/nueva` Artículo (−91).
  - 1440 px, letra 150 %: `/admin/turnos/nuevo` Especialidad (−113, el buscador queda **detrás/encima de la barra
    superior fija** y no se ve), `/admin/entregas/nueva` Artículo (−182), OT › Técnicos.
  - **Con letra normal** también pasa: 390 px, `/admin/usuarios/m-usr-enc` › Rol (lista hasta 875 de 844: "Técnico"
    queda cortado abajo).
- **Qué se ve:** el cuadro "Buscar" o las últimas opciones quedan fuera de la pantalla; al abrir hacia arriba la capa
  (`z-40`) se monta sobre la barra superior fija.
- **Causa:** en `Desplegable.tsx` la decisión usa un umbral fijo en píxeles (`abajo < 320`), pero la lista mide
  `max-h-[min(24rem,70vh)]` (24rem = 576 px con letra al 150 %); no se compara con el lugar real ni se resta el alto de
  la barra fija, y la altura máxima no se achica al lugar disponible.
- **Regla:** doc 11 §4.5 ("Diálogos y menús flotantes nunca salen de la pantalla: se reubican si no hay lugar"),
  §4.6 (letra grande) y §4.5 (barras fijas reservan su espacio).
- **Recomendación:** al abrir, medir `lugarAbajo = innerHeight - r.bottom - 8` y
  `lugarArriba = r.top - altoBarraFija - 8` (leer el alto del `header` fijo o una variable CSS `--alto-barra`); elegir
  el lado con más lugar y fijar `style={{ maxHeight: Math.min(lugar, 0.7 * innerHeight) }}` en vez de la clase fija.
  Si ninguno alcanza para ~3 opciones + buscador, hacer `boton.scrollIntoView({ block: 'center' })` antes de medir.
  Alternativa probada: `@floating-ui/react` con `flip()`, `size()` y `shift()` (padding = alto de la barra).
  Sumar a `e2e/desplegables.spec.ts` un control "la capa flotante entra en la ventana y no queda bajo la barra fija",
  también con letra al 150 %.

### 2. Configuración a pantalla completa: todo en una franja angosta a la izquierda – **Media**
- **Dónde:** `/admin/configuracion`, 1440 px (y 768 px). Coordinador: 2 grupos de **1 solo ícono** cada uno.
- **Qué se ve:** 5 grupos apilados de 1–3 íconos; los íconos ocupan ~30 % del ancho y la página necesita
  desplazamiento vertical (1213 px de alto en una ventana de 900) mientras el 70 % derecho queda vacío. Con un solo
  ícono por grupo, cada título carga un "bloque" de 190 px de alto para un único botón.
- **Regla:** doc 11 §5 y ADR 026 (a pantalla completa usar todo el ancho); §3.1 ritmo de espacios.
- **Recomendación:** poner los grupos uno al lado del otro en pantallas anchas y que cada grilla tome solo lo que
  necesita. En `configuracion/page.tsx`, el contenedor de secciones:
  `<div className="grid gap-x-12 gap-y-8 lg:grid-cols-[repeat(auto-fill,minmax(28rem,1fr))]">` (3 íconos de 8,5rem +
  espacios entran en 28rem), o más simple `flex flex-wrap gap-x-16 gap-y-8` con cada `<section>` `w-full sm:w-auto`.
  Así a 1440 px quedan 3 grupos por fila y toda la pantalla se ve sin desplazar.

### 3. Título centrado en Inicio y alineado a la izquierda en Configuración (y en el resto) – **Media**
- **Dónde:** `/admin` vs `/admin/configuracion`, todos los anchos; más notorio con el encargado (5 íconos) a 1440 px.
- **Qué se ve:** "Inicio" y el saludo están centrados, pero la grilla empieza a la izquierda; con pocos íconos queda
  un bloque cargado a la izquierda bajo un título centrado. Al tocar "Configuración" el título salta a la izquierda
  (usa `Encabezado`), aunque las dos pantallas son "la misma grilla" (ADR 059).
- **Regla:** doc 11 §1.6 (consistente).
- **Recomendación (elegir una):** (a) usar `Encabezado` también en Inicio (título y saludo a la izquierda, como todas
  las pantallas); o (b) centrar la grilla con pistas fijas:
  `grid-cols-[repeat(auto-fill,8.5rem)] justify-center` en `GrillaApps` (sirve para Inicio y Configuración).
  Recomiendo (a): mantiene el ancho completo y no cambia la grilla.

### 4. Títulos de grupo desalineados con los íconos y algo chicos – **Baja**
- **Dónde:** `/admin/configuracion`, todos los anchos.
- **Qué se ve:** "Empresa", "Personas"… arrancan en x = 32 px, pero el primer ícono arranca en x = 69 px (el ícono se
  centra dentro de una celda de 136 px). Los títulos usan `text-lg` (18 px).
- **Regla:** doc 11 §3.2 (`titulo-sm` 20 px para títulos de sección).
- **Recomendación:** `h2` con `text-xl font-semibold` y la sección con `gap-3`; para alinear, una línea de separación
  sutil sirve más que mover el texto: `border-b border-borde pb-2` en el `h2`. (Si se aplica el hallazgo 2, el
  desfase deja de notarse.)

### 5. Grilla de Inicio en celular con letra al 150 %: una sola columna – **Media**
- **Dónde:** `/admin`, 390 px, letra 150 % (también Configuración).
- **Qué se ve:** `minmax(8.5rem,1fr)` crece con la letra (204 px) y en 358 px entra una sola columna: 15 íconos uno
  debajo del otro, ~3.700 px de alto. Nada se corta ni se encima, pero es muy largo.
- **Regla:** doc 11 §4.6 (funcionar con letra grande) y §2 (encontrar rápido).
- **Recomendación:** mínimo de columna que no dependa solo de la letra:
  `grid-cols-[repeat(auto-fill,minmax(min(8.5rem,calc(50%-0.5rem)),1fr))]` (siempre ≥ 2 columnas) y `gap-x-2` en
  celular. Ojo: con 2 columnas y letra grande, "Especialidades"/"Configuración" pueden quedar justas; cambiar
  `[overflow-wrap:anywhere]` por `hyphens-auto` (el `lang="es-AR"` ya está) para que, si parte, parta con guion y no
  en cualquier letra.

### 6. Si nadie es sugerido, la lista muestra solo "Otros" – **Media**
- **Dónde:** `/admin/ordenes/ot-1` › Técnicos, todos los anchos.
- **Qué se ve:** el único título es "Otros" (no hay "Sugeridos" arriba); se lee como si faltara algo.
- **Regla:** doc 11 §1.7 (el sistema informa), §7 (estados vacíos explican).
- **Recomendación:** cuando hay agrupación pero "Sugeridos" queda vacío, mostrar el título "Sugeridos" con una línea
  gris `text-sm text-texto-2 px-3 pb-2` "Nadie cumple todo. Elegí de Otros." (texto nuevo en `es-AR.ts`), o
  directamente no mostrar el título "Otros" cuando es el único grupo (los motivos en gris ya explican).

### 7. El buscador toma el foco al abrir también en celular – **Media**
- **Dónde:** cualquier `Desplegable` en celular (390 px). En `Desplegable.tsx`, `entrada.current?.focus()` al abrir.
- **Qué pasa:** en un celular real esto abre el teclado en pantalla cada vez, aunque la lista tenga 3 o 4 opciones
  (Local, Técnico, Dónde retira); el teclado tapa la mitad de la lista, y el cálculo de "hacia arriba/abajo" se hizo
  antes de que aparezca. (No se puede emular el teclado con Playwright; es un riesgo concreto, no medido.)
- **Regla:** doc 11 §4.5 (el teclado no tapa), §1.4 (pensado para el campo).
- **Recomendación:** enfocar el buscador solo con puntero fino: `if (matchMedia('(pointer: fine)').matches)
  entrada.current?.focus()`, y en táctil enfocar la lista (`aria-activedescendant` igual). Opcional: ocultar
  "Buscar" si hay ≤ 7 opciones.

### 8. "2 elegidas" para equipos y técnicos – **Baja**
- **Dónde:** `/admin/ordenes/nueva` › Equipos ("2 elegidas"); lo mismo en Técnicos y Locales.
- **Regla:** doc 11 §7 (redacción).
- **Recomendación:** texto neutro que concuerde con todo: "Elegiste 2" (o pasar el sustantivo:
  `textos.etiquetas.elegidos`/`elegidas` según la lista).

### 9. Con una sola opción elegida, el nombre aparece dos veces – **Baja**
- **Dónde:** `/admin/ordenes/ot-1` › Técnicos ("Tomás Técnico" en el campo y en la etiqueta de abajo);
  `/admin/usuarios/m-usr-enc` › Locales a cargo ("Palermo Soho" dos veces).
- **Recomendación:** en múltiple, el campo muestra siempre el contador ("Elegiste 1") o "Agregar…" y los nombres
  solo en las etiquetas.

### 10. En opción única opcional no hay forma visible de vaciar – **Baja**
- **Dónde:** `/admin/turnos/nuevo` › Especialidad (opcional), `/admin/ordenes/nueva` › Área (opcional).
- **Qué se ve:** para quitar lo elegido hay que adivinar que se toca otra vez la misma opción.
- **Recomendación:** con `opcional` y valor elegido, un botón ✕ dentro del campo antes del chevrón
  (`size-11 sm:size-8`, nombre accesible "Quitar") o una primera opción "Ninguna".

### 11. Ancho de campos desparejo uno debajo del otro – **Baja**
- **Dónde:** `/admin/usuarios/m-usr-enc` a 1440 px (Rol termina en x = 710, Locales a cargo en x = 629 por
  `max-w-xl`); `/admin/ordenes/nueva` (Local con `max-w-xl` sobre Título a ancho completo).
- **Regla:** doc 11 §4.2 (ancho según el contenido, pero con un criterio común).
- **Recomendación:** usar la misma grilla (`grid gap-5 md:grid-cols-2`) para Rol y Locales a cargo; en Nueva OT,
  Local puede ir en una fila `md:grid-cols-2` junto a otro campo en vez de `max-w-xl`.

### 12. Mezcla de chevrones: `Selector` nativo y `Desplegable` en la misma fila – **Baja**
- **Dónde:** `/admin/ordenes/nueva` y `/admin/ordenes/ot-1` (Prioridad/Atención nativos al lado de Área), entregas
  (Categoría al lado de Artículo).
- **Qué se ve:** dos flechas distintas (la del navegador, chica y pegada al borde, y la de Lucide).
- **Regla:** doc 11 §1.6 (consistente).
- **Recomendación:** en `Selector`, `appearance-none` + `ChevronDown` de Lucide `size-5 text-texto-2` en
  `absolute right-2` y `pr-9`, igual que el `Desplegable`.

## Lo que está bien

- **Sin desbordes:** ningún ancho (390/768/1440, 100 % y 150 %) tiene desplazamiento horizontal en Inicio,
  Configuración, Tablero, Técnicos ni Herramientas; ningún texto se sale de su caja.
- **Inicio:** de 28 a 15 íconos; el orden se entiende (lo que se mira → trabajo → lugares → personas → materiales) y
  "Configuración" al final con ícono gris neutro se distingue sin romper la grilla. A 768 px queda 4×4 parejo.
- **Íconos:** blanco sobre todos los fondos ≥ 4,86:1 (el más justo, Órdenes `#017e84`); área táctil del ícono
  171×112 px en celular y 139×112 px en escritorio.
- **Botones nuevos de encabezado** ("Reportes", "Turnos", "Auditorías"): mismo componente secundario que
  "Especialidades" y "Qué tiene cada uno" (ícono + texto, una línea, relleno 16 px, 40 px en escritorio y 44 px en
  celular); la acción principal queda última y en color marca. En celular se acomodan en filas sin encimarse.
- **Desplegable:** buscador arriba con foco visible; "+ Nuevo local / equipo / especialidad" fijo abajo con
  separador, en color marca; casillas redondas (única) y cuadradas (múltiple); nombres largos ("Recoleta Shopping
  Gastronómico Patio Norte") pasan a 2 líneas dentro de la lista como pide §4.2; motivos en `text-sm text-texto-2`
  con 7,85:1 de contraste; la capa tiene sombra y borde, se distingue bien del contenido de abajo; abre hacia arriba
  cuando corresponde (Equipos en Nueva OT, Locales a cargo en celular).
- **Etiquetas con ✕:** 44 px de alto y ✕ de 44×44 en celular, 32 px en escritorio; recortan con "…" y `title`.
- **Contraste general:** `texto-2` 7,1–7,9:1, marca sobre blanco 7,2:1, borde de campo 4,8:1.

## Cómo se probó

Scripts de Playwright (Chromium, `deviceScaleFactor` 1) en
`/tmp/claude-0/s/504940315191/scratchpad/diseno/` (`s1.js` … `s10.js`): capturas de página completa por ancho, listas
abiertas, letra al 150 % (`html{font-size:150%}`) y medición del rectángulo de `[data-flotante]` contra la ventana.
