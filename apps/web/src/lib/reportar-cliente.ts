import { armarReporte, crearFiltroErrores } from '@gior/shared';

/** Versión con la que se armó este panel (el navegador la conoce desde el build). */
export const VERSION_CARGADA = process.env.NEXT_PUBLIC_GIOR_VERSION ?? 'local';

const filtro = crearFiltroErrores();

/**
 * Manda un error del navegador al servidor (ADR 064). No tira nunca: si no se puede mandar, se pierde.
 * Sin datos personales: solo el mensaje, la pila y la pantalla (sin el ?query).
 */
export function reportarErrorNavegador(e: unknown): void {
  if (typeof window === 'undefined') return;
  try {
    const r = armarReporte('panel', e, { ruta: window.location.pathname, version: VERSION_CARGADA });
    if (!filtro(r)) return;
    const cuerpo = JSON.stringify({ mensaje: r.mensaje, pila: r.pila, ruta: r.ruta, version: r.version, ocurridoEn: r.ocurridoEn });
    void fetch('/api/errores', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: cuerpo, keepalive: true }).catch(() => {});
  } catch {
    // Reportar nunca puede romper la pantalla.
  }
}
