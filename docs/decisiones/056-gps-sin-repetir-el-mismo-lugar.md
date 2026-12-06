# ADR 056 – GPS: no guardar la misma posición una y otra vez

**Fecha:** 2026-12-06 · **Estado:** aceptada (pedido del dueño). Ajusta el ADR 047 (GPS cada 2 minutos, 15 días).

## Contexto
Con 35 técnicos mandando la posición cada 2 minutos se guardan unas 240 filas por técnico por día de 8 horas,
aunque la mayor parte del tiempo están quietos trabajando en un local. Son filas repetidas que no aportan nada.

## Decisión
- En el seguimiento automático, la base (`public.registrar_ubicacion`) **no guarda** la posición nueva si el técnico
  está a menos de la **distancia mínima** (por defecto **50 m**) de su última posición guardada. Responde
  `{guardada: false, motivo: 'mismo_lugar'}`.
- Igual se guarda **una cada 30 minutos** aunque siga quieto. Sin eso, el panel no puede distinguir "sigue en el
  local" de "se le apagó el celular" (la última posición quedaría con la hora de llegada).
- La distancia mínima se configura por empresa en **Seguimiento › Configurar seguimiento** ("Mismo lugar: menos de
  (metros)", entre 10 y 500). Columna nueva `config_seguimiento.distancia_minima_m`.
- Las posiciones de **acciones** (iniciar OT, firmas, simulaciones) y de **consultas** se guardan siempre.
- La regla vive en un solo lugar del código compartido (`mismoLugar()` en `packages/shared/src/ubicacion.ts`), igual
  a la de la base; la usan el modo demo y la usará la app para no mandar lo que no se va a guardar.
- Migración `20261206001000_gps_mismo_lugar.sql`, prueba pgTAP `036_gps_mismo_lugar.sql`.

## Consecuencias
- (+) Un técnico quieto 8 horas pasa de ~240 filas a ~16; moviéndose se sigue viendo el recorrido cada 2 minutos.
- (−) Dentro de un mismo local no se ven los movimientos de menos de 50 m (no hacen falta).
