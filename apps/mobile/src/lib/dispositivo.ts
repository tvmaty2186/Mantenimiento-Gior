/**
 * Identificador de este celular (ADR 148): se crea la primera vez y queda guardado. Va con cada posición para que
 * la base no mezcle dos celulares con la misma cuenta al decidir si el técnico llegó o se fue.
 */
const CLAVE = 'gior.dispositivo';

export function idDispositivo(): string {
  try {
    const guardado = localStorage.getItem(CLAVE);
    if (guardado) return guardado;
    const nuevo = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}-${Math.random().toString(36).slice(2, 12)}`;
    localStorage.setItem(CLAVE, nuevo);
    return nuevo;
  } catch {
    return 'sin-almacen';
  }
}
