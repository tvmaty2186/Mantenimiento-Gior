import type { EstadoOrden, OrdenAgenda, PrioridadOrden } from '@/lib/datos/tipos';
import { diaDe, esDia, lunesDe, sumarDias } from './fechas';

/**
 * Lógica del almanaque de OT (ADR 127): vistas mes/semana/día, filtros y búsqueda. Sin React, para probarla sola
 * y reusarla (app de técnicos, IA, APIs externas).
 */

export type VistaAgenda = 'mes' | 'semana' | 'dia';
export const VISTAS_AGENDA: readonly VistaAgenda[] = ['mes', 'semana', 'dia'];
export const esVista = (v: unknown): v is VistaAgenda => typeof v === 'string' && (VISTAS_AGENDA as readonly string[]).includes(v);

/** Estados en los que la OT todavía no terminó. */
export const ESTADOS_ABIERTOS: readonly EstadoOrden[] = ['nueva', 'asignada', 'en_curso', 'pausada', 'devuelta'];
export const estaAbierta = (o: Pick<OrdenAgenda, 'estado'>) => ESTADOS_ABIERTOS.includes(o.estado);

/** Valor del filtro de técnico para las OT sin nadie asignado. */
export const SIN_ASIGNAR = '__sin_asignar__';

export interface RangoAgenda {
  /** Primer día que se muestra (AAAA-MM-DD). */
  desde: string;
  /** Día siguiente al último que se muestra. */
  hasta: string;
  dias: string[];
}

/** Días que muestra cada vista. El mes arranca el lunes de la semana del día 1 y termina el domingo de la del último. */
export function rangoVista(vista: VistaAgenda, fecha: string): RangoAgenda {
  if (vista === 'dia') return { desde: fecha, hasta: sumarDias(fecha, 1), dias: [fecha] };
  if (vista === 'semana') {
    const lunes = lunesDe(fecha);
    return { desde: lunes, hasta: sumarDias(lunes, 7), dias: Array.from({ length: 7 }, (_, i) => sumarDias(lunes, i)) };
  }
  const primero = `${fecha.slice(0, 7)}-01`;
  const ultimo = sumarDias(primerDiaMes(fecha, 1), -1);
  const desde = lunesDe(primero);
  const hasta = sumarDias(lunesDe(ultimo), 7);
  const cantidad = Math.round((Date.parse(`${hasta}T00:00:00Z`) - Date.parse(`${desde}T00:00:00Z`)) / 86_400_000);
  return { desde, hasta, dias: Array.from({ length: cantidad }, (_, i) => sumarDias(desde, i)) };
}

/** Día 1 del mes de `fecha` corrido `n` meses: primerDiaMes("2026-12-19", 1) = "2027-01-01". */
export function primerDiaMes(fecha: string, n = 0): string {
  const d = new Date(Date.UTC(Number(fecha.slice(0, 4)), Number(fecha.slice(5, 7)) - 1 + n, 1));
  return d.toISOString().slice(0, 10);
}

/** Fecha de la página anterior (-1) o siguiente (+1) según la vista. */
export function moverFecha(vista: VistaAgenda, fecha: string, n: number): string {
  if (vista === 'dia') return sumarDias(fecha, n);
  if (vista === 'semana') return sumarDias(lunesDe(fecha), 7 * n);
  return primerDiaMes(fecha, n);
}

const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];

/** Título de la página: "Diciembre 2026", "14/12 – 20/12/2026" o "sábado 19/12/2026". */
export function tituloVista(vista: VistaAgenda, fecha: string): string {
  const dm = (d: string) => `${d.slice(8, 10)}/${d.slice(5, 7)}`;
  if (vista === 'mes') {
    const m = MESES[Number(fecha.slice(5, 7)) - 1] ?? '';
    return `${m.charAt(0).toUpperCase()}${m.slice(1)} ${fecha.slice(0, 4)}`;
  }
  if (vista === 'semana') {
    const lunes = lunesDe(fecha);
    const domingo = sumarDias(lunes, 6);
    return `${dm(lunes)} – ${dm(domingo)}/${domingo.slice(0, 4)}`;
  }
  const dia = new Date(`${fecha}T12:00:00Z`).toLocaleDateString('es-AR', { weekday: 'long', timeZone: 'UTC' });
  return `${dia} ${dm(fecha)}/${fecha.slice(0, 4)}`;
}

/** Fecha válida que llegó por la dirección, o hoy. */
export const fechaValida = (v: string | undefined, hoy: string) => (v && esDia(v) ? v : hoy);

// ---------- Situación (vencida / atrasada) ----------

export type Situacion = 'vencida' | 'atrasada' | null;

/**
 * Vencida: abierta y pasó su fecha límite. Atrasada: abierta y programada para un día que ya pasó (sin fecha límite
 * vencida). Las que terminaron no tienen marca.
 */
export function situacion(o: Pick<OrdenAgenda, 'estado' | 'venceEn' | 'programadaPara'>, ahora: number): Situacion {
  if (!estaAbierta(o)) return null;
  if (o.venceEn && Date.parse(o.venceEn) < ahora) return 'vencida';
  if (o.programadaPara && diaDe(o.programadaPara) < diaDe(new Date(ahora))) return 'atrasada';
  return null;
}

// ---------- Filtros y búsqueda ----------

export interface FiltrosAgenda {
  texto: string;
  locales: string[];
  tecnicos: string[];
  tiposEquipo: string[];
  equipos: string[];
  estados: EstadoOrden[];
  prioridades: PrioridadOrden[];
  tipos: Array<'preventiva' | 'correctiva'>;
  areas: string[];
  /** Solo las vencidas o atrasadas. */
  soloDemoradas: boolean;
  /** Esconder validadas y canceladas. */
  ocultarCerradas: boolean;
}

export const FILTROS_VACIOS: FiltrosAgenda = {
  texto: '',
  locales: [],
  tecnicos: [],
  tiposEquipo: [],
  equipos: [],
  estados: [],
  prioridades: [],
  tipos: [],
  areas: [],
  soloDemoradas: false,
  ocultarCerradas: false,
};

/** Cuántos filtros hay puestos (para el botón "Filtros (3)"). La búsqueda cuenta aparte. */
export function cantidadFiltros(f: FiltrosAgenda): number {
  return (
    [f.locales, f.tecnicos, f.tiposEquipo, f.equipos, f.estados, f.prioridades, f.tipos, f.areas].filter((x) => x.length > 0).length +
    Number(f.soloDemoradas) +
    Number(f.ocultarCerradas)
  );
}

/** Lee filtros guardados (preferencias) sin confiar en su forma. */
export function leerFiltros(v: unknown): FiltrosAgenda {
  const o = (v && typeof v === 'object' ? v : {}) as Record<string, unknown>;
  const lista = (x: unknown) => (Array.isArray(x) ? x.filter((y): y is string => typeof y === 'string') : []);
  return {
    texto: typeof o.texto === 'string' ? o.texto : '',
    locales: lista(o.locales),
    tecnicos: lista(o.tecnicos),
    tiposEquipo: lista(o.tiposEquipo),
    equipos: lista(o.equipos),
    estados: lista(o.estados) as EstadoOrden[],
    prioridades: lista(o.prioridades) as PrioridadOrden[],
    tipos: lista(o.tipos).filter((t) => t === 'preventiva' || t === 'correctiva') as FiltrosAgenda['tipos'],
    areas: lista(o.areas),
    soloDemoradas: o.soloDemoradas === true,
    ocultarCerradas: o.ocultarCerradas === true,
  };
}

/** Minúsculas y sin tildes, para buscar "freidora" en "Freidora" o "camara" en "Cámara". */
export function normalizar(s: string): string {
  return s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
}

/** Texto donde busca el buscador: código, título, local, técnicos, equipos, tipo de equipo y especialidad. */
export function textoBuscable(o: OrdenAgenda): string {
  return normalizar(
    [
      `OT-${String(o.numero).padStart(6, '0')}`,
      String(o.numero),
      o.titulo,
      o.descripcion ?? '',
      o.localNombre,
      o.areaNombre ?? '',
      ...o.tecnicos,
      ...o.equipos.flatMap((e) => [e.codigo, e.nombre, e.tipo ?? '']),
    ].join(' '),
  );
}

/** ¿La OT pasa los filtros? Cada palabra buscada tiene que aparecer (en cualquier orden). */
export function pasaFiltros(o: OrdenAgenda, f: FiltrosAgenda, ahora: number): boolean {
  if (f.locales.length && !f.locales.includes(o.localId)) return false;
  if (f.tecnicos.length) {
    const sinNadie = o.tecnicoIds.length === 0;
    if (!f.tecnicos.some((t) => (t === SIN_ASIGNAR ? sinNadie : o.tecnicoIds.includes(t)))) return false;
  }
  if (f.equipos.length && !o.equipos.some((e) => f.equipos.includes(e.id))) return false;
  if (f.tiposEquipo.length && !o.equipos.some((e) => e.tipo && f.tiposEquipo.includes(e.tipo))) return false;
  if (f.estados.length && !f.estados.includes(o.estado)) return false;
  if (f.prioridades.length && !f.prioridades.includes(o.prioridad)) return false;
  if (f.tipos.length && !f.tipos.includes(o.tipo)) return false;
  if (f.areas.length && !(o.areaId && f.areas.includes(o.areaId))) return false;
  if (f.ocultarCerradas && (o.estado === 'validada' || o.estado === 'cancelada')) return false;
  if (f.soloDemoradas && situacion(o, ahora) === null) return false;
  const palabras = normalizar(f.texto).split(/\s+/).filter(Boolean);
  if (palabras.length) {
    const texto = textoBuscable(o);
    if (!palabras.every((p) => texto.includes(p))) return false;
  }
  return true;
}

export const filtrarAgenda = (ordenes: OrdenAgenda[], f: FiltrosAgenda, ahora: number) => ordenes.filter((o) => pasaFiltros(o, f, ahora));

// ---------- Opciones de los filtros ----------

export interface Opcion {
  id: string;
  nombre: string;
}

const ordenar = (xs: Opcion[]) => xs.sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));

/**
 * Opciones de los filtros: lo que trae la empresa más lo que aparece en las OT (así un técnico inactivo o un admin
 * con OT también se puede elegir: antes esas OT no se veían en ninguna fila).
 */
export function opcionesFiltros(
  ordenes: OrdenAgenda[],
  base: { locales?: Opcion[]; tecnicos?: Opcion[]; areas?: Opcion[]; tiposEquipo?: string[] } = {},
) {
  const locales = new Map((base.locales ?? []).map((x) => [x.id, x.nombre]));
  const tecnicos = new Map((base.tecnicos ?? []).map((x) => [x.id, x.nombre]));
  const areas = new Map((base.areas ?? []).map((x) => [x.id, x.nombre]));
  const tipos = new Set(base.tiposEquipo ?? []);
  const equipos = new Map<string, string>();
  for (const o of ordenes) {
    if (!locales.has(o.localId)) locales.set(o.localId, o.localNombre);
    o.tecnicoIds.forEach((id, i) => {
      if (!tecnicos.has(id)) tecnicos.set(id, o.tecnicos[i] || id);
    });
    if (o.areaId && !areas.has(o.areaId)) areas.set(o.areaId, o.areaNombre ?? '');
    for (const e of o.equipos) {
      equipos.set(e.id, `${e.codigo} · ${e.nombre}`);
      if (e.tipo) tipos.add(e.tipo);
    }
  }
  const lista = (m: Map<string, string>) => ordenar([...m].map(([id, nombre]) => ({ id, nombre })));
  return {
    locales: lista(locales),
    tecnicos: lista(tecnicos),
    areas: lista(areas),
    equipos: lista(equipos),
    tiposEquipo: ordenar([...tipos].map((t) => ({ id: t, nombre: t }))),
  };
}

// ---------- Agrupar ----------

/** OT de un día (por fecha programada, hora de Argentina), ordenadas por hora. */
export function delDia(ordenes: OrdenAgenda[], dia: string): OrdenAgenda[] {
  return ordenes
    .filter((o) => o.programadaPara && diaDe(o.programadaPara) === dia)
    .sort((a, b) => a.programadaPara!.localeCompare(b.programadaPara!) || a.numero - b.numero);
}

/** Abiertas programadas antes de `desde` (no se ven en la página y siguen pendientes). */
export const atrasadasAntes = (ordenes: OrdenAgenda[], desde: string) =>
  ordenes
    .filter((o) => estaAbierta(o) && o.programadaPara && diaDe(o.programadaPara) < desde)
    .sort((a, b) => a.programadaPara!.localeCompare(b.programadaPara!));

export const sinFecha = (ordenes: OrdenAgenda[]) => ordenes.filter((o) => estaAbierta(o) && !o.programadaPara);

/**
 * Filas de la vista "Por técnico": cada técnico con OT en esos días (aunque esté inactivo o sea admin), los que tienen
 * turno, y "Sin asignar" si hace falta. Una OT con dos técnicos sale en las dos filas.
 */
export function filasPorTecnico(ordenes: OrdenAgenda[], conTurno: Opcion[] = []): Array<Opcion & { ordenes: OrdenAgenda[] }> {
  const filas = new Map<string, Opcion & { ordenes: OrdenAgenda[] }>();
  for (const t of conTurno) filas.set(t.id, { ...t, ordenes: [] });
  const sinNadie: OrdenAgenda[] = [];
  for (const o of ordenes) {
    if (o.tecnicoIds.length === 0) sinNadie.push(o);
    o.tecnicoIds.forEach((id, i) => {
      const f = filas.get(id) ?? { id, nombre: o.tecnicos[i] || id, ordenes: [] };
      f.ordenes.push(o);
      filas.set(id, f);
    });
  }
  const lista = [...filas.values()].sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
  return sinNadie.length ? [...lista, { id: SIN_ASIGNAR, nombre: '', ordenes: sinNadie }] : lista;
}

/** Cuenta por estado (para la barra de resumen de la página). */
export function resumenEstados(ordenes: OrdenAgenda[]): Partial<Record<EstadoOrden, number>> {
  const r: Partial<Record<EstadoOrden, number>> = {};
  for (const o of ordenes) r[o.estado] = (r[o.estado] ?? 0) + 1;
  return r;
}
