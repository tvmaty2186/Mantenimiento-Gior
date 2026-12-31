/**
 * Cuánto hay que bajar la pantalla para que el campo que se está escribiendo quede a la vista sobre el teclado
 * (ADR 188). Todo en píxeles de la ventana: `campoArriba` y `campoAlto` del campo (measureInWindow), `bordeTeclado`
 * es donde empieza el teclado. Devuelve 0 si ya se ve entero con un margen.
 */
export function desplazamientoParaCampo(campoArriba: number, campoAlto: number, bordeVisible: number, margen = 24): number {
  const abajoDelCampo = campoArriba + campoAlto + margen;
  return abajoDelCampo > bordeVisible ? Math.ceil(abajoDelCampo - bordeVisible) : 0;
}

/**
 * Lo que tapa el teclado desde abajo de la ventana. Con Android dibujando detrás de las barras (edge-to-edge), el
 * teclado mide desde el borde de la pantalla e incluye la barra de navegación, que ya reserva el área segura:
 * se descuenta para no dejar un hueco.
 */
export function espacioPorTeclado(altoTeclado: number, insetAbajo: number): number {
  return Math.max(0, Math.round(altoTeclado - insetAbajo));
}
