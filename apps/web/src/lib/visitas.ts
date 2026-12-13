import { LEJOS_DEL_LOCAL_M, type AccionConUbicacion } from './datos/tipos';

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
