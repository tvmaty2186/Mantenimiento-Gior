/**
 * Borrador de una planilla mientras se crea algo en otra pantalla ("Guardar y volver", ADR 058).
 * Vive en la pestaña (sessionStorage): no viaja al servidor y se borra al leerlo.
 */
const PREFIJO = 'gior:borrador:';

export function guardarBorrador(clave: string, datos: unknown) {
  try {
    sessionStorage.setItem(PREFIJO + clave, JSON.stringify(datos));
  } catch {
    // Sin almacenamiento (modo privado lleno): se vuelve igual, sin lo cargado.
  }
}

export function tomarBorrador<T>(clave: string): T | null {
  try {
    const texto = sessionStorage.getItem(PREFIJO + clave);
    sessionStorage.removeItem(PREFIJO + clave);
    return texto ? (JSON.parse(texto) as T) : null;
  } catch {
    return null;
  }
}

/** Valores de texto de un formulario (un valor por nombre; los repetidos, en lista). */
export function valoresFormulario(form: HTMLFormElement): Record<string, string | string[]> {
  const datos: Record<string, string | string[]> = {};
  for (const [k, v] of new FormData(form).entries()) {
    if (typeof v !== 'string') continue;
    const previo = datos[k];
    datos[k] = previo === undefined ? v : Array.isArray(previo) ? [...previo, v] : [previo, v];
  }
  return datos;
}
