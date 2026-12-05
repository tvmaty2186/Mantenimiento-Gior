/**
 * Etiquetas QR de equipos (ADR 015).
 * Una etiqueta puede ser generada por el sistema (32 caracteres al azar) o venir ya impresa de un rollo comprado
 * (numeración, texto o código alfanumérico). Esta es la ÚNICA regla para leer lo que trae un QR; la base
 * aplica la misma (privado.normalizar_codigo_qr).
 */

export const RE_CODIGO_QR = /^[A-Za-z0-9._-]{3,64}$/;

/**
 * Lee el contenido escaneado o escrito y devuelve el código de la etiqueta, o null si no sirve.
 * - Si es un enlace de una etiqueta del sistema (…/e/<código>), toma el código.
 * - Saca espacios de los costados. Respeta mayúsculas y minúsculas.
 */
export function normalizarCodigoQr(entrada: string): string | null {
  let t = entrada.trim();
  const enlace = /\/e\/([^/?#\s]+)\/?(?:[?#].*)?$/.exec(t);
  if (enlace?.[1]) {
    try {
      t = decodeURIComponent(enlace[1]);
    } catch {
      return null;
    }
  }
  return RE_CODIGO_QR.test(t) ? t : null;
}
