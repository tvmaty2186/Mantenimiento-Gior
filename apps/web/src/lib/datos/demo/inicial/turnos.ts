import 'server-only';
import type { FichaTurno, TipoTurno } from '@/lib/datos/tipos';
import { diaDe, inicioDia, lunesDe, sumarDias } from '@/lib/fechas';
import type { TurnoDemo } from '../tipos';

/** Fichas de la planilla de turnos (ADR 092): las mismas con las que arranca una empresa en la base. */
export const FICHAS_INICIALES: Array<[string, string, string, TipoTurno, string | null, string | null]> = [
  ['Mañana', 'M', '#1d4ed8', 'trabajo', '08:00', '17:00'],
  ['Noche', 'N', '#6d28d9', 'trabajo', '17:00', '01:00'],
  ['Franco', 'F', '#15803d', 'franco', null, null],
  ['Cumpleaños', 'C', '#be185d', 'licencia', null, null],
  ['Enfermedad', 'E', '#b91c1c', 'licencia', null, null],
  ['Falta con aviso', 'FA', '#b45309', 'licencia', null, null],
  ['Falta sin aviso', 'FS', '#7f1d1d', 'licencia', null, null],
  ['Vacaciones', 'V', '#0e7490', 'vacaciones', null, null],
];

export function crearFichasTurno(): Map<string, FichaTurno & { empresaId: string }> {
  const fichas = new Map<string, FichaTurno & { empresaId: string }>();
  for (const empresaId of ['emp-demo-1', 'emp-demo-2']) {
    FICHAS_INICIALES.forEach(([nombre, sigla, color, tipo, horaDesde, horaHasta], i) => {
      const id = `ficha-${empresaId === 'emp-demo-1' ? '' : '2-'}${sigla.toLowerCase()}`;
      fichas.set(id, { id, empresaId, nombre, sigla, color, tipo, horaDesde, horaHasta, activo: true, orden: i + 1, version: 1 });
    });
  }
  return fichas;
}

/** Inicio y fin de una celda de la planilla (hora de Argentina; si "hasta" ≤ "desde", termina al día siguiente). */
export function horarioFicha(fecha: string, f: Pick<FichaTurno, 'horaDesde' | 'horaHasta'>) {
  if (!f.horaDesde || !f.horaHasta) return { inicio: inicioDia(fecha), fin: inicioDia(sumarDias(fecha, 1)) };
  return { inicio: inicioDia(fecha, f.horaDesde), fin: inicioDia(f.horaHasta <= f.horaDesde ? sumarDias(fecha, 1) : fecha, f.horaHasta) };
}

/** Celdas de ejemplo del mes (fuera de la semana actual y la siguiente, que tienen turnos cargados a mano). */
function celdasDemo(turnos: Map<string, TurnoDemo>, lunes: string) {
  const hoy = diaDe(new Date());
  const primero = `${hoy.slice(0, 8)}01`;
  const fichas = crearFichasTurno();
  for (let d = primero; d.slice(0, 7) === hoy.slice(0, 7); d = sumarDias(d, 1)) {
    if (d >= lunes && d < sumarDias(lunes, 14)) continue;
    const dow = new Date(`${d}T12:00:00Z`).getUTCDay();
    const finde = dow === 0 || dow === 6;
    for (const [usuarioId, ficha] of [['usr-tec', finde ? 'f' : 'm'], ['usr-tec2', finde ? 'f' : 'n']] as const) {
      const f = fichas.get(`ficha-${ficha}`)!;
      const id = `celda-${usuarioId}-${d}`;
      turnos.set(id, {
        id, empresaId: 'emp-demo-1', usuarioId, tipo: f.tipo, areaId: null, nota: null, version: 1,
        ...horarioFicha(d, f), fichaId: f.id, fecha: d,
      });
    }
  }
}

/** Turnos de ejemplo en la semana actual y la siguiente (hora de Argentina). */
export function crearTurnos(): Map<string, TurnoDemo> {
  const turnos = new Map<string, TurnoDemo>();
  const lunes = lunesDe(diaDe(new Date()));
  let n = 0;
  const turno = (usuarioId: string, tipo: TipoTurno, dia: number, desde: string, dias: number, hasta: string, extra: Partial<TurnoDemo> = {}) => {
    const id = `turno-${++n}`;
    turnos.set(id, {
      id, empresaId: 'emp-demo-1', usuarioId, tipo, areaId: null, nota: null, version: 1,
      inicio: inicioDia(sumarDias(lunes, dia), desde), fin: inicioDia(sumarDias(lunes, dia + dias), hasta), ...extra,
    });
  };
  for (let d = 0; d < 5; d++) {
    turno('usr-tec', 'trabajo', d, '08:00', 0, '16:00');
    turno('usr-tec2', 'trabajo', d, '12:00', 0, '20:00');
  }
  turno('usr-tec', 'guardia_activa', 5, '08:00', 0, '20:00', { areaId: 'area-0', nota: 'Cubre cámaras de todos los locales' });
  turno('usr-tec2', 'franco', 5, '00:00', 2, '00:00');
  turno('usr-tec2', 'guardia_pasiva', 5, '08:00', 2, '08:00', { nota: 'Atiende llamados urgentes' });
  turno('usr-tec', 'vacaciones', 7, '00:00', 5, '00:00');
  // Guardia que cubre "ahora", para ver el cuadro "De guardia ahora".
  const hora = Math.floor(Date.now() / 3600_000) * 3600_000;
  turnos.set('turno-ahora', {
    id: 'turno-ahora', empresaId: 'emp-demo-1', usuarioId: 'usr-coord', tipo: 'guardia_activa', areaId: null,
    nota: 'Coordinación de urgencias', version: 1,
    inicio: new Date(hora - 2 * 3600_000).toISOString(), fin: new Date(hora + 6 * 3600_000).toISOString(),
  });
  celdasDemo(turnos, lunes);
  return turnos;
}
