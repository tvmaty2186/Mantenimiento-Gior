import 'server-only';
import { headers } from 'next/headers';
import QRCode from 'qrcode';

/** Dirección que abre el QR: la app de técnicos la reconoce; en un navegador abre la ficha. */
export async function urlEquipo(codigoQr: string) {
  const base = process.env.GIOR_URL_PUBLICA ?? `https://${(await headers()).get('host') ?? 'localhost'}`;
  return `${base.replace(/\/$/, '')}/e/${codigoQr}`;
}

/** SVG del QR de un equipo, listo para imprimir. */
export async function qrEquipo(codigoQr: string) {
  return QRCode.toString(await urlEquipo(codigoQr), { type: 'svg', errorCorrectionLevel: 'M', margin: 2 });
}
