import { cuadrillaDe, vigentes, type CuadrillasDelDia, type VehiculoEnUso } from './cuadrillas';
import { distanciaMetros, puntoMasCercano } from './ubicacion';

/**
 * Cuadrillas en vivo (ADR 155): lee public.cuadrillas_en_vivo() y arma la escena (quién está en cada local, quién va
 * por la calle y de quién no se sabe). Es una función pura: la pantalla solo la dibuja.
 */
export interface LugarEnVivo {
  id: string;
  nombre: string;
  marca: string | null;
  clase: 'local' | 'sitio';
  lat: number;
  lng: number;
  radioM: number;
}
export interface OrdenEnVivo {
  id: string;
  numero: number;
  titulo: string;
  localId: string;
  enCurso: boolean;
}
export interface TecnicoEnVivo {
  id: string;
  nombre: string;
  /** Última posición de hoy. */
  posicion: { lat: number; lng: number; registradaEn: string } | null;
  /** Llegó a un local (marcó Llegué o se anotó sola) y todavía no salió. */
  visita: { localId: string; desde: string } | null;
  orden: OrdenEnVivo | null;
}
export interface EnVivo {
  lugares: LugarEnVivo[];
  tecnicos: TecnicoEnVivo[];
  /** Pedidos que todavía no tienen técnico, por local (primero el más viejo). */
  pedidos: Array<{ localId: string; cantidad: number; desde: string }>;
}

type Fila = Record<string, unknown>;
const lista = (v: unknown) => (Array.isArray(v) ? (v as Fila[]) : []);

export function leerEnVivo(x: unknown): EnVivo {
  const r = (x ?? {}) as Fila;
  return {
    lugares: lista(r.lugares).map((l) => ({
      id: String(l.id), nombre: String(l.nombre ?? ''), marca: l.marca ? String(l.marca) : null,
      clase: l.clase === 'sitio' ? 'sitio' : 'local', lat: Number(l.lat), lng: Number(l.lng), radioM: Number(l.radio_m),
    })),
    tecnicos: lista(r.tecnicos).map((t) => {
      const v = t.visita as Fila | null | undefined;
      const o = t.orden as Fila | null | undefined;
      return {
        id: String(t.id), nombre: String(t.nombre ?? ''),
        posicion: t.registrada_en ? { lat: Number(t.lat), lng: Number(t.lng), registradaEn: String(t.registrada_en) } : null,
        visita: v ? { localId: String(v.local_id), desde: String(v.desde) } : null,
        orden: o ? { id: String(o.id), numero: Number(o.numero), titulo: String(o.titulo ?? ''), localId: String(o.local_id), enCurso: o.en_curso === true } : null,
      };
    }),
    pedidos: lista(r.pedidos).map((p) => ({ localId: String(p.local_id), cantidad: Number(p.cantidad), desde: String(p.desde ?? '') })),
  };
}

/**
 * El celular manda la posición cada 2 minutos si se mueve y cada 30 si está quieto (MINUTOS_SIGUE_AHI). Por eso recién
 * se da por perdido después de 35, y fuera de un local pasa de "En viaje" a "Detenido" a los 10.
 */
export const MINUTOS_SIN_SENAL = 35;
export const MINUTOS_EN_VIAJE = 10;
/** Cuánto se puede alejar del local sin que se dé por terminada una visita que quedó abierta. */
const TOLERANCIA_VISITA_M = 300;

export type EstadoEnVivo = 'lugar' | 'viaje' | 'detenido' | 'sin_senal';

export interface PersonaEnVivo {
  id: string;
  nombre: string;
  estado: EstadoEnVivo;
  lugar: LugarEnVivo | null;
  /** Hora de llegada, si se sabe. */
  desde: string | null;
  /** Hace cuántos minutos llegó la última posición; null si hoy no llegó ninguna. */
  haceMin: number | null;
  orden: OrdenEnVivo | null;
  posicion: TecnicoEnVivo['posicion'];
}

/** Una cuadrilla (o uno que anda solo) en un punto de la escena. */
export interface GrupoEnVivo {
  clave: string;
  /** null: anda solo. */
  cuadrillaId: string | null;
  numero: number | null;
  personas: PersonaEnVivo[];
  /** El vehículo se dibuja en un solo lugar: donde está quien maneja o, si no se sabe, donde hay más gente. */
  vehiculo: VehiculoEnUso | null;
  /** La cuadrilla tiene vehículo, pero se dibuja con los otros integrantes. */
  vehiculoAparte: boolean;
  orden: OrdenEnVivo | null;
}
export interface PuntoEscena {
  lugar: LugarEnVivo;
  grupos: GrupoEnVivo[];
  /** Los que tienen una OT ahí y están en la calle. */
  enCamino: GrupoEnVivo[];
  pedidos: number;
}
export interface EscenaEnVivo {
  personas: PersonaEnVivo[];
  /** Lugares con gente, después los que esperan a alguien y al final los pedidos sin nadie. */
  puntos: PuntoEscena[];
  calle: GrupoEnVivo[];
  /** Cuadrillas (no sueltos) con gente de la que no se sabe dónde está. */
  sinSenal: GrupoEnVivo[];
  /** Locales con pedidos sin técnico que no entraron en la escena. */
  otrosConPedidos: number;
  cuenta: { lugar: number; viaje: number; sinSenal: number; vehiculosEnUso: number; vehiculos: number };
}

export function ubicar(t: TecnicoEnVivo, lugares: readonly LugarEnVivo[], ahora: Date): PersonaEnVivo {
  const p = t.posicion;
  const haceMin = p ? Math.max(0, Math.floor((ahora.getTime() - new Date(p.registradaEn).getTime()) / 60_000)) : null;
  const base = { id: t.id, nombre: t.nombre, orden: t.orden, haceMin, posicion: p };
  if (!p || haceMin === null || haceMin >= MINUTOS_SIN_SENAL) return { ...base, estado: 'sin_senal', lugar: null, desde: null };
  const visitado = t.visita ? lugares.find((l) => l.id === t.visita!.localId) : undefined;
  if (t.visita && visitado && distanciaMetros(p.lat, p.lng, visitado.lat, visitado.lng) <= visitado.radioM + TOLERANCIA_VISITA_M) {
    return { ...base, estado: 'lugar', lugar: visitado, desde: t.visita.desde };
  }
  const cerca = puntoMasCercano(p.lat, p.lng, lugares.filter((l) => distanciaMetros(p.lat, p.lng, l.lat, l.lng) <= l.radioM));
  if (cerca) return { ...base, estado: 'lugar', lugar: cerca.punto, desde: null };
  return { ...base, estado: haceMin <= MINUTOS_EN_VIAJE ? 'viaje' : 'detenido', lugar: null, desde: null };
}

export function armarEscena(dia: CuadrillasDelDia, vivo: EnVivo, ahora: Date, maxPedidos = 6): EscenaEnVivo {
  const personas = vivo.tecnicos.map((t) => ubicar(t, vivo.lugares, ahora));
  const donde = (p: PersonaEnVivo) => (p.estado === 'lugar' ? p.lugar!.id : p.estado === 'sin_senal' ? 'sin_senal' : 'calle');

  // Un grupo por cuadrilla y por lugar: si la cuadrilla está repartida, aparece en cada uno.
  const grupos = new Map<string, GrupoEnVivo & { punto: string }>();
  for (const p of personas) {
    const c = cuadrillaDe(dia, p.id)?.cuadrilla ?? null;
    const punto = donde(p);
    const clave = `${c?.id ?? p.id}@${punto}`;
    const g = grupos.get(clave);
    if (g) g.personas.push(p);
    else {
      grupos.set(clave, {
        clave, punto, cuadrillaId: c?.id ?? null, numero: c?.numero ?? null, personas: [p], orden: null, vehiculoAparte: false,
        vehiculo: c ? c.vehiculo : (dia.sueltos.find((s) => s.id === p.id)?.vehiculo ?? null),
      });
    }
  }
  const todos = [...grupos.values()].sort((a, b) => (a.numero ?? 999) - (b.numero ?? 999) || a.personas[0]!.nombre.localeCompare(b.personas[0]!.nombre, 'es'));
  for (const c of dia.cuadrillas) {
    const suyos = todos.filter((g) => g.cuadrillaId === c.id);
    if (!c.vehiculo || suyos.length < 2) continue;
    const con = suyos.find((g) => g.personas.some((p) => p.id === c.vehiculo!.conductorId)) ?? [...suyos].sort((a, b) => b.personas.length - a.personas.length)[0]!;
    for (const g of suyos) {
      if (g === con) continue;
      g.vehiculo = null;
      g.vehiculoAparte = true;
    }
  }
  // La OT que se muestra: en un lugar, solo la de ese lugar o la que está en curso.
  for (const g of todos) {
    const ordenes = g.personas.flatMap((p) => (p.orden ? [p.orden] : [])).filter((o) => g.punto === 'calle' || o.enCurso || o.localId === g.punto);
    g.orden = ordenes.find((o) => o.localId === g.punto) ?? ordenes.find((o) => o.enCurso) ?? ordenes[0] ?? null;
  }

  const calle = todos.filter((g) => g.punto === 'calle');
  const puntos: PuntoEscena[] = [];
  const pedidosDe = new Map(vivo.pedidos.map((p) => [p.localId, p.cantidad]));
  const agregar = (lugar: LugarEnVivo) => {
    const x: PuntoEscena = {
      lugar,
      grupos: todos.filter((g) => g.punto === lugar.id),
      enCamino: calle.filter((g) => g.orden?.localId === lugar.id),
      pedidos: pedidosDe.get(lugar.id) ?? 0,
    };
    puntos.push(x);
    return x;
  };
  for (const l of vivo.lugares) if (todos.some((g) => g.punto === l.id)) agregar(l);
  for (const l of vivo.lugares) if (!puntos.some((p) => p.lugar.id === l.id) && calle.some((g) => g.orden?.localId === l.id)) agregar(l);
  let otrosConPedidos = 0;
  let mostrados = 0;
  for (const p of vivo.pedidos) {
    if (puntos.some((x) => x.lugar.id === p.localId)) continue;
    const l = vivo.lugares.find((x) => x.id === p.localId);
    if (l && mostrados < maxPedidos) {
      agregar(l);
      mostrados += 1;
    } else otrosConPedidos += 1;
  }
  return {
    personas,
    puntos,
    calle,
    sinSenal: todos.filter((g) => g.punto === 'sin_senal' && g.cuadrillaId !== null),
    otrosConPedidos,
    cuenta: {
      lugar: personas.filter((p) => p.estado === 'lugar').length,
      viaje: personas.filter((p) => p.estado === 'viaje' || p.estado === 'detenido').length,
      sinSenal: personas.filter((p) => p.estado === 'sin_senal').length,
      vehiculosEnUso: dia.vehiculos.filter((v) => v.loTiene !== null).length,
      vehiculos: dia.vehiculos.length,
    },
  };
}

/** Los que se pueden elegir para manejar: los que están en la cuadrilla. */
export const quienesManejan = (dia: CuadrillasDelDia, cuadrillaId: string) =>
  vigentes(dia.cuadrillas.find((c) => c.id === cuadrillaId) ?? { integrantes: [] }).map((i) => ({ id: i.usuarioId, nombre: i.nombre }));
