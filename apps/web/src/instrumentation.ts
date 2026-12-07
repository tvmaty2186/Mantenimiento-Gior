import type { Instrumentation } from 'next';

/**
 * Errores del servidor del panel (ADR 064): se guardan con origen "servidor" con la clave pública (anon),
 * que solo puede llamar a reportar_error. Nunca tira: si no se puede reportar, queda en el registro de Vercel.
 */
export const onRequestError: Instrumentation.onRequestError = async (error, pedido, contexto) => {
  try {
    const { armarReporte } = await import('@gior/shared');
    const r = armarReporte('servidor', error, {
      ruta: `${pedido.method} ${pedido.path.split('?')[0]} (${contexto.routeType})`,
      version: process.env.NEXT_PUBLIC_GIOR_VERSION ?? 'local',
      dispositivo: `Next ${contexto.routerKind} ${contexto.renderSource ?? ''}`.trim(),
    });
    if (process.env.GIOR_MODO_DEMO === '1') {
      if (process.env.NEXT_RUNTIME === 'nodejs') await (await import('@/lib/datos/demo')).repositorioDemo.reportarError(r);
      return;
    }
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const clave = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    if (!url || !clave) return;
    await fetch(`${url}/rest/v1/rpc/reportar_error`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', apikey: clave },
      body: JSON.stringify({
        p_origen: r.origen, p_mensaje: r.mensaje, p_pila: r.pila, p_ruta: r.ruta, p_version: r.version,
        p_dispositivo: r.dispositivo, p_empresa: null, p_ocurrido_en: r.ocurridoEn,
      }),
      signal: AbortSignal.timeout(3000),
    });
  } catch (e) {
    console.error('No se pudo reportar el error del servidor', e);
  }
};
