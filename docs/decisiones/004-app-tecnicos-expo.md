# ADR 004 – App de técnicos nativa con Expo y modo sin conexión

**Estado:** Aceptada · **Fecha:** 2026-12-04

## Contexto
Los técnicos necesitan notificaciones confiables, cámara, firma, GPS obligatorio (incluida consulta en segundo plano)
y trabajar sin señal en sótanos o cámaras frigoríficas.

## Decisión
App nativa con **Expo (React Native)** para Android y iPhone, base local SQLite y cola de sincronización.
Distribución inicial interna (APK / TestFlight); publicación en tiendas cuando corresponda.
El portal de encargados es una web instalable (PWA), porque sus necesidades son menores.

## Alternativas consideradas
- PWA para técnicos: más simple, pero push limitado en iPhone, sin ubicación en segundo plano y modo sin conexión más débil.

## Consecuencias
- (+) Push y ubicación en segundo plano confiables; mejor experiencia sin conexión.
- (−) Publicar en iPhone cuesta USD 99/año; hay que gestionar versiones de la app.
