import { LIMITES_ERROR, type ReporteError } from '@gior/shared';
import { repositorio } from '@/lib/datos';
import { VERSION_PANEL } from '@/lib/version';

export const dynamic = 'force-dynamic';

const texto = (v: unknown, max: number): string | null => (typeof v === 'string' && v.trim() ? v.slice(0, max) : null);

/** Recibe los errores del navegador y los guarda en la base (ADR 064). Nunca falla hacia el navegador. */
export async function POST(pedido: Request) {
  try {
    const cuerpo = (await pedido.json()) as Record<string, unknown>;
    const mensaje = texto(cuerpo.mensaje, LIMITES_ERROR.mensaje);
    if (!mensaje) return new Response(null, { status: 204 });
    const fecha = typeof cuerpo.ocurridoEn === 'string' && !Number.isNaN(Date.parse(cuerpo.ocurridoEn)) ? cuerpo.ocurridoEn : new Date().toISOString();
    const reporte: ReporteError = {
      origen: 'panel',
      mensaje,
      pila: texto(cuerpo.pila, LIMITES_ERROR.pila),
      ruta: texto(cuerpo.ruta, LIMITES_ERROR.ruta),
      version: texto(cuerpo.version, LIMITES_ERROR.version) ?? VERSION_PANEL,
      dispositivo: texto(pedido.headers.get('user-agent'), LIMITES_ERROR.dispositivo),
      empresaId: texto(cuerpo.empresaId, 40),
      ocurridoEn: fecha,
    };
    await (await repositorio()).reportarError(reporte);
  } catch (e) {
    console.error('No se pudo recibir el reporte de error', e);
  }
  return new Response(null, { status: 204 });
}
