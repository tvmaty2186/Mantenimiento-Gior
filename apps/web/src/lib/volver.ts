/**
 * "Guardar y volver" (ADR 058): al crear algo desde la lista de otra planilla (ej.: un equipo desde la OT),
 * la planilla nueva recibe `volver` y, al guardar, vuelve ahí con lo creado ya elegido.
 */

/** Solo rutas internas del panel (evita redirigir a otro sitio con un `volver` armado a mano). */
export function volverSeguro(valor: unknown): string | null {
  if (typeof valor !== 'string') return null;
  if (!/^\/admin(\/[A-Za-z0-9_\-/]*)?(\?[A-Za-z0-9_\-=&%.]*)?$/.test(valor)) return null;
  if (valor.includes('//') || valor.includes('..')) return null;
  return valor;
}

/** Agrega (o reemplaza) parámetros a una ruta interna. */
export function conParametros(ruta: string, parametros: Record<string, string>): string {
  const url = new URL(ruta, 'http://interno');
  for (const [k, v] of Object.entries(parametros)) url.searchParams.set(k, v);
  return `${url.pathname}${url.search}`;
}

/** Ruta para crear algo desde una planilla y volver: `/admin/equipos/nuevo?local=…&volver=…`. */
export function rutaCrear(destino: string, volver: string, parametros: Record<string, string> = {}): string {
  return conParametros(destino, { ...parametros, volver });
}

/** Adónde vuelve si no hay pantalla anterior (se abrió desde un aviso o un enlace): la lista de esa sección. */
export function destinoVolver(ruta: string): string | null {
  const partes = ruta.split(/[?#]/)[0]!.split('/').filter(Boolean);
  if (partes.length <= 1) return null; // /admin o /local: es el inicio, no hay a dónde volver
  if (partes[0] === 'local') return '/local';
  // Usuarios ya no es una lista aparte: las fichas de personas vuelven a Personal (ADR 103).
  if (partes[1] === 'usuarios') return '/admin/personal';
  // Una recorrida se arma desde Informes diarios; `/admin/recorridas` no es una pantalla (ADR 158).
  if (partes[1] === 'recorridas') return '/admin/informes';
  // Las entregas están en Pedidos (ADR 169).
  if (partes[1] === 'entregas') return '/admin/solicitudes';
  return partes.length === 2 ? `/${partes[0]}` : `/${partes[0]}/${partes[1]}`;
}
