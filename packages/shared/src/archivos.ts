/**
 * Archivos (ADR 038): tipos permitidos, tamaño máximo y detección del tipo REAL por los primeros bytes
 * (no se confía en la extensión ni en lo que diga el navegador).
 */

export const TAMANO_MAXIMO_ARCHIVO = 4 * 1024 * 1024;

export const TIPOS_ARCHIVO = {
  'application/pdf': 'pdf',
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': 'docx',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': 'xlsx',
} as const;

export type TipoArchivo = keyof typeof TIPOS_ARCHIVO;

/** Para el atributo accept de los campos de archivo. */
export const ACEPTA_ARCHIVOS = '.pdf,.jpg,.jpeg,.png,.webp,.docx,.xlsx';

function empieza(b: Uint8Array, firma: number[], desde = 0) {
  return firma.every((x, i) => b[desde + i] === x);
}

const ascii = (s: string) => [...s].map((c) => c.charCodeAt(0));

/**
 * Tipo real del archivo según su contenido. Word y Excel son ZIP: se distinguen por la extensión del nombre,
 * pero solo si el contenido es un ZIP. Devuelve null si no es un tipo permitido.
 */
export function detectarTipoArchivo(bytes: Uint8Array, nombre: string): TipoArchivo | null {
  if (empieza(bytes, ascii('%PDF-'))) return 'application/pdf';
  if (empieza(bytes, [0xff, 0xd8, 0xff])) return 'image/jpeg';
  if (empieza(bytes, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return 'image/png';
  if (empieza(bytes, ascii('RIFF')) && empieza(bytes, ascii('WEBP'), 8)) return 'image/webp';
  if (empieza(bytes, [0x50, 0x4b, 0x03, 0x04])) {
    const ext = nombre.toLowerCase().split('.').pop();
    if (ext === 'docx') return 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
    if (ext === 'xlsx') return 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
  }
  return null;
}

/** Nombre seguro para mostrar y descargar: sin carpetas ni caracteres de control, hasta 200 caracteres. */
export function nombreArchivoSeguro(nombre: string): string {
  const base = nombre.split(/[\\/]/).pop() ?? '';
  const limpio = base.replace(/[\u0000-\u001f\u007f"]/g, '').trim();
  return (limpio || 'archivo').slice(0, 200);
}

/** "1,2 MB", "350 KB". */
export function tamanoLegible(bytes: number): string {
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toLocaleString('es-AR', { maximumFractionDigits: 1 })} MB`;
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}
