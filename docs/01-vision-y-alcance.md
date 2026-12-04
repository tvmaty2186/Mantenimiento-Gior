# 01 – Visión y alcance

## 1. Problema

El mantenimiento de equipos en locales gastronómicos (heladeras, cámaras de frío, hornos, freidoras, campanas,
instalaciones de gas y eléctricas, etc.) se gestiona hoy con planillas, mensajes y papeles. Esto provoca:

- Falta de trazabilidad: no queda registro confiable de qué se hizo, quién, cuándo y dónde.
- Mantenimientos preventivos olvidados o vencidos.
- Tickets de los locales que se pierden o se responden tarde.
- Entregas de herramientas, repuestos y elementos de protección personal (EPP) firmadas en papel o sin firmar.
- Imposibilidad de verificar que el técnico estuvo realmente en el local.

## 2. Objetivo del producto

Un sistema **digital, seguro y auditable** que cubra todo el ciclo del mantenimiento:
desde que un encargado reporta un problema o vence una tarea preventiva, hasta que el técnico la resuelve en el local,
con evidencia (formularios, fotos, firmas, ubicación) y con control de los materiales que usó.

### Objetivos medibles (a validar en operación)

- 100 % de las entregas de materiales con firma digital (cero papel).
- 100 % de las intervenciones con check-in/check-out geolocalizado.
- Cumplimiento del plan preventivo visible en tiempo real por local y por equipo.
- Tiempo entre ticket creado y técnico asignado medible y en baja.

## 3. Usuarios (perfiles típicos)

Los roles son **configurables** (ver doc 06). Estos son los perfiles de uso esperados:

| Perfil | Usa | Necesidades principales |
|--------|-----|-------------------------|
| Superadministrador (Gior) | Panel web | Alta de empresas, configuración global, soporte |
| Administrador de empresa | Panel web | Usuarios, roles, locales, equipos, formularios, reportes |
| Coordinador / Despacho | Panel web | Recibir tickets, crear y asignar órdenes, agenda, consultar ubicación de técnicos |
| Técnico | App móvil | Ver sus órdenes, check-in/out, completar formularios, pedir materiales, firmar recepciones |
| Encargado de local / Gerente | Portal web (celular) | Crear tickets, seguir su estado, firmar conformidad del trabajo |
| Pañolero / Suministro | Panel web | Stock, preparar y entregar materiales, herramientas asignadas |
| Compras | Panel web | Recibir solicitudes sin stock derivadas y actualizar su estado |
| Solo lectura / Auditor | Panel web | Consultar información y reportes |
| Agente de IA (futuro) | API interna | Clasificar tickets, sugerir asignaciones, responder encargados (con aprobación humana) |

## 4. Alcance

Incluido:

1. Estructura: empresas, locales (con geolocalización), equipos (con QR), áreas de gestión.
2. Usuarios, roles y permisos configurables.
3. Constructor de formularios editable (secciones y todo tipo de campos).
4. Órdenes de trabajo preventivas y correctivas, agenda y asignación.
5. Planes de mantenimiento preventivo con frecuencias diaria, semanal, mensual, trimestral, semestral y anual.
6. Tickets creados por encargados de local, con revisión y reasignación por administración.
7. App de técnicos: notificaciones, sin conexión, fotos, archivos, firma, GPS obligatorio.
8. Control de presencia: check-in/check-out, sello de ubicación, consulta de ubicación a demanda.
9. Solicitudes de repuestos, herramientas, EPP, servicios e insumos, con derivación por áreas.
10. Stock (artículos, depósitos, movimientos), herramientas asignadas por técnico, EPP por técnico.
11. Entregas y devoluciones con firma digital y comprobante PDF.
12. Gestión de documentación (manuales, habilitaciones, certificados con vencimiento).
13. Reportes y tableros.
14. Auditoría completa.

## 5. Fuera de alcance (por ahora)

- **Módulo de compras** (proveedores, órdenes de compra, cotizaciones): Compras es solo un área a la que se
  derivan solicitudes y que actualiza su estado.
- **Registro de costos** de repuestos, mano de obra o mantenimiento.
- Facturación, liquidación de sueldos, integración contable.
- Seguimiento continuo del recorrido de los técnicos (solo se toma ubicación en acciones puntuales y consultas a demanda).

Estos puntos pueden sumarse en el futuro; el diseño no los impide.

## 6. Supuestos

- Los técnicos usan celulares Android o iPhone con datos móviles, aunque pueden quedar sin señal en algunos sectores.
- Cada empresa cliente tiene sus propios locales; los datos de una empresa no deben ser visibles para otra.
- El sistema se desarrolla y mantiene con fuerte apoyo de Claude Code.

## 7. Glosario

| Término | Significado |
|---------|-------------|
| Empresa | Cliente gastronómico (cadena, grupo) que tiene uno o más locales |
| Local / Sucursal | Establecimiento físico con dirección y ubicación geográfica |
| Equipo | Activo a mantener dentro de un local (heladera, horno, campana…) |
| Área de gestión | Categoría técnica configurable (Refrigeración, Gas, Electricidad…) |
| OT | Orden de trabajo: unidad de trabajo asignada a un técnico |
| Preventivo | Mantenimiento programado por un plan recurrente |
| Correctivo | Mantenimiento por falla o pedido (normalmente desde un ticket) |
| Ticket | Pedido de mantenimiento creado por un encargado de local |
| Formulario | Plantilla configurable de campos que se completa en una tarea |
| Solicitud | Pedido de un técnico: repuesto, herramienta, EPP, servicio, insumo |
| EPP | Elementos de protección personal (guantes, calzado, anteojos…) |
| Pañol | Depósito de herramientas y materiales |
| Entrega | Acto de dar un material a un técnico, con firma digital |
| Check-in / Check-out | Registro de llegada y salida del técnico al local, con GPS |
| Remito / Conformidad | Documento que firma el encargado del local al terminar un trabajo |
| RLS | Row Level Security: reglas de la base de datos que limitan qué filas ve cada usuario |
| ADR | Architecture Decision Record: registro de una decisión técnica |
