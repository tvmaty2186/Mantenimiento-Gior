/** Datos que viajan en cada aviso push (ver privado.enviar_push, ADR 061). */
export interface DatosAviso {
  notificacion_id?: string;
  tipo?: string;
  enlace?: string | null;
  entidad?: string | null;
  entidad_id?: string | null;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Pantalla de la app que abre un aviso: la OT si es de una OT; si no, la lista de mis OTs. */
export function rutaDeAviso(datos: DatosAviso | null | undefined): `/ot/${string}` | '/' {
  if (!datos) return '/';
  if (datos.entidad === 'ordenes_trabajo' && datos.entidad_id && UUID.test(datos.entidad_id)) return `/ot/${datos.entidad_id}`;
  const m = /^\/admin\/ordenes\/([^/?#]+)/.exec(datos.enlace ?? '');
  if (m && UUID.test(m[1])) return `/ot/${m[1]}`;
  return '/';
}

/** Al tocar un aviso push se abre el aviso (para confirmar la lectura, ADR 066); si no trae id, como antes. */
export function pantallaDePush(datos: DatosAviso | null | undefined): `/aviso/${string}` | `/ot/${string}` | '/' {
  if (datos?.notificacion_id && UUID.test(datos.notificacion_id)) return `/aviso/${datos.notificacion_id}`;
  return rutaDeAviso(datos);
}
