import type { Adjunto, HaceFalta, Valores } from '@gior/shared';
import type { DatosCierre } from './cierre';
import type { AccionOrden, EstadoOrden, PrioridadOrden } from './ordenes';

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
  /** Hora del celular cuando se hizo (ISO). */
  hora: string;
  /** Motivo si la base no la aceptó; queda a la vista hasta que el técnico la reintenta o la descarta. */
  rechazo?: string;
  /** Veces que el servidor falló al recibirla (ADR 177). Al llegar a MAXIMO_FALLAS queda a la vista. */
  fallas?: number;
}

export interface AccionGuardada extends Base {
  tipo: 'estado';
  otId: string;
  codigo: string;
  estado: AccionOrden;
  estadoAnterior: EstadoOrden;
  motivo?: string;
  posicion: PosicionGuardada;
  /** Al finalizar con el cierre (ADR 149): comentario, materiales y firmas. */
  cierre?: DatosCierre;
}

export interface RespuestaGuardada extends Base {
  tipo: 'respuesta';
  otId: string;
  otFormularioId: string;
  nombre: string;
  valores: Valores;
  noConforme: boolean;
  camposNoConformes: string[];
  enviar: boolean;
}

/** "Llegué" o "me fui" de un local (ADR 094). El id de la cola es también el de la marca en la base. */
export interface VisitaGuardada extends Base {
  tipo: 'visita';
  marca: 'llegada' | 'salida';
  localId: string;
  localNombre: string;
  posicion: PosicionGuardada;
}

/** Pedido de materiales hecho sin señal (ADR 180): se crea en la base cuando vuelve, con sus fotos. */
export interface PedidoGuardado extends Base {
  tipo: 'pedido';
  /** Número del pedido en la base, el mismo desde el primer intento con señal: así no entra dos veces (ADR 192). */
  operacion?: string;
  categoria: string;
  otId: string | null;
  tareaId: string | null;
  urgente: boolean;
  motivo: string | null;
  items: unknown[];
  /** Los renglones como se leen ("2 u · Cinta"), para mostrarlos en la OT mientras espera señal (ADR 200). */
  renglones?: string[];
  /** Copias de las fotos en el celular; se suben al crear el pedido. */
  fotos: { uri_local: string; nombre: string }[];
}

/** Problema que reportó sin señal (ADR 202): el ticket se crea cuando vuelve, con sus fotos. */
export interface ProblemaGuardado extends Base {
  tipo: 'problema';
  /** Número del reporte en la base, el mismo desde el primer intento: así no entra dos veces. */
  operacion: string;
  localId: string | null;
  localNombre: string;
  equipoId: string | null;
  otId: string | null;
  titulo: string;
  descripcion: string;
  urgencia: PrioridadOrden;
  haceFalta: HaceFalta;
  fotos: { uri_local: string; nombre: string }[];
}

export type ItemCola = AccionGuardada | RespuestaGuardada | VisitaGuardada | PedidoGuardado | ProblemaGuardado;
/** Lo que se agrega (el id y la hora los pone la cola). */
export type NuevoItemCola =
  | Omit<AccionGuardada, 'id' | 'hora'>
  | Omit<RespuestaGuardada, 'id' | 'hora'>
  | Omit<VisitaGuardada, 'id' | 'hora'>
  | Omit<PedidoGuardado, 'id' | 'hora'>
  | Omit<ProblemaGuardado, 'id' | 'hora'>;

/** Foto, archivo o firma tomada sin señal: queda en el celular hasta que se pueda subir. */
export type AdjuntoLocal = Adjunto & { uri_local: string };
export const PREFIJO_LOCAL = 'local:';
export const esAdjuntoLocal = (a: unknown): a is AdjuntoLocal =>
  !!a && typeof a === 'object' && typeof (a as Adjunto).adjunto_id === 'string' && (a as Adjunto).adjunto_id.startsWith(PREFIJO_LOCAL);

/** Pendientes (sin rechazo), en orden. */
export const pendientes = (cola: ItemCola[]) => cola.filter((i) => !i.rechazo);
export const rechazadas = (cola: ItemCola[]) => cola.filter((i) => !!i.rechazo);

/** Con un intento cada 30 s, unos 20 minutos con la app abierta: después se muestra, para no trabar lo que sigue. */
export const MAXIMO_FALLAS = 40;

/** Anota que el servidor falló al recibir una acción; si ya falló muchas veces, la deja a la vista con el motivo. */
export const conFalla = (cola: ItemCola[], id: string, motivo: string): ItemCola[] =>
  cola.map((i) => {
    if (i.id !== id) return i;
    const fallas = (i.fallas ?? 0) + 1;
    return fallas >= MAXIMO_FALLAS ? { ...i, fallas, rechazo: motivo || '—' } : { ...i, fallas };
  });

/**
 * Vuelve a poner para mandar algo que no se pudo enviar, en su lugar. Lleva un id nuevo: la base recuerda el rechazo
 * de cada operación y con el mismo id contestaría siempre lo mismo. Un pedido conserva su número: la base no anota los
 * rechazos de pedidos, y si en realidad ya lo había creado, contesta con ese (ADR 192). Un problema, igual (ADR 202).
 */
export const reintentada = (cola: ItemCola[], id: string, idNuevo: string): ItemCola[] =>
  cola.map((i) => {
    if (i.id !== id) return i;
    const { rechazo: _r, fallas: _f, ...resto } = i;
    if (i.tipo === 'pedido') return { ...resto, id: idNuevo, operacion: operacionDePedido(i) } as ItemCola;
    return { ...resto, id: idNuevo } as ItemCola;
  });

/** Número con el que se manda un pedido de la cola (los guardados antes de ADR 192 usan el de la cola). */
export const operacionDePedido = (i: PedidoGuardado): string => i.operacion ?? i.id;

/** Saca lo rechazado de un formulario que se volvió a guardar: reintentarlo pisaría lo nuevo con lo viejo. */
export const sinRechazadasDe = (cola: ItemCola[], otFormularioId: string): ItemCola[] =>
  cola.filter((i) => !(i.tipo === 'respuesta' && i.rechazo && i.otFormularioId === otFormularioId));

/**
 * Agrega a la cola respetando el orden en que se hizo. De un mismo formulario vale lo último: un borrador nuevo
 * reemplaza al anterior en su lugar; al enviarlo, el borrador viejo se saca.
 */
export function agregarACola(actual: ItemCola[], item: ItemCola): ItemCola[] {
  const cola = item.tipo === 'respuesta' ? sinRechazadasDe(actual, item.otFormularioId) : actual;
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

export const pendientesDeOrden = (otId: string, cola: ItemCola[]) =>
  pendientes(cola).filter((i) => i.tipo !== 'visita' && i.tipo !== 'pedido' && i.tipo !== 'problema' && i.otId === otId).length;

/** Pedidos de materiales que esperan señal para mandarse (se muestran en Mis pedidos). */
export const pedidosEnCola = (cola: ItemCola[]) => pendientes(cola).filter((i): i is PedidoGuardado => i.tipo === 'pedido');

/** Problemas reportados que esperan señal (se muestran en el informe diario, ADR 202). */
export const problemasEnCola = (cola: ItemCola[]) => pendientes(cola).filter((i): i is ProblemaGuardado => i.tipo === 'problema');

/** Los de una OT que todavía no se mandaron (se muestran en la OT, ADR 200). */
export const pedidosEnColaDeOt = (otId: string, cola: ItemCola[]) => pedidosEnCola(cola).filter((p) => p.otId === otId);

/** Dónde está el técnico según la base (ADR 094): el local de la última llegada sin salida. */
export interface VisitaAbierta {
  localId: string;
  localNombre: string;
  /** Hora de la llegada (ISO). */
  desde: string;
}

/** La visita abierta que ve el técnico: la de la base más lo marcado sin señal que falta mandar. */
export function visitaConCola(abierta: VisitaAbierta | null, cola: ItemCola[]): VisitaAbierta | null {
  return pendientes(cola).reduce<VisitaAbierta | null>((v, i) => {
    if (i.tipo !== 'visita') return v;
    return i.marca === 'llegada' ? { localId: i.localId, localNombre: i.localNombre, desde: i.hora } : null;
  }, abierta);
}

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
