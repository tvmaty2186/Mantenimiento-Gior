import { LEJOS_DEL_LOCAL_M, type AccionConUbicacion, type MarcaVisita } from './datos/tipos';

/** Resumen de un técnico en el control de visitas (ADR 071). */
export interface FilaVisitasTecnico {
  tecnico: string;
  /** Acciones hechas en la app con ubicación (iniciar, pausar, finalizar). */
  acciones: number;
  /** De esas, cuántas a más de `LEJOS_DEL_LOCAL_M` del local. */
  lejos: number;
  /** Acciones en locales sin ubicación cargada: no se puede saber la distancia. */
  sinDistancia: number;
  /** Minutos trabajados en el local: de iniciar a pausar o finalizar, con las dos acciones cerca del local. */
  minutosEnLocal: number;
}

export const esLejos = (a: AccionConUbicacion) => a.distanciaLocalM !== null && a.distanciaLocalM > LEJOS_DEL_LOCAL_M;
const cerca = (a: AccionConUbicacion) => a.distanciaLocalM !== null && a.distanciaLocalM <= LEJOS_DEL_LOCAL_M;

/**
 * Agrupa las acciones por técnico. El tiempo en el local se cuenta por OT: cada "en curso" se cierra con la pausa o
 * la finalización siguiente del mismo técnico; solo suma si las dos se hicieron cerca del local.
 */
export function resumirVisitas(acciones: AccionConUbicacion[]): { tecnicos: FilaVisitasTecnico[]; lejos: AccionConUbicacion[] } {
  const ordenadas = [...acciones].sort((a, b) => a.fecha.localeCompare(b.fecha) || a.id.localeCompare(b.id));
  const filas = new Map<string, FilaVisitasTecnico>();
  const abiertas = new Map<string, AccionConUbicacion>();
  for (const a of ordenadas) {
    const tecnico = a.por ?? '—';
    let f = filas.get(tecnico);
    if (!f) {
      f = { tecnico, acciones: 0, lejos: 0, sinDistancia: 0, minutosEnLocal: 0 };
      filas.set(tecnico, f);
    }
    f.acciones += 1;
    if (esLejos(a)) f.lejos += 1;
    if (a.distanciaLocalM === null) f.sinDistancia += 1;
    const clave = `${tecnico}|${a.otId}`;
    if (a.estado === 'en_curso') abiertas.set(clave, a);
    else if (a.estado === 'pausada' || a.estado === 'finalizada') {
      const inicio = abiertas.get(clave);
      abiertas.delete(clave);
      if (inicio && cerca(inicio) && cerca(a)) {
        f.minutosEnLocal += Math.max(0, Math.round((Date.parse(a.fecha) - Date.parse(inicio.fecha)) / 60_000));
      }
    }
  }
  return {
    tecnicos: [...filas.values()].sort((a, b) => b.lejos - a.lejos || a.tecnico.localeCompare(b.tecnico, 'es')),
    lejos: ordenadas.filter(esLejos).reverse(),
  };
}

/** Una visita marcada en la app: de "llegué" a "me fui" en el mismo local (ADR 094). */
export interface VisitaMarcada {
  id: string;
  tecnico: string;
  localNombre: string;
  llegada: string;
  /** `null`: todavía está en el local (o no marcó que se fue). */
  salida: string | null;
  minutos: number | null;
  distanciaLlegadaM: number | null;
  distanciaSalidaM: number | null;
  /**
   * La llegada fue a más de `LEJOS_DEL_LOCAL_M` del local. La salida no cuenta: el celular la anota cuando la persona
   * ya se alejó, así que siempre queda lejos (ADR 158).
   */
  lejos: boolean;
}

/** Resumen por técnico de lo marcado con "llegué / me fui". */
export interface FilaMarcasTecnico {
  tecnico: string;
  visitas: number;
  /** Minutos entre llegada y salida de las visitas cerradas. */
  minutos: number;
  /** Visitas que empezaron lejos del local. */
  lejos: number;
}

const lejosM = (m: number | null) => m !== null && m > LEJOS_DEL_LOCAL_M;

/**
 * Arma las visitas a partir de las marcas: cada llegada se cierra con la salida siguiente del mismo técnico en el
 * mismo local. Las visitas salen de la más nueva a la más vieja.
 */
export function resumirMarcas(marcas: MarcaVisita[]): { tecnicos: FilaMarcasTecnico[]; visitas: VisitaMarcada[] } {
  const ordenadas = [...marcas].sort((a, b) => a.fecha.localeCompare(b.fecha) || a.id.localeCompare(b.id));
  const abiertas = new Map<string, VisitaMarcada>();
  const visitas: VisitaMarcada[] = [];
  for (const m of ordenadas) {
    const clave = m.usuarioId;
    if (m.tipo === 'llegada') {
      const v: VisitaMarcada = {
        id: m.id, tecnico: m.tecnico || '—', localNombre: m.localNombre, llegada: m.fecha, salida: null, minutos: null,
        distanciaLlegadaM: m.distanciaLocalM, distanciaSalidaM: null, lejos: lejosM(m.distanciaLocalM),
      };
      abiertas.set(clave, v);
      visitas.push(v);
      continue;
    }
    const v = abiertas.get(clave);
    if (!v || v.localNombre !== m.localNombre) continue;
    abiertas.delete(clave);
    v.salida = m.fecha;
    v.minutos = Math.max(0, Math.round((Date.parse(m.fecha) - Date.parse(v.llegada)) / 60_000));
    v.distanciaSalidaM = m.distanciaLocalM;
  }
  const filas = new Map<string, FilaMarcasTecnico>();
  for (const v of visitas) {
    const f = filas.get(v.tecnico) ?? { tecnico: v.tecnico, visitas: 0, minutos: 0, lejos: 0 };
    f.visitas += 1;
    f.minutos += v.minutos ?? 0;
    if (v.lejos) f.lejos += 1;
    filas.set(v.tecnico, f);
  }
  return {
    tecnicos: [...filas.values()].sort((a, b) => b.lejos - a.lejos || a.tecnico.localeCompare(b.tecnico, 'es')),
    visitas: visitas.reverse(),
  };
}
