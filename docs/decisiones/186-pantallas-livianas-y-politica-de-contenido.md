# ADR 186 – Pantallas que piden solo lo que muestran, política de contenido y revisor de código

**Fecha:** 2026-12-30 · **Estado:** aceptada

## Contexto
Lo que quedaba de la auditoría técnica del 30/12:
- Varias pantallas traían **todas** las OT y tickets de la empresa para mostrar unos pocos. Con pocos datos no se nota; con años de uso, sí.
- El panel no tenía política de contenido (RNF-SEG-12): un script metido en una página habría corrido.
- Se podían poner contraseñas como `12345678`.
- No había revisor automático de código (`pnpm lint` no hacía nada).
- El registro de tareas programadas crecía sin límite.
- Las pruebas fallaban entre las 00:00 y la 01:00 de Argentina.

## Decisión
- **`FiltroOrdenes` y `FiltroTickets`** en el repositorio: fichas, tableros, indicadores y portal piden por estado, local, equipo, plan o fechas. Los estados y las tandas "lo de hoy más el período" están en `lib/pedir.ts`.
- Lo que mira toda la historia (última recorrida de cada local, última OT terminada de cada técnico) lo resuelve la base: `ultimas_recorridas` y `ultimas_terminadas`, con los permisos de quien pregunta.
- **Política de contenido** en `proxy.ts`: los scripts llevan una marca distinta en cada pedido; sin marca no corren. Solo se habla con el panel, Supabase y el mapa. Por la marca, ninguna página sale armada de antes (ingresar y bienvenida incluidas).
- `zod` va con `jitless`: su atajo arma código al vuelo y la política lo frena.
- **Contraseñas nuevas**: se rechazan las que prueba cualquiera, las secuencias y las que son el nombre o el usuario. No se piden símbolos. Quien ya tiene una, entra igual.
- **ESLint** con pocas reglas, las que marcan errores (hooks, `any`, cosas sin usar, `==`). Corre en CI. `lib/datos/supabase.ts` puede usar `any` hasta que haya tipos generados.
- `gior-limpiar-registro` borra cada madrugada el registro de tareas de más de 14 días.
- Los datos de demostración "de hoy" se aprietan después de la medianoche para no caer en ayer.

## Consecuencias
- Un script, una imagen o un servicio de otra dirección hay que sumarlo en `lib/politica-contenido.ts`. Lo vigila `e2e/politica-contenido.spec.ts`.
- Las listas **Órdenes** y **Tickets** traen lo vivo; lo cerrado, por fecha de creación (90 días de entrada). Una OT vieja cerrada ayer se encuentra corriendo la fecha **Desde**. La exportación trae todo a propósito.
- Supabase no compara las contraseñas con las filtradas en internet: eso es del plan pago.
