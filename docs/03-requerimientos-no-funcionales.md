# 03 – Requerimientos no funcionales

## RNF-SEG – Seguridad

| Código | Requerimiento |
|--------|---------------|
| RNF-SEG-01 | Aislamiento total entre empresas: ningún usuario puede leer ni modificar datos de una empresa a la que no pertenece. Se garantiza en la **base de datos** (RLS), no solo en la interfaz. |
| RNF-SEG-02 | Toda tabla con datos de negocio tiene RLS activado y al menos una prueba automática de aislamiento. |
| RNF-SEG-03 | Comunicación cifrada (HTTPS/TLS) en todos los canales. Datos en reposo cifrados por el proveedor. |
| RNF-SEG-04 | Contraseñas gestionadas por el proveedor de autenticación (nunca en tablas propias). Sin doble verificación (ADR 033). |
| RNF-SEG-05 | Archivos en almacenamiento privado; acceso solo con URLs firmadas de corta duración (ej. 10 min). |
| RNF-SEG-06 | Validación de entrada en cliente **y** servidor con los mismos esquemas. Límite de tamaño y tipo de archivo verificado en servidor. |
| RNF-SEG-07 | La clave de servicio (acceso total a la base) nunca llega al navegador ni a la app; solo se usa en funciones de servidor. |
| RNF-SEG-08 | Secretos únicamente en gestores de secretos (Vercel, GitHub Actions, Supabase). Nunca en el repositorio. |
| RNF-SEG-09 | Límite de intentos de inicio de sesión y de llamadas a la API (rate limiting). |
| RNF-SEG-10 | Dependencias revisadas automáticamente (Dependabot) y análisis estático de seguridad (CodeQL) en cada cambio. |
| RNF-SEG-11 | Registros de firma, entregas, visitas y auditoría son inmutables (sin UPDATE/DELETE permitidos por RLS ni triggers). |
| RNF-SEG-12 | Cabeceras de seguridad web (CSP, HSTS, X-Frame-Options) en el panel. |

## RNF-PRIV – Privacidad y datos personales

| Código | Requerimiento |
|--------|---------------|
| RNF-PRIV-01 | Cumplir la Ley 25.326 de Protección de Datos Personales (Argentina): finalidad informada, consentimiento, acceso y rectificación. |
| RNF-PRIV-02 | Términos y condiciones versionados; aceptación registrada por usuario (fecha, hora, versión, dispositivo). |
| RNF-PRIV-03 | La ubicación se toma solo en acciones definidas y consultas a demanda; no hay seguimiento continuo. |
| RNF-PRIV-04 | Para publicar en tiendas: pantalla de aviso destacado sobre ubicación en segundo plano (exigencia de Google Play / App Store). |
| RNF-PRIV-05 | Retención: las posiciones del seguimiento GPS se guardan 15 días y después se borran solas (ADR 047). Fotos y archivos: sin vencimiento por ahora. |

## RNF-DIS – Disponibilidad y respaldo

| Código | Requerimiento |
|--------|---------------|
| RNF-DIS-01 | Disponibilidad objetivo 99,5 % mensual para panel y API. |
| RNF-DIS-02 | Copias de seguridad diarias automáticas; restauración a un punto en el tiempo cuando el plan lo permita. |
| RNF-DIS-03 | Prueba de restauración documentada al menos una vez por trimestre. |
| RNF-DIS-04 | Monitoreo de errores (Sentry o equivalente) en web, app y funciones de servidor, con alertas. |

## RNF-REN – Rendimiento y escala

| Código | Requerimiento |
|--------|---------------|
| RNF-REN-01 | Pantallas de listado responden en menos de 2 s con 10.000 registros (paginación en servidor). |
| RNF-REN-02 | Diseñado para al menos 50 empresas, 2.000 locales, 50.000 equipos y 500 técnicos sin cambiar la arquitectura. |
| RNF-REN-03 | Fotos comprimidas en el celular antes de subir (ej. máx. 1600 px, calidad 80 %). |
| RNF-REN-04 | Consulta de ubicación a demanda: respuesta típica en menos de 30 s cuando el celular tiene señal. |

## RNF-OFF – Funcionamiento sin conexión (app de técnicos)

| Código | Requerimiento |
|--------|---------------|
| RNF-OFF-01 | La app descarga las OTs asignadas, sus formularios y datos de locales/equipos necesarios. |
| RNF-OFF-02 | Todo lo hecho sin conexión se guarda en una cola local cifrada y se sincroniza en orden al recuperar señal. |
| RNF-OFF-03 | Cada operación tiene un identificador único generado en el celular para evitar duplicados al reintentar. |
| RNF-OFF-04 | El usuario ve claramente qué está pendiente de sincronizar. |
| RNF-OFF-05 | Conflictos (ej. OT reasignada mientras el técnico estaba sin señal) se resuelven con reglas definidas y se informan. |

## RNF-USA – Usabilidad y accesibilidad

Detalle completo y reglas verificables en [11 – Diseño y experiencia de usuario](11-diseno-y-experiencia-de-usuario.md).

| Código | Requerimiento |
|--------|---------------|
| RNF-USA-01 | Interfaz en español (Argentina), preparada para otros idiomas. |
| RNF-USA-02 | Panel usable en computadora y tablet; portal de encargados y app pensados para celular. |
| RNF-USA-03 | Accesibilidad WCAG 2.1 AA: contraste, tamaños de toque, compatibilidad con lectores de pantalla. |
| RNF-USA-04 | Textos simples y cortos; íconos con etiqueta; botones grandes en la app (uso con guantes o manos ocupadas). |
| RNF-USA-05 | Compatible con funciones de lectura en voz alta del sistema operativo. |

## RNF-MAN – Mantenibilidad

| Código | Requerimiento |
|--------|---------------|
| RNF-MAN-01 | TypeScript en modo estricto en todo el código; tipos de la base de datos generados automáticamente. |
| RNF-MAN-02 | Pruebas automáticas obligatorias en CI (unitarias, de base de datos/RLS y de extremo a extremo). |
| RNF-MAN-03 | Cambios de base de datos solo mediante migraciones versionadas en el repositorio. |
| RNF-MAN-04 | Documentación actualizada en el mismo cambio que modifica el comportamiento. |
| RNF-MAN-05 | Archivo `CLAUDE.md` con contexto y reglas para trabajar con Claude Code. |

## RNF-COMP – Compatibilidad

| Código | Requerimiento |
|--------|---------------|
| RNF-COMP-01 | Panel: últimas 2 versiones de Chrome, Edge, Safari y Firefox. |
| RNF-COMP-02 | App: Android 10 o superior, iOS 16 o superior. |
