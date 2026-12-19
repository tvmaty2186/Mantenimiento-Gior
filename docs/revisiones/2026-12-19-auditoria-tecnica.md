# Auditoría técnica del panel de administración – 19/12/2026

Revisión completa del panel (`apps/web`, rutas `/admin` y `/local`), la base de producción (Supabase), el servidor
(Vercel) y el repositorio. Pedido de la dueña: "que todo esté funcionando bien, que no haya errores, nada mal
programado ni código viejo molestando".

## Resumen
| Área | Estado |
|---|---|
| Pruebas | ✅ 1182 de punta a punta, 255 unitarias y todas las de base (pgTAP) en verde (corridas en este entorno) |
| Tipos (TypeScript) | ✅ Sin errores en panel, app y paquetes |
| Seguridad de datos | ✅ Todas las tablas con seguridad por filas; todas las funciones protegidas con `search_path` fijo |
| Permisos de pantallas | ✅ Las 102 pantallas y las descargas (Excel, archivos, plantillas) controlan permisos |
| Errores en producción | ✅ No hay errores nuevos desde el 18/12; los anteriores ya están corregidos |
| Tareas automáticas | ✅ 9 tareas programadas activas, ninguna falla en 7 días |
| Datos | ✅ Sin tickets ni OT en estados inconsistentes |
| **CI de GitHub** | ❌ **No corre desde el 19/12: problema de pago de la cuenta de GitHub** |
| Dependencias | ✅ sin altas desde el 19/12 (zod 4, ADR 120); 5 moderadas (solo en herramientas de la app) |
| Código sin uso | ✅ Las 3 funciones sin uso ya se borraron |
| Rendimiento a futuro | ⚠️ Algunas pantallas traen todo y filtran en el panel; las 23 reglas de la base ya se optimizaron |

## 1. Urgente
### 1.1 El CI de GitHub no corre (cuenta de GitHub)
Desde la publicación del ADR 117 (19/12), las 5 últimas corridas del CI terminan en 4 segundos con:
"The job was not started because recent account payments have failed or your spending limit needs to be increased".
No es un error del código (todas las pruebas pasan acá), pero **sin CI nadie controla automáticamente lo que se
publica**. Arreglo: el dueño de la cuenta `tvmaty2186` entra a GitHub › Settings › Billing and plans y regulariza el
pago o sube el límite de gasto de Actions.

## 2. Errores registrados en producción (últimos 10 días)
| Error | Dónde | Cuándo | Estado |
|---|---|---|---|
| `Cannot read properties of undefined (reading 'nombre')` (16 veces) | Formulario "Recorrida general del local" | 18/12 15:30 | Resuelto: se guardó el formulario con preguntas nuevas (Tareas, Equipos del local) mientras todavía estaba publicada la versión anterior del panel, que no las conocía. Minutos después se publicó la nueva. No volvió a pasar |
| `PGRST200 tickets_unido_a_id_fkey` (6) | Tablero y Tickets | 05/12–14/12 | Resuelto el 14/12 (la base no recargaba el esquema después de una migración) |
| `permission denied for table empresas` (4) | Inicio | 15/12 | No volvió a pasar; fue una sesión vencida durante una publicación |
| React #441 (10) | Inicio, Tablero, Tickets | 14/12–15/12 | No volvió a pasar desde el 15/12 |
| "No se pudo reportar el error del servidor" (3) | Inicio | 14/12 | No volvió a pasar |

## 3. Seguridad
- ✅ RLS (seguridad por filas) activado en todas las tablas de `public`.
- ✅ Ninguna función `security definer` sin `search_path` fijo.
- ✅ Funciones que puede usar alguien sin sesión (anon), todas a propósito: ingresar con usuario, logo/marca del
  sistema, reportar errores y verificar una credencial con QR. La quinta (`rls_auto_enable`) es de Supabase y no se
  puede ejecutar por la API (es un disparador de eventos).
- ⚠️ **Protección de contraseñas filtradas apagada** (Supabase Auth). Recomendación: Supabase › Authentication ›
  Providers › Email › "Leaked password protection" (necesita plan Pro).
- ✅ ~~`zod` 3.25 tiene una vulnerabilidad alta (validar listas enormes puede agotar la memoria). Riesgo bajo: solo
  usuarios con sesión mandan formularios. Arreglo: pasar a zod 4 (cambio mayor, hay que probar todos los formularios).~~ Hecho el 19/12 (ADR 120).
- ℹ️ Moderadas en `minimatch` y `css-what`: vienen de Expo y de react-native-svg (herramientas de la app), no del panel.
- ℹ️ 30 tablas con RLS y sin reglas: son las particiones de auditoría y tablas internas; nadie las lee desde la API,
  está bien así.

## 4. Código viejo o sin uso
- Funciones exportadas que nadie usaba: `resumenTurno` (`lib/turnos.ts`), `MODALIDAD_HERRAMIENTA`
  (`componentes/estados.ts`) y `reiniciarDemo` (`lib/datos/demo.ts`). **Ya se borraron** (19/12).
- Unas 20 exportaciones más solo se usan dentro de su propio archivo (no molestan; se puede sacar el `export`).
- ~~`postcss` y `tailwindcss` sin declarar~~: falsa alarma de la herramienta. El panel declara `tailwindcss` y
  `@tailwindcss/postcss`, que es lo que usa `postcss.config.mjs`.
- No hay `console.log`, `TODO`, `@ts-ignore` ni `any` sueltos. Las reglas del proyecto se cumplen: ningún
  `next/link` directo, ninguna fecha con formato del navegador, ningún campo de contraseña sin ojo.
- No existe una revisión automática de estilo (lint): el script `lint` no hace nada en ningún paquete.

## 5. Interfaz
- Sin problemas. (Corrección: el enlace de arriba de 7 pantallas, por ejemplo "Tickets" o "Mi local", **no** repite
  al botón **Volver**: Volver va a la pantalla anterior y el enlace va siempre a la lista de la sección. Se dejan.)

## 6. Rendimiento (para cuando haya más datos)
Hoy producción tiene muy pocos datos (4 OT y 1 ticket), así que todo responde rápido. Cuando crezca:
- 14 pantallas traen **todos** los tickets u OT de la empresa y filtran en el panel (ficha del ticket, ficha de la OT,
  tableros, etc.). Con miles de OT se van a poner lentas: conviene filtrar en la base.
- ~~23 reglas de seguridad de la base calculan el usuario por cada fila~~: **hecho el 19/12** (ADR 119), ahora usan
  `(select auth.uid())` y una prueba impide que vuelva a pasar.
- 103 relaciones sin índice y 54 índices sin uso: revisar cuando haya volumen real.
- La tabla `preferencias_usuario` no tiene clave primaria.

## 7. Base de producción
- Migraciones: todas aplicadas (hasta `20261219000500_tickets_en_una_ot.sql`).
- Tareas programadas: OT preventivas, inmediatas, vencimientos, préstamos, auditorías, purga de ubicaciones y
  errores, avisos push y atrasos. Sin fallas en 7 días.
- Auditoría: particiones mensuales hasta diciembre de 2027 más una de respaldo; durante 2027 hay que crear las de 2028.
- `pg_net` instalada en el esquema `public` (así la instala Supabase; sin riesgo).

## Recomendación de orden
1. ~~Regularizar el pago de GitHub~~: el repositorio pasó a público el 19/12 y el CI volvió a correr.
2. Activar la protección de contraseñas filtradas (si se pasa a Pro).
3. ~~Limpieza chica~~: hecha el 19/12 (se borraron las 3 funciones sin uso).
4. ~~Optimizar las 23 reglas de la base~~: hecho el 19/12 (ADR 119).
5. ~~Pasar a zod 4~~ (hecho el 19/12, ADR 120) y filtrar en la base en las pantallas que traen todo (cuando haya más volumen).
