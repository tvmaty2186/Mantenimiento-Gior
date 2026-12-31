/**
 * Cuánto hay que bajar la pantalla para que el campo que se está escribiendo quede a la vista sobre el teclado
 * (ADR 188). Todo en píxeles de la ventana: `campoArriba` y `campoAlto` del campo (measureInWindow), `bordeVisible`
 * es donde termina lo que se ve: el teclado o, si hay, el botón fijo de abajo. Devuelve 0 si ya se ve entero con un margen.
 */
export function desplazamientoParaCampo(campoArriba: number, campoAlto: number, bordeVisible: number, margen = 24): number {
  const abajoDelCampo = campoArriba + campoAlto + margen;
  return abajoDelCampo > bordeVisible ? Math.ceil(abajoDelCampo - bordeVisible) : 0;
}

/**
 * Lugar extra que hay que dejar abajo por el teclado, además del área segura. En Android, React Native ya avisa el
 * alto sin la barra de navegación (`ime - systemBars` en ReactRootView): descontarla otra vez dejaba el botón de abajo
 * tapado. En iPhone el alto incluye el área segura y sí se descuenta.
 */
export function espacioPorTeclado(altoTeclado: number, insetAbajo: number, incluyeAreaSegura: boolean): number {
  return Math.max(0, Math.ceil(altoTeclado - (incluyeAreaSegura ? insetAbajo : 0)));
}
