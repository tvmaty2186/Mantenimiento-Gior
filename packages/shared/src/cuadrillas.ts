/**
 * Cuadrillas de técnicos (ADR 154): lo que devuelven public.cuadrillas_del_dia() y public.mi_cuadrilla(), y el color
 * de cada una, igual en el panel y en la app.
 */

/**
 * invitado: le toca confirmar a él; espera: pidió armar o sumarse y espera que confirme un compañero;
 * confirmado: está en la cuadrilla.
 */
export type EstadoIntegrante = 'invitado' | 'espera' | 'confirmado';

export interface IntegranteCuadrilla {
  id: string;
  usuarioId: string;
  nombre: string;
  estado: EstadoIntegrante;
  desde: string | null;
  /** Cuándo salió (null: sigue). */
  hasta: string | null;
  /** Quien mira lo puede mover o sacar. */
  gestionable: boolean;
}

/** Vehículo de la empresa. Tiene un responsable desde que lo recibe hasta que lo recibe otro (ADR 156). */
export interface Vehiculo {
  id: string;
  nombre: string;
  patente: string | null;
  modelo: string | null;
}
export interface VehiculoDelDia extends Vehiculo {
  /** El técnico que lo tiene ahora; null si está libre. */
  loTiene: string | null;
  loTieneId: string | null;
  kilometros: number | null;
}
export interface VehiculoEnUso extends Vehiculo {
  conductorId: string | null;
  conductor: string | null;
  /** Se lo dieron y todavía no lo recibió. */
  pendiente: boolean;
  entregaId: string | null;
}

export interface Cuadrilla {
  id: string;
  numero: number;
  creadoEn: string;
  /** La armó un coordinador en el panel (si no, un técnico desde la app). */
  desdePanel: boolean;
  armadaPor: string;
  terminadaEn: string | null;
  vehiculo: VehiculoEnUso | null;
  integrantes: IntegranteCuadrilla[];
}

export interface CuadrillasDelDia {
  fecha: string;
  cuadrillas: Cuadrilla[];
  /** Técnicos sin cuadrilla ese día. */
  sueltos: Array<{ id: string; nombre: string; vehiculo: VehiculoEnUso | null }>;
  /** Los vehículos activos y quién lleva cada uno ese día. */
  vehiculos: VehiculoDelDia[];
}

/** Una cuadrilla mía, de hoy o de un día que viene. */
export interface MiCuadrilla {
  integranteId: string;
  estado: EstadoIntegrante;
  desde: string | null;
  fecha: string;
  cuadrillaId: string;
  numero: number;
  desdePanel: boolean;
  sumadoPor: string;
  vehiculo: VehiculoEnUso | null;
  integrantes: IntegranteCuadrilla[];
}

export interface EstadoMiCuadrilla {
  /** Puede andar en cuadrilla (técnicos). */
  puede: boolean;
  cuadrillas: MiCuadrilla[];
  companeros: Array<{ id: string; nombre: string; cuadrilla: number | null }>;
  /** El que tiene a su nombre. */
  vehiculo: VehiculoEnUso | null;
  vehiculos: VehiculoDelDia[];
}

type Fila = Record<string, unknown>;
const txt = (v: unknown) => (v === null || v === undefined ? null : String(v));
const lista = (v: unknown) => (Array.isArray(v) ? (v as Fila[]) : []);

const leerVehiculo = (v: Fila): Vehiculo => ({ id: String(v.id), nombre: String(v.nombre ?? ''), patente: txt(v.patente), modelo: txt(v.modelo) });
const leerDelDia = (x: unknown): VehiculoDelDia[] => lista(x).map((v) => ({ ...leerVehiculo(v), loTiene: txt(v.lo_tiene), loTieneId: txt(v.lo_tiene_id), kilometros: v.kilometros === null || v.kilometros === undefined ? null : Number(v.kilometros) }));
const leerEnUso = (x: unknown): VehiculoEnUso | null => {
  if (!x || typeof x !== 'object') return null;
  const v = x as Fila;
  return { ...leerVehiculo(v), conductorId: txt(v.conductor_id), conductor: txt(v.conductor), pendiente: v.pendiente === true, entregaId: txt(v.entrega_id) };
};

const leerIntegrante = (i: Fila): IntegranteCuadrilla => ({
  id: String(i.id),
  usuarioId: String(i.usuario_id),
  nombre: String(i.nombre ?? ''),
  estado: (i.estado as EstadoIntegrante) ?? 'invitado',
  desde: txt(i.desde),
  hasta: txt(i.hasta),
  gestionable: i.gestionable === true,
});

export function leerCuadrillas(x: unknown): CuadrillasDelDia {
  const r = (x ?? {}) as Fila;
  return {
    fecha: String(r.fecha ?? ''),
    cuadrillas: lista(r.cuadrillas).map((c) => ({
      id: String(c.id),
      numero: Number(c.numero),
      creadoEn: String(c.creado_en ?? ''),
      desdePanel: c.desde_panel === true,
      armadaPor: String(c.armada_por ?? ''),
      terminadaEn: txt(c.terminada_en),
      vehiculo: leerEnUso(c.vehiculo),
      integrantes: lista(c.integrantes).map(leerIntegrante),
    })),
    sueltos: lista(r.sueltos).map((s) => ({ id: String(s.id), nombre: String(s.nombre ?? ''), vehiculo: leerEnUso(s.vehiculo) })),
    vehiculos: leerDelDia(r.vehiculos),
  };
}

export function leerMiCuadrilla(x: unknown): EstadoMiCuadrilla {
  const r = (x ?? {}) as Fila;
  return {
    puede: r.puede === true,
    cuadrillas: lista(r.cuadrillas).map((c) => ({
      integranteId: String(c.integrante_id),
      estado: (c.estado as EstadoIntegrante) ?? 'invitado',
      desde: txt(c.desde),
      fecha: String(c.fecha ?? ''),
      cuadrillaId: String(c.cuadrilla_id),
      numero: Number(c.numero),
      desdePanel: c.desde_panel === true,
      sumadoPor: String(c.sumado_por ?? ''),
      vehiculo: leerEnUso(c.vehiculo),
      integrantes: lista(c.integrantes).map(leerIntegrante),
    })),
    companeros: lista(r.companeros).map((c) => ({
      id: String(c.id),
      nombre: String(c.nombre ?? ''),
      cuadrilla: c.cuadrilla === null || c.cuadrilla === undefined ? null : Number(c.cuadrilla),
    })),
    vehiculo: leerEnUso(r.vehiculo),
    vehiculos: leerDelDia(r.vehiculos),
  };
}

/** Color de la cuadrilla según su número del día (todos con texto blanco encima, contraste AA). */
export const COLORES_CUADRILLA = ['#1d4ed8', '#15803d', '#c2410c', '#7c3aed', '#0f766e', '#be185d'] as const;
export const colorCuadrilla = (numero: number): string =>
  COLORES_CUADRILLA[(((numero - 1) % COLORES_CUADRILLA.length) + COLORES_CUADRILLA.length) % COLORES_CUADRILLA.length]!;

/** "Pedro", "Pedro y Juan", "Pedro, Juan y María". */
export function nombresJuntos(nombres: readonly string[]): string {
  if (nombres.length < 2) return nombres[0] ?? '';
  return `${nombres.slice(0, -1).join(', ')} y ${nombres.at(-1)}`;
}

/** Los que están ahora en la cuadrilla (confirmados o por confirmar). */
export const vigentes = (c: { integrantes: readonly IntegranteCuadrilla[] }) => c.integrantes.filter((i) => i.hasta === null);

/** Los nombres de los demás de la cuadrilla. */
export const companerosDe = (c: { integrantes: readonly IntegranteCuadrilla[] }, usuarioId: string) =>
  vigentes(c).filter((i) => i.usuarioId !== usuarioId).map((i) => i.nombre);

/** En qué cuadrilla vigente está el técnico. Si tiene varias sin confirmar, primero la confirmada. */
export function cuadrillaDe(dia: CuadrillasDelDia, usuarioId: string): { cuadrilla: Cuadrilla; integrante: IntegranteCuadrilla } | null {
  const suyas = dia.cuadrillas
    .filter((c) => c.terminadaEn === null)
    .flatMap((cuadrilla) => vigentes(cuadrilla).filter((i) => i.usuarioId === usuarioId).map((integrante) => ({ cuadrilla, integrante })));
  return suyas.find((x) => x.integrante.estado === 'confirmado') ?? suyas[0] ?? null;
}

/** Los compañeros de cuadrilla de los elegidos que todavía no están elegidos (para sumarlos a la OT de un toque). */
export function companerosSinElegir(dia: CuadrillasDelDia, elegidos: readonly string[]): Array<{ id: string; nombre: string; con: string }> {
  const salida = new Map<string, { id: string; nombre: string; con: string }>();
  for (const id of elegidos) {
    const x = cuadrillaDe(dia, id);
    if (!x) continue;
    for (const i of vigentes(x.cuadrilla)) {
      if (!elegidos.includes(i.usuarioId)) salida.set(i.usuarioId, { id: i.usuarioId, nombre: i.nombre, con: x.integrante.nombre });
    }
  }
  return [...salida.values()];
}
