import { textos } from '@gior/ui/textos';

const SIN_CONEXION = /network|fetch|timeout|internet|abort/i;

/** El error es por falta de señal (no por una regla de la base): lo hecho se guarda y se manda después. */
export function esSinConexion(e: unknown): boolean {
  const m = e instanceof Error ? e.message : String(e ?? '');
  return SIN_CONEXION.test(m);
}

/** Error de la base o del almacenamiento, con su código (el de la base) y su estado HTTP si los trae. */
export class ErrorServidor extends Error {
  constructor(
    mensaje: string,
    readonly codigo: string | null = null,
    readonly estado: number | null = null,
  ) {
    super(mensaje);
    this.name = 'ErrorServidor';
  }
}

/** Arma el error a partir de lo que devuelve Supabase (la base trae `code`; el almacenamiento, `status`). */
export function errorServidor(e: { message?: string; code?: string; status?: number; statusCode?: number | string } | null, estado?: number): ErrorServidor {
  const http = Number(estado ?? e?.status ?? e?.statusCode);
  return new ErrorServidor(e?.message || 'Error', e?.code || null, http > 0 ? http : null);
}

// Conexión con la base caída, recursos agotados, base apagándose o consulta cortada, choque entre cambios simultáneos.
const CODIGO_PASAJERO = /^(08|53|57|40)\d|^55P03$|^PGRST(00\d|30[0-3])$/;
const TEXTO_PASAJERO = /internal server error|bad gateway|service (temporarily )?unavailable|gateway time-?out|too many (requests|connections)|jwt expired/i;

/** El servidor falló un momento: no es que la base no acepte lo hecho. Hay que volver a mandarlo (ADR 177). */
export function esPasajero(e: unknown): boolean {
  if (esSinConexion(e)) return true;
  if (e instanceof ErrorServidor) {
    if (e.codigo && CODIGO_PASAJERO.test(e.codigo)) return true;
    // Lo que la base no acepta siempre trae código: sin código ni estado, falló algo antes de llegar.
    if (!e.codigo && e.estado === null) return true;
    // Con un código de la base, el 500 es de esa operación y no se arregla esperando.
    const deLaBase = !!e.codigo && /^[0-9A-Z]{5}$/.test(e.codigo);
    if (!deLaBase && e.estado !== null && (e.estado >= 500 || [401, 408, 429].includes(e.estado))) return true;
  }
  return TEXTO_PASAJERO.test(e instanceof Error ? e.message : String(e ?? ''));
}

/** Mensaje para el técnico: sin señal → aviso de conexión; si no, el texto de la base (ya está en castellano). */
export function mensajeError(e: unknown): string {
  const m = e instanceof Error ? e.message : String(e ?? '');
  if (SIN_CONEXION.test(m)) return textos.mensajes.sinConexion;
  if (e instanceof ErrorServidor && esPasajero(e)) return textos.mensajes.servidorNoResponde;
  if (/invalid login credentials/i.test(m)) return textos.mensajes.credencialesInvalidas;
  return m || textos.mensajes.sinConexion;
}
