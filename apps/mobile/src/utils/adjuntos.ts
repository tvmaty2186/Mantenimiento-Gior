import { TIPOS_ARCHIVO, type ExtensionArchivo, type TipoArchivo } from '@gior/shared';

/**
 * ¿El tipo real del archivo está entre las extensiones que permite la pregunta?
 * (Además la base solo guarda PDF, fotos, Word y Excel: ADR 038.)
 */
export function tipoPermitido(tipo: TipoArchivo, extensiones: readonly ExtensionArchivo[]): boolean {
  const ext = TIPOS_ARCHIVO[tipo];
  if (ext === 'webp') return extensiones.includes('jpg') || extensiones.includes('png');
  return (extensiones as readonly string[]).includes(ext);
}

/** Tipos MIME para el selector de documentos según la pregunta (solo los que la base acepta). */
export function mimesParaSelector(extensiones: readonly ExtensionArchivo[]): string[] {
  return (Object.keys(TIPOS_ARCHIVO) as TipoArchivo[]).filter((t) => tipoPermitido(t, extensiones));
}

/**
 * El QR de un equipo trae la dirección `https://…/e/<código>` (o solo el código): 32 caracteres hexadecimales.
 * Devuelve el código o null si no es de un equipo.
 */
export function codigoDesdeQr(texto: string): string | null {
  const limpio = texto.trim();
  const m = /(?:^|\/e\/)([0-9a-f]{32})(?:[/?#].*)?$/i.exec(limpio);
  return m ? m[1]!.toLowerCase() : null;
}

/** Lado mayor de las fotos antes de subirlas (ADR 153): alcanza para ver el detalle y pesa unos 100 KB. */
export const ANCHO_FOTO = 1280;
export const CALIDAD_FOTO = 0.6;

/** Hex de un resumen SHA-256. */
export function aHex(buffer: ArrayBuffer): string {
  return [...new Uint8Array(buffer)].map((b) => b.toString(16).padStart(2, '0')).join('');
}
