# Documento de Ingeniería de Software – Sistema de Gestión de Mantenimiento Gior

**Versión:** 0.1 (borrador aprobado para iniciar desarrollo)
**Fecha:** 2026-12-04
**Estado:** Aprobado el alcance general. Los detalles de cada módulo se refinan al comenzar su fase.

Este conjunto de documentos describe **qué** se va a construir, **cómo** se va a construir y **en qué orden**.
Es la referencia para el equipo y para las sesiones de trabajo con Claude Code: antes de cambiar el sistema,
se lee la sección que corresponde; si una decisión cambia, se actualiza el documento en el mismo cambio.

## Índice

> **¿Dónde está la base, el panel o una cuenta?** Ver la [Bitácora del proyecto](BITACORA.md) (el detalle por fecha de diciembre de 2026 está en [bitacora/detalle-diciembre-2026.md](bitacora/detalle-diciembre-2026.md)).

| Nº | Documento | Contenido |
|----|-----------|-----------|
| 01 | [Visión y alcance](01-vision-y-alcance.md) | Problema, objetivos, usuarios, alcance, fuera de alcance, glosario |
| 02 | [Requerimientos funcionales](02-requerimientos-funcionales.md) | Qué debe hacer el sistema, módulo por módulo (RF-xxx) |
| 03 | [Requerimientos no funcionales](03-requerimientos-no-funcionales.md) | Seguridad, rendimiento, disponibilidad, sin conexión, accesibilidad (RNF-xxx) |
| 04 | [Arquitectura](04-arquitectura.md) | Tecnologías, componentes, estructura del repositorio, integraciones |
| 05 | [Modelo de datos](05-modelo-de-datos.md) | Entidades, relaciones y reglas de los datos |
| 06 | [Seguridad, roles y permisos](06-seguridad-roles-permisos.md) | Roles configurables, permisos, RLS, auditoría, privacidad |
| 07 | [Flujos y estados](07-flujos-y-estados.md) | Ciclos de vida: órdenes, tickets, solicitudes, entregas, visitas |
| 08 | [Plan de desarrollo](08-plan-de-desarrollo.md) | Fases, entregables y criterios de aceptación |
| 09 | [Proceso y calidad](09-proceso-y-calidad.md) | Ramas, pruebas, CI/CD, entornos, trabajo con Claude Code |
| 10 | [Backend y manejo de datos](10-backend-y-datos.md) | Operaciones, sincronización sin conexión, concurrencia, escala, trazabilidad, ciclo cerrado, backups |
| 11 | [Diseño y experiencia de usuario](11-diseno-y-experiencia-de-usuario.md) | Sistema de diseño, reglas de textos y botones, accesibilidad, redacción, patrones por app, controles automáticos |
| 12 | [Puesta en marcha](12-puesta-en-marcha.md) | Cuentas, secretos, publicar la base, primer usuario, panel en Vercel |
| 13 | [Manual y material para videos](13-manual-y-material-para-videos.md) | Manual técnico de usuario (`manual/`), material para los videos tutoriales |
| – | [Integraciones pendientes](integraciones/) | Servicios externos estudiados y todavía no construidos: [sensores IoT de ESP Design](integraciones/espdesign-sensores.md) |
| – | [Google Play](google-play/README.md) | Textos, imágenes y respuestas para publicar la app |
| – | [Decisiones (ADR)](decisiones/) | Registro de decisiones de arquitectura y sus motivos |

## Resumen en pocas líneas

- **Tres aplicaciones:** panel web de gestión, aplicación móvil de técnicos y portal web de encargados de local.
- **Jerarquía:** Empresa → Locales → Equipos → Tareas, con formularios 100 % configurables.
- **Mantenimiento** preventivo (planes recurrentes) y correctivo (tickets y órdenes de trabajo).
- **Técnicos:** notificaciones, agenda, formularios con fotos y archivos, firma digital, check-in/check-out con GPS.
- **Solicitudes** de repuestos, herramientas, EPP, servicios e insumos, con stock y derivación a Pañol/Suministro/Compras.
- **Roles y permisos configurables** desde el panel; seguridad aplicada en la base de datos.
- **Preparado** para mantenerse con Claude Code y para sumar un agente de IA.
