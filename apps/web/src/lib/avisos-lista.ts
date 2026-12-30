import { esAvisoUrgente, horaLatina } from '@gior/shared';
import { textos } from '@gior/ui/textos';
import type { Notificacion } from './datos/tipos';

/**
 * La bandeja de avisos del panel y del portal en tarjetas (ADR 182), con el mismo criterio que la app de técnicos
 * (ADR 161): qué pasó arriba, dónde y cuándo abajo, la hora chica a la derecha y el código al final.
 */

const DIA = 86_400_000;
/** Día de Argentina (UTC-3, sin horario de verano) como aaaa-mm-dd. */
const diaAr = (ms: number) => new Date(ms - 3 * 3_600_000).toISOString().slice(0, 10);
const diaMes = (ms: number) => `${diaAr(ms).slice(8)}/${diaAr(ms).slice(5, 7)}`;

/** Separa el código del final ("OT-000128") y dice "hoy" o "mañana" en lugar de la fecha. */
export function partirCuerpo(cuerpo: string | null, ahora: number): { detalle: string; codigo: string } {
  const m = /^(.*?)\s*·\s*([A-Z]{2,4}-\d+)$/s.exec(cuerpo ?? '');
  const detalle = (m ? m[1]! : (cuerpo ?? '')).replace(/ · (\d\d\/\d\d)( a las \d\d:\d\d)?$/, (_, dia: string, hora = '') => {
    const cual = dia === diaMes(ahora) ? textos.inicio.hoy : dia === diaMes(ahora + DIA) ? textos.inicio.manana : dia;
    return ` · ${cual}${hora}`;
  });
  return { detalle, codigo: m?.[2] ?? '' };
}

/** "Hace 5 min", "Hace 2 h", "Ayer 18:05", "20/12 11:00". */
export function hace(iso: string, ahora: number): string {
  const t = Date.parse(iso);
  const min = Math.floor((ahora - t) / 60_000);
  if (min < 1) return textos.inicio.recien;
  if (min < 60) return textos.inicio.haceMin.replace('{n}', String(min));
  if (diaAr(t) === diaAr(ahora)) return textos.inicio.haceHoras.replace('{n}', String(Math.floor(min / 60)));
  if (diaAr(t) === diaAr(ahora - DIA)) return `${textos.inicio.ayer} ${horaLatina(iso)}`;
  return `${diaMes(t)} ${horaLatina(iso)}`;
}

export type AvisoEnLista = Notificacion & { juntos: string[] };

/**
 * Un aviso por hecho: "Trabajo nuevo" y "Asignamos a Tomás" del mismo trabajo son la misma noticia para el local. Se
 * muestra el más nuevo y, al abrirlo, se marcan leídos los dos (`juntos`).
 */
const LO_DICE_EL_SIGUIENTE: Record<string, readonly string[]> = {
  'local.ot_nueva': ['local.tecnico'],
  'local.urgencia': ['local.tecnico'],
};
export function unirRepetidos(lista: readonly Notificacion[]): AvisoEnLista[] {
  const tapados = new Map<string, string>();
  for (const a of lista) {
    const siguientes = LO_DICE_EL_SIGUIENTE[a.tipo];
    if (!siguientes || !a.entidadId) continue;
    const nuevo = lista.find((b) => b.entidadId === a.entidadId && siguientes.includes(b.tipo) && b.creadoEn >= a.creadoEn);
    if (nuevo) tapados.set(a.id, nuevo.id);
  }
  return lista
    .filter((a) => !tapados.has(a.id))
    .map((a) => ({ ...a, juntos: [...tapados].filter(([, quien]) => quien === a.id).map(([id]) => id) }))
    .map((a) => (a.leida && lista.some((x) => a.juntos.includes(x.id) && !x.leida) ? { ...a, leida: false } : a));
}

export interface SeccionAvisos<A> {
  titulo: string;
  avisos: A[];
}

/** Urgente (lo urgente sin leer de días anteriores), Hoy, Ayer, Esta semana y Antes. En Hoy, lo urgente primero. */
export function agruparAvisos<A extends Notificacion>(lista: readonly A[], ahora: number): SeccionAvisos<A>[] {
  const t = textos.inicio;
  const grupos: SeccionAvisos<A>[] = [textos.estados.urgente, t.hoy, t.ayer, t.estaSemana, t.antes].map((titulo) => ({ titulo, avisos: [] }));
  for (const a of lista) {
    const dia = diaAr(Date.parse(a.creadoEn));
    const urgente = esAvisoUrgente(a.tipo) && !a.leida;
    const n = urgente && dia < diaAr(ahora) ? 0 : dia >= diaAr(ahora) ? 1 : dia === diaAr(ahora - DIA) ? 2 : dia > diaAr(ahora - 7 * DIA) ? 3 : 4;
    grupos[n]!.avisos.push(a);
  }
  const primero = (a: A) => (esAvisoUrgente(a.tipo) && !a.leida ? 0 : 1);
  grupos[1]!.avisos.sort((a, b) => primero(a) - primero(b));
  return grupos.filter((g) => g.avisos.length > 0);
}

/** El texto del botón de la tarjeta: lo que se va a hacer al abrirlo. Null: el aviso no lleva a ningún lado. */
export function textoAccion(a: Pick<Notificacion, 'tipo' | 'enlace'>, base: '/admin' | '/local'): string | null {
  const b = textos.avisos;
  if (!a.enlace) return null;
  if (base === '/local') return b.verPedido;
  if (a.tipo === 'ot.para_asignar' || a.tipo === 'ot.inmediata' || a.tipo === 'ot.sin_tecnico') return b.asignar;
  if (a.tipo === 'ot.finalizada') return b.validar;
  const e = a.enlace;
  if (e.startsWith('/admin/ordenes')) return b.verOt;
  if (e.startsWith('/admin/tickets')) return b.verTicket;
  if (e.startsWith('/admin/solicitudes')) return b.verPedido;
  if (e.startsWith('/admin/entregas')) return b.verEntrega;
  if (e.startsWith('/admin/herramientas/a-cargo')) return b.verACargo;
  if (e.startsWith('/admin/herramientas')) return b.verHerramienta;
  if (e.startsWith('/admin/auditorias')) return b.verAuditoria;
  if (e.startsWith('/admin/vehiculos')) return b.verVehiculo;
  if (e.startsWith('/admin/seguimiento')) return b.verMapa;
  if (e.startsWith('/admin/documentos')) return b.verDocumento;
  if (e.startsWith('/admin/turnos')) return b.verTurnos;
  if (e.startsWith('/admin/stock')) return b.verStock;
  if (e.startsWith('/admin/tecnicos')) return b.verTecnico;
  return b.ver;
}
