# ADR 011 – Modo demo en memoria y acceso a datos por repositorio

**Estado:** Aceptada · **Fecha:** 2026-12-05

## Contexto
El panel web tiene que poder probarse (a mano y en CI) antes de que existan las cuentas de Supabase y Vercel,
y las pruebas de diseño necesitan datos estables sin depender de un servicio externo.

## Decisión
- El panel accede a los datos solo a través de la interfaz `Repositorio` (`apps/web/src/lib/datos/tipos.ts`).
- Hay dos implementaciones: `supabase.ts` (la real, con RLS) y `demo.ts` (en memoria, con usuarios de prueba).
- El modo demo se activa con `GIOR_MODO_DEMO=1`. **Se niega a arrancar si `VERCEL_ENV=production`.**
- El modo demo copia las reglas importantes de la base (alcances, escalada de privilegios, último administrador)
  para que la interfaz muestre los mismos errores. **La seguridad real sigue siendo la base de datos**: las pruebas
  pgTAP son la referencia; el modo demo es solo para ver y probar la interfaz.
- CI compila el panel en modo demo y corre las pruebas de Playwright (`apps/web/e2e`): flujos y controles de
  diseño del doc 11 §13 en 320, 390, 768, 1024 y 1440 px, con letra al 150 % y axe (WCAG 2.1 AA).

## Alternativas consideradas
- Supabase local en CI (Docker): más fiel, pero más lento y no disponible hasta tener la configuración del proyecto.
  Se sumará como prueba adicional cuando exista la cuenta.
- Datos falsos dentro de cada pantalla: mezcla prueba con producción y no se puede reemplazar limpio.

## Consecuencias
- (+) Se puede avanzar y probar la interfaz sin cuentas; las pantallas no saben de dónde vienen los datos.
- (+) El futuro agente de IA puede usar la misma interfaz de repositorio.
- (−) Las reglas del modo demo hay que mantenerlas parecidas a las de la base; si difieren, manda la base.
