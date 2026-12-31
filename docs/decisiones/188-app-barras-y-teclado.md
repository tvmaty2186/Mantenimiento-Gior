# ADR 188 – App: nada queda debajo de los botones de Android ni del teclado

**Fecha:** 2026-12-31 · **Estado:** aceptada

## Contexto
El dueño avisó dos problemas en Android:
1. Los botones de navegación del sistema (atrás, inicio, recientes) tapaban parte del texto de abajo.
2. Al abrir el teclado para completar un campo, a veces el teclado tapaba el campo.

La causa es la misma. Desde Android 15 (y en Expo SDK 58 siempre) la app se dibuja de borde a borde, también detrás
de la barra de navegación y del teclado, y la ventana ya no se achica sola cuando aparece el teclado. Por eso:
- Inicio, Mis OT, el informe diario, Mis locales y Mis turnos no reservaban el área segura de abajo.
- Las hojas que suben desde abajo, el menú y las confirmaciones (ventanas aparte) tampoco.
- `KeyboardAvoidingView` solo actuaba en iPhone.

## Decisión
- **Área segura abajo en todas las pantallas:** las que usan `Pantalla` ya la reservaban (`SafeAreaView`). Las cinco
  listas sin `Pantalla` suman `insets.bottom` al final de lo que se desplaza.
- **Ventanas aparte** (`HojaInferior`, `Hoja` del menú, `useConfirmar`): con `navigationBarTranslucent` se dibujan
  de borde a borde, como la app. La hoja y el menú dejan abajo el lugar de la barra, y el blanco sigue por detrás.
- **Teclado** (`lib/teclado.ts`, `useTeclado`):
  - Al abrirse el teclado, `Pantalla` y `HojaInferior` le dejan su lugar con padding abajo (en Android,
    el alto que avisa React Native, que ya viene sin la barra de navegación; el área segura se reserva aparte).
  - Además, bajan lo justo para que el campo enfocado quede a la vista con 24 px de margen
    (`desplazamientoParaCampo`, con prueba).
  - Al pasar de un campo a otro con el teclado abierto, `Campo` avisa (`avisarCampoEnfocado`), porque Android no
    siempre vuelve a avisar del teclado.
- Sin paquetes nativos nuevos: llega por EAS Update, sin APK nuevo.

## Consecuencias
- La barra fija de la OT (ADR 180) sube con el teclado y queda encima de él.
- **Corregido el 31/12/2026**, con una captura de un celular real: la barra de navegación se descontaba dos veces y el
  teclado tapaba el botón fijo de abajo. Y el campo se llevaba hasta el teclado, no hasta el botón, que lo tapaba: ahora
  se toma dónde termina la lista (`espacioPorTeclado` y `useTeclado`).
