import { fechaLatina } from './fechas';
import type { Vehiculo, VehiculoDelDia } from './cuadrillas';

/**
 * Entrega de vehículos entre técnicos (ADR 156): lo que devuelven public.estado_vehiculos(), historial_vehiculo() y
 * mi_vehiculo(), y los textos que se arman igual en el panel y en la app.
 */
export const ITEMS_CONTROL = ['limpieza', 'combustible', 'aceite', 'agua', 'ruedas'] as const;
export type ItemControl = (typeof ITEMS_CONTROL)[number];
/** true: bien; false: mal. */
export type ControlVehiculo = Record<ItemControl, boolean>;

export interface EntregaVehiculo {
  id: string;
  vehiculoId: string;
  /** Quién lo recibió o lo tiene que recibir. */
  usuarioId: string;
  quien: string;
  /** Quién lo tenía antes. */
  anterior: string | null;
  estado: 'pendiente' | 'vigente' | 'terminada' | 'cancelada';
  desdePanel: boolean;
  pedidaPor: string;
  desde: string | null;
  hasta: string | null;
  kilometros: number | null;
  control: ControlVehiculo | null;
  nota: string | null;
  /** Lo que contestó el anterior: true "Está bien", false "No fue así", null todavía nada. */
  conforme: boolean | null;
}

export interface EventoVehiculo {
  id: string;
  vehiculoId: string;
  titulo: string;
  detalle: string | null;
  automatico: boolean;
  venceKm: number | null;
  venceEl: string | null;
  /** Ya hay que hacerlo (los cargados a mano, siempre). */
  toca: boolean;
  estado: 'pendiente' | 'hecho' | 'cancelado';
  pidio: string | null;
  creadoEn: string;
  cerradoEn: string | null;
  cerradoPor: string | null;
  cerradoKm: number | null;
}

export interface MultaVehiculo {
  id: string;
  vehiculoId: string;
  vehiculo: string;
  usuarioId: string | null;
  quien: string | null;
  fecha: string;
  hora: string | null;
  motivo: string;
  lugar: string | null;
  acta: string | null;
  importe: number | null;
  venceEl: string | null;
  pagadaEn: string | null;
  anulada: boolean;
  /** true "Enterado", false "No era yo", null todavía no contestó. */
  eraYo: boolean | null;
  version: number;
}

/** Un vehículo en la pantalla Vehículos: quién lo tiene, cómo está y qué le falta. */
export interface EstadoVehiculo extends Vehiculo {
  activo: boolean;
  version: number;
  kilometros: number | null;
  /** La última vez que alguien lo recibió. Si sigue vigente, es quien lo tiene ahora. */
  ultima: EntregaVehiculo | null;
  pendiente: EntregaVehiculo | null;
  eventos: EventoVehiculo[];
  multasSinPagar: number;
}

export interface HistorialVehiculo {
  entregas: EntregaVehiculo[];
  eventos: EventoVehiculo[];
  multas: MultaVehiculo[];
}

export const TIPOS_REGLA = ['cada_km', 'a_km', 'cada_meses'] as const;
export type TipoRegla = (typeof TIPOS_REGLA)[number];
/** Evento automático. */
export interface ReglaVehiculo {
  id: string;
  /** null: todos los vehículos. */
  vehiculoId: string | null;
  titulo: string;
  tipo: TipoRegla;
  valor: number;
  /** Kilómetros o días antes. */
  avisoAntes: number;
  activo: boolean;
  version: number;
}

export interface MiVehiculo {
  /** Puede llevar vehículos (técnicos). */
  puede: boolean;
  actual: { vehiculo: VehiculoDelDia; desde: string; entregando: { id: string; a: string } | null } | null;
  eventos: EventoVehiculo[];
  /** Los que le están entregando y falta que reciba. */
  recibir: Array<{ id: string; vehiculo: VehiculoDelDia; pidio: string; desdePanel: boolean }>;
  /** Cómo recibió otro el que él tenía: le toca decir si está bien. */
  contestar: Array<EntregaVehiculo & { vehiculo: string }>;
  multas: MultaVehiculo[];
  vehiculos: VehiculoDelDia[];
  companeros: Array<{ id: string; nombre: string }>;
}

type Fila = Record<string, unknown>;
const txt = (v: unknown) => (v === null || v === undefined ? null : String(v));
const num = (v: unknown) => (v === null || v === undefined ? null : Number(v));
const sn = (v: unknown) => (typeof v === 'boolean' ? v : null);
const lista = (v: unknown) => (Array.isArray(v) ? (v as Fila[]) : []);
const fila = (v: unknown): Fila | null => (v && typeof v === 'object' ? (v as Fila) : null);

export function leerEntrega(x: unknown): EntregaVehiculo | null {
  const e = fila(x);
  if (!e) return null;
  const c = fila(e.control);
  return {
    id: String(e.id),
    vehiculoId: String(e.vehiculo_id),
    usuarioId: String(e.usuario_id),
    quien: String(e.quien ?? ''),
    anterior: txt(e.anterior),
    estado: e.estado as EntregaVehiculo['estado'],
    desdePanel: e.desde_panel === true,
    pedidaPor: String(e.pedida_por ?? ''),
    desde: txt(e.desde),
    hasta: txt(e.hasta),
    kilometros: num(e.kilometros),
    control: c ? (Object.fromEntries(ITEMS_CONTROL.map((i) => [i, c[i] === true])) as ControlVehiculo) : null,
    nota: txt(e.nota),
    conforme: sn(e.conforme),
  };
}

const leerEvento = (e: Fila): EventoVehiculo => ({
  id: String(e.id),
  vehiculoId: String(e.vehiculo_id),
  titulo: String(e.titulo ?? ''),
  detalle: txt(e.detalle),
  automatico: e.automatico === true,
  venceKm: num(e.vence_km),
  venceEl: txt(e.vence_el),
  toca: e.toca === true,
  estado: e.estado as EventoVehiculo['estado'],
  pidio: txt(e.pidio),
  creadoEn: String(e.creado_en ?? ''),
  cerradoEn: txt(e.cerrado_en),
  cerradoPor: txt(e.cerrado_por),
  cerradoKm: num(e.cerrado_km),
});

const leerMulta = (m: Fila): MultaVehiculo => ({
  id: String(m.id),
  vehiculoId: String(m.vehiculo_id),
  vehiculo: String(m.vehiculo ?? ''),
  usuarioId: txt(m.usuario_id),
  quien: txt(m.quien),
  fecha: String(m.fecha ?? ''),
  hora: txt(m.hora),
  motivo: String(m.motivo ?? ''),
  lugar: txt(m.lugar),
  acta: txt(m.acta),
  importe: num(m.importe),
  venceEl: txt(m.vence_el),
  pagadaEn: txt(m.pagada_en),
  anulada: m.anulada === true,
  eraYo: sn(m.era_yo),
  version: Number(m.version ?? 1),
});

const leerBase = (v: Fila): Vehiculo => ({ id: String(v.id), nombre: String(v.nombre ?? ''), patente: txt(v.patente), modelo: txt(v.modelo) });

export function leerEstadoVehiculos(x: unknown): EstadoVehiculo[] {
  return lista(x).map((v) => ({
    ...leerBase(v),
    activo: v.activo === true,
    version: Number(v.version ?? 1),
    kilometros: num(v.kilometros),
    ultima: leerEntrega(v.ultima),
    pendiente: leerEntrega(v.pendiente),
    eventos: lista(v.eventos).map(leerEvento),
    multasSinPagar: Number(v.multas_sin_pagar ?? 0),
  }));
}

export function leerHistorialVehiculo(x: unknown): HistorialVehiculo {
  const h = fila(x) ?? {};
  return {
    entregas: lista(h.entregas).flatMap((e) => leerEntrega(e) ?? []),
    eventos: lista(h.eventos).map(leerEvento),
    multas: lista(h.multas).map(leerMulta),
  };
}

export function leerMiVehiculo(x: unknown): MiVehiculo {
  const r = fila(x) ?? {};
  const vehiculos: VehiculoDelDia[] = lista(r.vehiculos).map((v) => ({
    ...leerBase(v), loTiene: txt(v.lo_tiene), loTieneId: txt(v.lo_tiene_id), kilometros: num(v.kilometros),
  }));
  const el = (id: unknown): VehiculoDelDia =>
    vehiculos.find((v) => v.id === String(id)) ?? { id: String(id), nombre: '', patente: null, modelo: null, loTiene: null, loTieneId: null, kilometros: null };
  const a = fila(r.actual);
  const da = a ? fila(a.entregando) : null;
  return {
    puede: r.puede === true,
    actual: a ? { vehiculo: el(a.vehiculo_id), desde: String(a.desde ?? ''), entregando: da ? { id: String(da.id), a: String(da.a ?? '') } : null } : null,
    eventos: lista(r.eventos).map(leerEvento),
    recibir: lista(r.recibir).map((p) => ({ id: String(p.id), vehiculo: el(p.vehiculo_id), pidio: String(p.pidio ?? ''), desdePanel: p.desde_panel === true })),
    contestar: lista(r.contestar).flatMap((c) => {
      const e = leerEntrega(c);
      return e ? [{ ...e, vehiculo: el(e.vehiculoId).nombre }] : [];
    }),
    multas: lista(r.multas).map(leerMulta),
    vehiculos,
    companeros: lista(r.companeros).map((c) => ({ id: String(c.id), nombre: String(c.nombre ?? '') })),
  };
}

/** Quién lo tiene ahora (null: libre). */
export const quienLoTiene = (v: Pick<EstadoVehiculo, 'ultima'>): EntregaVehiculo | null => (v.ultima?.estado === 'vigente' ? v.ultima : null);

/** Lo que está mal, en el orden del control. */
export const itemsMal = (c: ControlVehiculo): ItemControl[] => ITEMS_CONTROL.filter((i) => !c[i]);

/** 99640 → "99.640". */
export const miles = (n: number): string => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');

/** Lo que se escribe en "Kilómetros" ("99.640", "99640"): el número, o null si no se entiende. */
export function leerKilometros(texto: string): number | null {
  const t = texto.trim();
  if (!/^\d{1,3}(\.\d{3})+$|^\d+$/.test(t)) return null;
  const n = Number(t.replace(/\./g, ''));
  return n <= 2_000_000 ? n : null;
}

/** Lo que falta para un evento, o cuánto se pasó. Vacío si no tiene kilómetros ni fecha. */
export function faltaEvento(e: Pick<EventoVehiculo, 'venceKm' | 'venceEl'>, km: number | null, hoy: string): { texto: string; pasado: boolean } {
  if (e.venceKm !== null) {
    if (km === null) return { texto: `A los ${miles(e.venceKm)} km`, pasado: false };
    const falta = e.venceKm - km;
    if (falta > 0) return { texto: falta === 1 ? 'Falta 1 km' : `Faltan ${miles(falta)} km`, pasado: false };
    return { texto: falta === 0 ? 'Le toca ahora' : `Se pasó ${miles(-falta)} km`, pasado: true };
  }
  if (e.venceEl !== null) {
    if (e.venceEl === hoy) return { texto: 'Para hoy', pasado: false };
    return e.venceEl < hoy ? { texto: `Era para el ${fechaLatina(e.venceEl)}`, pasado: true } : { texto: `Para el ${fechaLatina(e.venceEl)}`, pasado: false };
  }
  return { texto: '', pasado: false };
}

/** "Cada 10.000 km · avisa 500 km antes". */
export function textoRegla(r: Pick<ReglaVehiculo, 'tipo' | 'valor' | 'avisoAntes'>): string {
  const cuando =
    r.tipo === 'cada_km' ? `Cada ${miles(r.valor)} km` : r.tipo === 'a_km' ? `Al llegar a ${miles(r.valor)} km` : r.valor === 1 ? 'Todos los meses' : `Cada ${r.valor} meses`;
  if (r.avisoAntes === 0) return cuando;
  const antes = r.tipo === 'cada_meses' ? (r.avisoAntes === 1 ? '1 día' : `${r.avisoAntes} días`) : `${miles(r.avisoAntes)} km`;
  return `${cuando} · avisa ${antes} antes`;
}
