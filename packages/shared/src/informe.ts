/**
 * Informe diario del técnico (ADR 144): lo que devuelve public.informe_diario() y las reglas de una tarea, iguales
 * para la app, el panel y la base.
 */

export const LARGO_TAREA = 2000;
export const LARGO_LUGAR = 200;

export interface TareaDiaria {
  id: string;
  localId: string | null;
  local: string | null;
  lugar: string | null;
  descripcion: string;
  version: number;
  creadoEn: string;
}

export interface OtDelDia {
  id: string;
  numero: number;
  titulo: string;
  tipo: string;
  origen: string;
  estado: string;
  local: string | null;
  deTicket: boolean;
  programadaPara: string | null;
  iniciadaEn: string | null;
  finalizadaEn: string | null;
}

export type OrigenVisita = 'manual' | 'gps' | 'sin_ubicacion';

export interface VisitaDelDia {
  tipo: 'llegada' | 'salida';
  localId: string | null;
  local: string | null;
  registradaEn: string;
  /** gps: la marcó el sistema (ADR 145); sin_ubicacion: salida cerrada porque el celular dejó de mandar. */
  origen: OrigenVisita;
}

/** Un tramo del recorrido: un local, cuándo llegó y cuándo se fue (null: sigue ahí o ya no se sabe). */
export interface TramoRecorrido {
  local: string | null;
  llegada: string | null;
  salida: string | null;
  /** La salida no se vio: el celular dejó de mandar la ubicación (es la última vez que se lo vio ahí). */
  sinUbicacion: boolean;
  /** Minutos en el local (solo con llegada y salida). */
  minutos: number | null;
}

/**
 * Recorrido del día (ADR 145): junta cada llegada con su salida. Una salida sin llegada ese día (llegó el día
 * anterior) queda con llegada null; una llegada sin salida, con salida null.
 */
export function armarRecorrido(visitas: readonly VisitaDelDia[]): TramoRecorrido[] {
  const tramos: TramoRecorrido[] = [];
  const ordenadas = [...visitas].sort((a, b) => a.registradaEn.localeCompare(b.registradaEn));
  for (const v of ordenadas) {
    const abierto = tramos.at(-1);
    if (v.tipo === 'llegada') {
      tramos.push({ local: v.local, llegada: v.registradaEn, salida: null, sinUbicacion: false, minutos: null });
    } else if (abierto && abierto.salida === null && abierto.llegada !== null && abierto.local === v.local) {
      abierto.salida = v.registradaEn;
      abierto.sinUbicacion = v.origen === 'sin_ubicacion';
      abierto.minutos = Math.max(0, Math.round((Date.parse(v.registradaEn) - Date.parse(abierto.llegada)) / 60_000));
    } else {
      tramos.push({ local: v.local, llegada: null, salida: v.registradaEn, sinUbicacion: v.origen === 'sin_ubicacion', minutos: null });
    }
  }
  return tramos;
}

/** "45 min", "1 h 05 min". */
export function duracionCorta(minutos: number): string {
  if (minutos < 60) return `${minutos} min`;
  return `${Math.floor(minutos / 60)} h ${String(minutos % 60).padStart(2, '0')} min`;
}

export interface InformeDiario {
  fecha: string;
  tecnico: string;
  tareas: TareaDiaria[];
  ordenes: OtDelDia[];
  visitas: VisitaDelDia[];
}

export interface DiaConActividad {
  fecha: string;
  tareas: number;
  ordenes: number;
  visitas: number;
}

type Fila = Record<string, unknown>;
const txt = (v: unknown) => (v === null || v === undefined ? null : String(v));

/** Pasa el JSON de la base (snake_case) a los tipos de arriba. */
export function leerInforme(x: unknown): InformeDiario {
  const r = (x ?? {}) as Fila;
  const lista = (v: unknown) => (Array.isArray(v) ? (v as Fila[]) : []);
  return {
    fecha: String(r.fecha ?? ''),
    tecnico: String(r.tecnico ?? ''),
    tareas: lista(r.tareas).map((t) => ({
      id: String(t.id),
      localId: txt(t.local_id),
      local: txt(t.local),
      lugar: txt(t.lugar),
      descripcion: String(t.descripcion ?? ''),
      version: Number(t.version ?? 1),
      creadoEn: String(t.creado_en ?? ''),
    })),
    ordenes: lista(r.ordenes).map((o) => ({
      id: String(o.id),
      numero: Number(o.numero ?? 0),
      titulo: String(o.titulo ?? ''),
      tipo: String(o.tipo ?? ''),
      origen: String(o.origen ?? ''),
      estado: String(o.estado ?? ''),
      local: txt(o.local),
      deTicket: Boolean(o.de_ticket),
      programadaPara: txt(o.programada_para),
      iniciadaEn: txt(o.iniciada_en),
      finalizadaEn: txt(o.finalizada_en),
    })),
    visitas: lista(r.visitas).map((v) => ({
      tipo: v.tipo === 'salida' ? 'salida' : 'llegada',
      localId: txt(v.local_id),
      local: txt(v.local),
      registradaEn: String(v.registrada_en ?? ''),
      origen: v.origen === 'gps' || v.origen === 'sin_ubicacion' ? v.origen : 'manual',
    })),
  };
}

export function leerDias(x: unknown): DiaConActividad[] {
  return (Array.isArray(x) ? (x as Fila[]) : []).map((d) => ({
    fecha: String(d.fecha),
    tareas: Number(d.tareas ?? 0),
    ordenes: Number(d.ordenes ?? 0),
    visitas: Number(d.visitas ?? 0),
  }));
}

/** Dónde se hizo: el local o el lugar escrito. */
export const dondeTarea = (t: Pick<TareaDiaria, 'local' | 'lugar'>) => t.local ?? t.lugar ?? '';

export type ErrorTarea = 'descripcion' | 'donde' | null;

/** Lo mismo que controla la base: qué hizo (1 a 2000) y dónde (un local o un lugar de 1 a 200). */
export function validarTarea(d: { localId: string | null; lugar: string; descripcion: string }): ErrorTarea {
  const desc = d.descripcion.trim();
  if (!desc || desc.length > LARGO_TAREA) return 'descripcion';
  const lugar = d.lugar.trim();
  if (!d.localId && (!lugar || lugar.length > LARGO_LUGAR)) return 'donde';
  return null;
}

/** Suma o resta días a una fecha AAAA-MM-DD. */
export function sumarDias(fecha: string, n: number): string {
  const d = new Date(`${fecha}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

/** La base deja cargar y corregir tareas de hoy y de ayer. */
export const diaEditable = (fecha: string, hoy: string) => fecha === hoy || fecha === sumarDias(hoy, -1);
