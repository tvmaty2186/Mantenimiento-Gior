/**
 * Videos cortos en el reporte del portal (ADR 135): tipos permitidos, tamaño máximo y detección del tipo REAL
 * por los primeros bytes (no se confía en la extensión ni en lo que diga el navegador).
 * Tienen que coincidir con el bucket `archivos` y los `check` de `public.archivos` (migración 20261219001600).
 */

/** Hasta 30 MB por video: alcanza para unos 30 segundos grabados con el celular. */
export const TAMANO_MAXIMO_VIDEO = 30 * 1024 * 1024;

/**
 * Videos apagados por ahora (ADR 153, pedido del dueño): ocupan mucho lugar. Para volver a permitirlos, ponerlo en
 * true y devolver los tipos video/* al bucket `archivos` con una migración nueva.
 */
export const VIDEOS_HABILITADOS = false;

/** Videos que se pueden mandar con un pedido desde el portal (0 mientras estén apagados). */
export const MAX_VIDEOS_REPORTE = VIDEOS_HABILITADOS ? 2 : 0;

export const TIPOS_VIDEO = {
  'video/mp4': 'mp4',
  'video/quicktime': 'mov',
  'video/webm': 'webm',
} as const;

export type TipoVideo = keyof typeof TIPOS_VIDEO;

/** Para el atributo accept del campo de video. */
export const ACEPTA_VIDEOS = 'video/mp4,video/quicktime,video/webm,.mp4,.mov,.webm';

const ascii = (s: string) => [...s].map((c) => c.charCodeAt(0));
const empieza = (b: Uint8Array, firma: number[], desde = 0) => firma.every((x, i) => b[desde + i] === x);

/**
 * Tipo real del video según su contenido: MP4 y MOV tienen la caja `ftyp` en el byte 4 (la marca `qt  ` es MOV);
 * WebM empieza con la firma EBML. Devuelve null si no es un video permitido.
 */
export function detectarTipoVideo(bytes: Uint8Array): TipoVideo | null {
  if (bytes.length >= 12 && empieza(bytes, ascii('ftyp'), 4)) {
    return empieza(bytes, ascii('qt  '), 8) ? 'video/quicktime' : 'video/mp4';
  }
  if (empieza(bytes, [0x1a, 0x45, 0xdf, 0xa3])) return 'video/webm';
  return null;
}

export function esVideo(tipoMime: string): boolean {
  return tipoMime in TIPOS_VIDEO;
}

/** Ruta del video en Storage: `{empresa}/ticket/{pedido}/{uuid}.{ext}` (como la de cualquier archivo, ADR 038). */
export function rutaVideo(empresaId: string, ticketId: string, tipoMime: TipoVideo, id: string): string {
  return `${empresaId}/ticket/${ticketId}/${id}.${TIPOS_VIDEO[tipoMime]}`;
}

/** ¿La ruta es la de un video de ese pedido y con la extensión de su tipo? */
export function rutaVideoValida(ruta: string, empresaId: string, ticketId: string, tipoMime: TipoVideo): boolean {
  const ext = TIPOS_VIDEO[tipoMime];
  const prefijo = `${empresaId}/ticket/${ticketId}/`;
  return ruta.startsWith(prefijo) && /^[0-9a-f-]{36}$/.test(ruta.slice(prefijo.length, -(ext.length + 1))) && ruta.endsWith(`.${ext}`);
}
