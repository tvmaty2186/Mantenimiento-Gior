# 13 – Manual de usuario y material para los videos tutoriales

**Estado:** vigente desde 2026-12-05 (ADR 031).
**Para quién:** ingeniería y experiencia de usuario (UX). Cada sesión que cambie una pantalla lee esta sección.

## 1. Para qué

La empresa va a tener un **manual de integración en video**: tutoriales cortos (1–2 min, una acción por video)
para cada perfil. Los videos se hacen en otro repositorio (`tvmaty2186/gior-videos`, ver su `BITACORA-VIDEOS.md`)
y salen de dos cosas que produce este repo:

1. **El manual técnico de usuario** (`docs/manual/`): la fuente de verdad de qué hace cada pantalla, cada botón y
   cada acción. Cada ficha del manual se convierte en el guion de un video.
2. **Material para grabar**: datos de demostración completos y capturas automáticas de cada paso.

Los videos se empiezan cuando el sistema esté terminado. **El manual y el material se preparan desde ahora**, a
medida que se construye cada pantalla, para que nunca quede desactualizado.

## 2. Regla: el manual se actualiza en el mismo cambio

- Toda pantalla, botón, campo, estado o mensaje **nuevo o modificado** actualiza su ficha en `docs/manual/` en el
  **mismo commit/PR**. Un cambio de interfaz sin su ficha actualizada no está terminado (lo controla el revisor).
- Si se borra una función, se borra su ficha y se anota en `docs/manual/NOVEDADES.md`.
- Toda modificación del manual se anota en `docs/manual/NOVEDADES.md` (fecha, ficha, qué cambió). Así el equipo de
  videos sabe qué tutoriales rehacer.

## 3. Cómo es el manual

Técnico y detallado: **cada botón tiene su explicación**. Estructura:

```
docs/manual/
  README.md                 índice por perfil y plantilla de ficha
  NOVEDADES.md              registro de cambios del manual (para rehacer videos)
  gestion/                  panel web: administrador, coordinador, supervisor
    00-ingreso-y-navegacion.md
    tickets.md, ordenes.md, agenda.md, planes.md, seguimiento.md, entregas.md, turnos.md, planilla-turnos.md, mi-legajo.md,
    tecnicos.md, locales.md, equipos.md, stock.md, documentos.md, formularios.md,
    areas.md, sitios.md, importar.md, roles.md, tablero.md
  encargados/               portal de encargados de local
  tecnicos/                 app de técnicos (cuando exista apps/mobile; mientras, lo que use la web)
```

Cada archivo describe **una pantalla** con:

1. **Para qué sirve** (1–2 líneas) y **quién la ve** (perfil y permiso exacto de `permisos.ts`).
2. **Cómo se llega**: menú › submenú, ruta (`/admin/tickets`).
3. **Qué hay en la pantalla**: cada botón, filtro, columna, pestaña y campo, con
   *texto exacto que se ve* → *qué hace* → *cuándo está deshabilitado o no aparece*.
4. **Acciones paso a paso** (una sección por acción: "Crear un ticket", "Asignar un técnico", "Cerrar una orden"…):
   pasos numerados con el texto exacto de cada botón, datos de ejemplo para cada campo, resultado esperado
   (mensaje, cambio de estado, notificación que sale).
5. **Estados y reglas** que afectan la pantalla (enlazar a `07-flujos-y-estados.md`).
6. **Errores y mensajes**: texto exacto de cada mensaje de error/aviso y qué hacer.
7. **Captura**: nombre del paso de captura correspondiente (ver § 4).

Los textos se copian de `packages/ui/src/textos/es-AR.ts`: el manual nunca inventa nombres de botones.

## 4. Material para los videos (qué necesita el equipo de videos)

| # | Qué | Detalle |
|---|---|---|
| 1 | **Datos demo completos** | El modo demo (`GIOR_MODO_DEMO=1`) tiene que mostrar cada pantalla con datos verosímiles y **en todos sus estados** (ticket nuevo, asignado, en curso, resuelto, cerrado; orden con fotos, firma, formulario respondido; stock bajo mínimo; etc.). Nombres de ejemplo (nada de clientes reales). Usuarios demo para cada perfil, incluido el técnico y el encargado. |
| 2 | **Modo captura** | Variable `GIOR_MODO_CAPTURA=1` (junto con el demo) que oculta el cartel "Modo demostración" y muestra la empresa como "Tu empresa". Hoy el video de ingreso lo resuelve borrando el cartel con JavaScript (`gior-videos/scripts/capturas-tutorial-ingreso.js`); es frágil. |
| 3 | **Capturas automáticas por paso** | Un script Playwright (`pnpm --filter @gior/web capturas`) que recorre cada acción del manual y guarda, por paso, una imagen a **1440×810 con escala 2** y un `posiciones.json` con la caja (`x, y, width, height`) de cada botón o campo que se toca. Salida en `apps/web/capturas/<perfil>/<pantalla>/<accion>/NN-paso.png` (no se versiona). El nombre del paso coincide con el de la ficha del manual. Reutilizar los flujos de `apps/web/e2e`. |
| 4 | **Selectores estables** | Botones y campos con nombre accesible fijo (texto o `aria-label`) para que el script de capturas y los e2e no se rompan con cambios de estilo. |
| 5 | **Celular** | Cuando exista `apps/mobile`: lo mismo (datos demo, capturas por paso, en tamaño de teléfono 390×844). Mientras tanto, el portal de encargados se captura en tamaño teléfono además de escritorio. |
| 6 | **Novedades** | `docs/manual/NOVEDADES.md` al día (§ 2). |

## 5. Estrategia de los videos (para referencia)

- Tres recorridos de integración: **Encargados** (3–4 videos: ingresar, pedir un arreglo, seguir el pedido, conformidad),
  **Técnicos** (5–6: ingresar, órdenes del día, ejecutar con fotos y formularios, cerrar, turnos, entregas) y
  **Gestión** (12–15: una por pantalla/acción principal, del tablero a roles y permisos).
- Cada video = una ficha/acción del manual. Misma intro y mismo cierre. Voz en off argentina, subtítulos,
  pantallas reales con zoom y mouse animado.
- Orden: encargados → gestión → técnicos. Se empieza cuando el sistema esté terminado.
