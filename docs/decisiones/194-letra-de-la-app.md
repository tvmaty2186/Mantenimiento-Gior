# ADR 194 – La app usa la misma letra que el panel

**Fecha:** 2026-12-31 · **Estado:** aceptada

## Contexto
El doc 11 §3 pide *Atkinson Hyperlegible Next* en todo el sistema (se distinguen bien el 0 de la O y el 1 de la l). La app
usaba la letra del celular.

## Decisión
- `@/components/texto` tiene `Text` y `TextInput` con la letra puesta; se usan igual que los de React Native. El revisor
  de código marca error si alguien importa los de `react-native`.
- Un archivo por grosor (400 a 800, unos 48 KB cada uno), porque en Android una letra propia no cambia de grosor con
  `fontWeight`. Un texto dentro de otro hereda el grosor de afuera.
- La app espera la letra antes de mostrarse. Si falla o tarda más de 2 segundos, sigue con la del celular.

## Consecuencias
- Sale por EAS, sin APK nueva: `expo-font` ya estaba adentro (lo usan los íconos).
- El tamaño de letra que la persona elige en el celular se sigue respetando.
- Los avisos del celular (notificaciones) usan la letra de Android: eso no se puede cambiar.
