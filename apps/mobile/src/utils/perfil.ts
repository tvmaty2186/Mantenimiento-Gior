/** Dirección del panel donde se verifica la credencial (ADR 067). */
export const PANEL_URL = process.env.EXPO_PUBLIC_PANEL_URL || 'https://mantenimiento-gior.vercel.app';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Lo que lleva el QR de la credencial: la página pública de verificación. */
export function urlCredencial(codigo: string, base = PANEL_URL): string | null {
  return UUID.test(codigo) ? `${base.replace(/\/+$/, '')}/c/${codigo.toLowerCase()}` : null;
}

/** Iniciales para cuando todavía no hay foto. */
export function iniciales(nombre: string, apellido: string): string {
  return `${nombre.trim().charAt(0)}${apellido.trim().charAt(0)}`.toUpperCase() || '?';
}

const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

export function aBase64(bytes: Uint8Array): string {
  let s = '';
  for (let i = 0; i < bytes.length; i += 3) {
    const a = bytes[i]!;
    const b = bytes[i + 1];
    const c = bytes[i + 2];
    s += B64[a >> 2]! + B64[((a & 3) << 4) | ((b ?? 0) >> 4)]!;
    s += b === undefined ? '=' : B64[((b & 15) << 2) | ((c ?? 0) >> 6)]!;
    s += c === undefined ? '=' : B64[c & 63]!;
  }
  return s;
}
