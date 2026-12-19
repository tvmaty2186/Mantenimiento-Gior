# 09 – Proceso y calidad

## 1. Flujo de trabajo con Git

- `main`: siempre estable y desplegable a producción. Protegida: solo se modifica por Pull Request con CI aprobado.
- Ramas de trabajo cortas por tarea: `feat/…`, `fix/…`, `docs/…` (o las ramas que asigne Claude Code).
- Cada PR: descripción, requerimientos que cubre (códigos RF/RNF), capturas si cambia la interfaz, checklist de seguridad.
- Commits pequeños y descriptivos, en español.

## 2. Pruebas

| Tipo | Herramienta | Qué cubre | Cuándo |
|------|-------------|-----------|--------|
| Unitarias | Vitest | Validaciones, motor de formularios, recurrencias, cálculo de distancias | Cada PR |
| Base de datos | pgTAP (`supabase test db`) | **RLS y aislamiento entre empresas**, permisos por alcance, inmutabilidad, transacciones de entrega | Cada PR |
| Extremo a extremo web | Playwright | Flujos completos del panel y portal | Cada PR (principales) / nocturno (completo) |
| App móvil | Maestro / pruebas en dispositivo | Login, OT, formulario sin conexión, check-in | Antes de cada versión de la app |
| Seguridad | CodeQL, Dependabot, escaneo de secretos, revisión de seguridad | Vulnerabilidades | Cada PR |

**Regla:** ningún cambio en tablas, permisos o RLS se acepta sin su prueba pgTAP.

### 2.1 Pruebas del panel rápidas (ADR 124)
- Las e2e están en dos grupos de Playwright: **flujos** (cambian datos de la demo, que vive en la memoria del
  servidor: van de a uno y en orden) y **diseno** (`diseno.spec.ts`, solo miran pantallas: van de a 4).
- **Mientras se trabaja:** `pnpm --filter @gior/web e2e:cambios` corre solo lo que tocan los archivos cambiados
  respecto de `origin/main`: las pruebas que visitan las pantallas tocadas y sus controles de diseño, y las pruebas
  modificadas. Si cambió algo compartido (componentes, `lib`, `packages/ui` salvo los textos, `packages/shared`,
  configuración), corre todo. Con `--ver` muestra qué correría sin correrlo. Un arreglo común: ~1 minuto.
- **Antes de unir a `main`:** se sube la rama y GitHub corre **solo lo que corresponde a lo cambiado**:

  | Qué cambió | Qué corre en GitHub |
  |---|---|
  | Solo `docs/` o archivos `.md` | Nada |
  | Código (app, panel, paquetes) | Tipos y pruebas unitarias (~1 min) |
  | `supabase/` (migraciones, pgTAP) | Pruebas de la base |
  | Una pantalla del panel | Sus e2e y sus controles de diseño (lo que elige `e2e:cambios`) |
  | Algo compartido del panel o los workflows | Todas las e2e (~6 min, flujos y diseño a la vez) |

  Con el CI de la rama en verde se une a `main`; si falla, se arregla en la rama y nada roto llega a producción.
  Al unir, el mismo commit no se vuelve a probar en `main`. No se corre la tanda completa también en la sesión.
- **Todas las noches (03:17)** GitHub corre TODO, por si algo se escapó; si falla, GitHub avisa por mail al dueño
  y se arregla primero. También se puede correr todo a mano: Actions › CI › *Run workflow*.
- `pnpm --filter @gior/web e2e` (todo, ~11 min) queda para cuando GitHub no esté disponible o para investigar una falla.
- Una prueba que falla "a veces" se arregla en el momento (no se tapa con reintentos).

## 3. CI/CD (GitHub Actions)

1. Instalar dependencias con caché.
2. `pnpm lint` y `pnpm typecheck`.
3. `pnpm test` (unitarias).
4. Levantar Supabase local, aplicar migraciones desde cero y correr `supabase test db`.
5. Pruebas e2e principales con Playwright.
6. Vercel crea un **preview** por PR.
7. Al fusionar en `main`: migraciones a producción (con aprobación manual) y despliegue de la web.
8. App móvil: builds con EAS Build; actualizaciones menores por EAS Update.

## 4. Migraciones de base de datos

- Solo por archivos en `supabase/migrations/`, nunca cambios manuales en producción.
- Cada migración debe poder aplicarse sobre una base vacía (CI lo verifica).
- Cambios destructivos (borrar columnas) en dos pasos: dejar de usar → eliminar en una versión posterior.
- Tipos TypeScript regenerados en el mismo PR.

## 5. Definición de "terminado"

Una tarea está terminada cuando:
- [ ] Cumple los criterios de aceptación de su requerimiento.
- [ ] Tiene pruebas automáticas y CI está verde.
- [ ] Toda tabla nueva tiene RLS, auditoría y prueba de aislamiento.
- [ ] Textos de interfaz en español, claros y accesibles.
- [ ] La documentación en `docs/` está actualizada si cambió algún comportamiento o decisión.
- [ ] Fue revisada (revisión de código y, si toca seguridad, revisión de seguridad).

## 6. Trabajo con Claude Code

El sistema se desarrolla y mantiene con fuerte apoyo de Claude Code. Para que cada sesión sea efectiva y segura:

- **`CLAUDE.md`** en la raíz (y en cada app) con: resumen del producto, estructura, comandos, convenciones,
  reglas de seguridad y enlaces a estos documentos.
- **Empezar cada tarea** leyendo el documento relevante de `docs/` y los códigos RF/RNF involucrados.
- **Planificar antes de cambios grandes** (modo planificación) y pedir aprobación.
- **Cambios chicos y verificables:** un PR por funcionalidad, con pruebas.
- **Decisiones nuevas** se registran como ADR en `docs/decisiones/`.
- **Nunca** usar la clave de servicio en código de cliente, desactivar RLS, ni saltear pruebas para que CI pase.

## 7. Monitoreo y operación

- Sentry en web, app y funciones: alertas por errores nuevos.
- Registro de tareas programadas (preventivos generados, notificaciones enviadas) con alertas si fallan.
- Revisión mensual: backups, dependencias, alertas de seguridad, uso de los planes de los proveedores.

## 8. Método de trabajo con agentes de IA

### 8.1 Roles

| Rol | Quién | Responsabilidad |
|-----|-------|-----------------|
| Dueño del producto | Persona responsable de Gior | Decide prioridades, prueba cada fase terminada en staging y aprueba lo que pasa a `main` |
| Gerente | Sesión principal de Claude Code | Divide la fase en tareas chicas, define primero los contratos comunes (migraciones, permisos, tipos, nombres), reparte, integra y mantiene la documentación |
| Constructores | Agentes de Claude Code (2 a 4 en paralelo) | Una tarea cada uno, en su propia rama, con código **y** pruebas |
| Revisor | Agente distinto del que construyó | Revisión de código, seguridad (`/security-review`) y diseño (lista de §13 del doc 11) |
| Árbitro | CI en GitHub Actions | Si una prueba falla, el cambio no entra, sin excepciones |

### 8.2 Cuándo paralelizar

- **Fase 0: un solo agente, secuencial.** Todo depende de la base (auth, roles, permisos, RLS, sistema de diseño).
- **Desde la Fase 1:** paralelizar solo tareas independientes (módulos que no comparten archivos ni migraciones).
- Máximo 3–4 constructores simultáneos: más agentes aumentan conflictos y consumo sin ganar velocidad real.

### 8.3 Reglas para evitar choques

- El gerente define y fusiona **primero** los contratos compartidos (tablas, permisos del catálogo, tipos) y recién
  después lanza a los constructores.
- El gerente **asigna los nombres/números de migración**; cada constructor solo crea las migraciones que le tocan.
- Dos tareas que tocan los mismos archivos se hacen en secuencia, no en paralelo.
- Cada constructor lee `CLAUDE.md` y la sección de `docs/` de su módulo antes de empezar.
- Ningún agente fusiona su propio trabajo en `main`.

### 8.4 Ciclo de una tarea

1. **Gerente** crea la tarea: objetivo, requerimientos (códigos RF/RNF), archivos que puede tocar, criterios de aceptación.
2. **Constructor** la implementa en su rama, con pruebas, y abre PR.
3. **CI** corre lint, tipos, pruebas unitarias, de base de datos, e2e y controles de diseño.
4. **Revisor** revisa; si hay observaciones, vuelve al constructor.
5. **Gerente** integra y actualiza la documentación si cambió algo.
6. **Al cierre de cada fase**, el dueño del producto prueba en staging y aprueba el pase a producción.
