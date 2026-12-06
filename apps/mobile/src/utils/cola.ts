import type { Adjunto, Valores } from '@gior/shared';
import type { AccionOrden, EstadoOrden } from './ordenes';

/**
 * Cola de lo hecho sin señal (ADR 062). Se guarda en el celular y se manda en orden cuando vuelve la señal.
 * Acá está la lógica sin efectos (se prueba sola); el envío está en src/lib/cola.ts.
 */
export interface PosicionGuardada {
  lat: number;
  lng: number;
  precisionM: number | null;
  simulada: boolean;
}

interface Base {
  /** También es el id de la operación en la base (idempotencia). */
  id: string;
  otId: string;
  /** Hora del celular cuando se hizo (ISO). */
  hora: string;
  /** Motivo si la base no la aceptó; queda a la vista hasta que el técnico toca "Entendido". */
  rechazo?: string;
}

export interface AccionGuardada extends Base {
  tipo: 'estado';
  codigo: string;
  estado: AccionOrden;
  estadoAnterior: EstadoOrden;
  motivo?: string;
  posicion: PosicionGuardada;
}

export interface RespuestaGuardada extends Base {
  tipo: 'respuesta';
  otFormularioId: string;
  nombre: string;
  valores: Valores;
  noConforme: boolean;
  camposNoConformes: string[];
  enviar: boolean;
}

export type ItemCola = AccionGuardada | RespuestaGuardada;
/** Lo que se agrega (el id y la hora los pone la cola). */
export type NuevoItemCola = Omit<AccionGuardada, 'id' | 'hora'> | Omit<RespuestaGuardada, 'id' | 'hora'>;

/** Foto, archivo o firma tomada sin señal: queda en el celular hasta que se pueda subir. */
export type AdjuntoLocal = Adjunto & { uri_local: string };
export const PREFIJO_LOCAL = 'local:';
export const esAdjuntoLocal = (a: unknown): a is AdjuntoLocal =>
  !!a && typeof a === 'object' && typeof (a as Adjunto).adjunto_id === 'string' && (a as Adjunto).adjunto_id.startsWith(PREFIJO_LOCAL);

/** Pendientes (sin rechazo), en orden. */
export const pendientes = (cola: ItemCola[]) => cola.filter((i) => !i.rechazo);
export const rechazadas = (cola: ItemCola[]) => cola.filter((i) => !!i.rechazo);

/**
 * Agrega a la cola respetando el orden en que se hizo. De un mismo formulario vale lo último: un borrador nuevo
 * reemplaza al anterior en su lugar; al enviarlo, el borrador viejo se saca.
 */
export function agregarACola(cola: ItemCola[], item: ItemCola): ItemCola[] {
  if (item.tipo === 'respuesta') {
    const i = cola.findIndex((x) => x.tipo === 'respuesta' && !x.rechazo && !x.enviar && x.otFormularioId === item.otFormularioId);
    // Otro borrador: toma su lugar. El envío: el borrador viejo sobra y el envío va al final (después de iniciar).
    if (i >= 0) return item.enviar ? [...cola.filter((_, j) => j !== i), item] : cola.map((x, j) => (j === i ? item : x));
  }
  return [...cola, item];
}

/** Estado que ve el técnico: el que bajó de la base más lo que hizo sin señal y todavía no se mandó. */
export function estadoConCola(otId: string, estado: EstadoOrden, cola: ItemCola[]): EstadoOrden {
  return pendientes(cola).reduce<EstadoOrden>((e, i) => (i.tipo === 'estado' && i.otId === otId ? i.estado : e), estado);
}

/** Respuesta de un formulario con lo guardado sin señal (la última vale). */
export function respuestaConCola<R extends { estado: 'borrador' | 'enviada'; valores: Valores; version: number }>(
  otFormularioId: string,
  respuesta: R | null,
  cola: ItemCola[],
): (Omit<R, 'version'> & { version: number }) | { estado: 'borrador' | 'enviada'; valores: Valores; version: number } | null {
  let r: { estado: 'borrador' | 'enviada'; valores: Valores; version: number } | null = respuesta;
  for (const i of pendientes(cola)) {
    if (i.tipo === 'respuesta' && i.otFormularioId === otFormularioId) {
      r = { estado: i.enviar ? 'enviada' : 'borrador', valores: i.valores, version: respuesta?.version ?? 0 };
    }
  }
  return r;
}

export const pendientesDeOrden = (otId: string, cola: ItemCola[]) => pendientes(cola).filter((i) => i.otId === otId).length;

/** Reemplaza cada adjunto local de las respuestas por lo que devuelve `subir` (en orden, uno por uno). */
export async function reemplazarAdjuntosLocales(valores: Valores, subir: (a: AdjuntoLocal) => Promise<Adjunto>): Promise<Valores> {
  const salida: Valores = {};
  for (const [campo, v] of Object.entries(valores)) {
    if (Array.isArray(v) && v.some(esAdjuntoLocal)) {
      const lista: Adjunto[] = [];
      for (const a of v as Adjunto[]) lista.push(esAdjuntoLocal(a) ? await subir(a) : a);
      salida[campo] = lista;
    } else if (esAdjuntoLocal(v)) {
      salida[campo] = await subir(v);
    } else {
      salida[campo] = v;
    }
  }
  return salida;
}
