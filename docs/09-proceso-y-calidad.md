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
