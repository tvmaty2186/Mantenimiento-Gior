import { textos } from '@gior/ui/textos';
import { esSinHora, fechaLatina } from '@gior/shared';
import type { Tono } from '@/theme';

export type EstadoOrden =
  | 'nueva' | 'asignada' | 'en_curso' | 'pausada' | 'finalizada' | 'validada' | 'devuelta' | 'cancelada';
export type PrioridadOrden = 'baja' | 'media' | 'alta' | 'urgente';

/** Estados en los que el técnico todavía tiene trabajo que hacer. */
export const ESTADOS_ABIERTOS: EstadoOrden[] = ['asignada', 'en_curso', 'pausada', 'devuelta'];

export interface OrdenApp {
  id: string;
  numero: number;
  titulo: string;
  descripcion: string | null;
  estado: EstadoOrden;
  prioridad: PrioridadOrden;
  tipo: 'preventiva' | 'correctiva';
  local: string;
  programadaPara: string | null;
  venceEn: string | null;
  version: number;
}

/** OT-000001, igual que el panel. */
export const codigoOrden = (numero: number) => `OT-${String(numero).padStart(6, '0')}`;

export const ESTADO_ORDEN: Record<EstadoOrden, { tono: Tono; texto: string }> = {
  nueva: { tono: 'info', texto: textos.estados.nueva },
  asignada: { tono: 'info', texto: textos.estados.asignada },
  en_curso: { tono: 'alerta', texto: textos.estados.enCurso },
  pausada: { tono: 'alerta', texto: textos.estados.pausada },
  finalizada: { tono: 'exito', texto: textos.estados.finalizada },
  validada: { tono: 'exito', texto: textos.estados.validada },
  devuelta: { tono: 'peligro', texto: textos.estados.devuelta },
  cancelada: { tono: 'neutro', texto: textos.estados.cancelada },
};

export const PRIORIDAD_ORDEN: Record<PrioridadOrden, { tono: Tono; texto: string }> = {
  baja: { tono: 'neutro', texto: textos.estados.baja },
  media: { tono: 'info', texto: textos.estados.media },
  alta: { tono: 'alerta', texto: textos.estados.alta },
  urgente: { tono: 'peligro', texto: textos.estados.urgente },
};

const PESO_PRIORIDAD: Record<PrioridadOrden, number> = { urgente: 0, alta: 1, media: 2, baja: 3 };
const HORA_MS = 3_600_000;

/** Fecha AAAA-MM-DD en Argentina de un instante. */
const diaAR = (iso: string) => new Date(Date.parse(iso) - 3 * HORA_MS).toISOString().slice(0, 10);

/** OT que se pasó de la hora (ADR 180): "vencida" si pasó el vencimiento, "atrasada" si no se empezó a la hora. */
export interface Atraso {
  tipo: 'vencida' | 'atrasada';
  /** Horas desde el vencimiento o desde la hora programada. */
  horas: number;
}

/**
 * ¿Está atrasada o vencida? Solo las abiertas. Vencida: pasó `vence_en`. Atrasada: asignada o devuelta y ya pasó la
 * hora programada (una OT sin hora, ADR 133, recién al día siguiente).
 */
export function atrasoOrden(o: Pick<OrdenApp, 'estado' | 'programadaPara' | 'venceEn'>, ahora: number = Date.now()): Atraso | null {
  if (!ESTADOS_ABIERTOS.includes(o.estado)) return null;
  if (o.venceEn && Date.parse(o.venceEn) < ahora) return { tipo: 'vencida', horas: Math.floor((ahora - Date.parse(o.venceEn)) / HORA_MS) };
  if (o.programadaPara && (o.estado === 'asignada' || o.estado === 'devuelta')) {
    const desde = Date.parse(o.programadaPara) + (esSinHora(o.programadaPara) ? 24 * HORA_MS : 0);
    if (desde < ahora) return { tipo: 'atrasada', horas: Math.floor((ahora - desde) / HORA_MS) };
  }
  return null;
}

/** "Vencida", "Atrasada 13 h" o "Atrasada 2 días" (menos de una hora: solo "Atrasada"). */
export function textoAtraso(a: Atraso): string {
  if (a.tipo === 'vencida') return textos.tecnicos.vencida;
  if (a.horas < 1) return textos.tecnicos.atrasada;
  if (a.horas < 48) return textos.tecnicos.atrasadaHoras.replace('{n}', String(a.horas));
  return textos.tecnicos.atrasadaDias.replace('{n}', String(Math.floor(a.horas / 24)));
}

/**
 * Orden de las listas y de "Lo que sigue" (ADR 180): primero la que está en curso; después las vencidas o
 * atrasadas; después las urgentes de hoy (o sin fecha); después las devueltas; después las de hoy y por último el
 * resto. Dentro de cada grupo, por prioridad y por fecha (sin fecha al final).
 */
export function grupoDeOrden(o: OrdenApp, ahora: number = Date.now()): number {
  if (o.estado === 'en_curso') return 0;
  if (atrasoOrden(o, ahora)) return 1;
  const f = o.programadaPara ?? o.venceEn;
  const deHoy = !f || diaAR(f) <= diaAR(new Date(ahora).toISOString());
  if (o.prioridad === 'urgente' && deHoy && ESTADOS_ABIERTOS.includes(o.estado)) return 2;
  if (o.estado === 'devuelta') return 3;
  if (f && deHoy) return 4;
  return 5;
}

export function ordenarOrdenes<T extends OrdenApp>(lista: T[], ahora: number = Date.now()): T[] {
  const fecha = (o: OrdenApp) => o.programadaPara ?? o.venceEn ?? '9999';
  return [...lista].sort((a, b) => {
    const ga = grupoDeOrden(a, ahora);
    const gb = grupoDeOrden(b, ahora);
    if (ga !== gb) return ga - gb;
    // Las de hoy con hora van por hora: es el recorrido del día (urgentes y atrasadas ya van antes, en su grupo).
    const porHora = fecha(a).localeCompare(fecha(b));
    const porPrioridad = PESO_PRIORIDAD[a.prioridad] - PESO_PRIORIDAD[b.prioridad];
    return (ga === 4 ? porHora || porPrioridad : porPrioridad || porHora) || a.numero - b.numero;
  });
}

export type AccionOrden = 'en_curso' | 'pausada' | 'finalizada';

/** Lo que el técnico puede hacer según el estado (mismas reglas que cambiar_estado_ot en la base). */
export function accionesDisponibles(estado: EstadoOrden): AccionOrden[] {
  if (estado === 'asignada' || estado === 'pausada' || estado === 'devuelta') return ['en_curso'];
  if (estado === 'en_curso') return ['finalizada', 'pausada'];
  return [];
}

export function textoAccion(accion: AccionOrden, estado: EstadoOrden): string {
  if (accion === 'en_curso') return estado === 'asignada' ? textos.botones.iniciarOt : textos.botones.reanudarOt;
  if (accion === 'pausada') return textos.botones.pausarOt;
  return textos.botones.finalizarOt;
}

/** Fecha corta en formato argentino (dd/mm/aaaa). */
export const fechaCorta = (iso: string | null) => fechaLatina(iso);

/** Convierte una fila de Supabase en una OrdenApp. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function aOrden(f: any): OrdenApp {
  return {
    id: f.id,
    numero: f.numero,
    titulo: f.titulo,
    descripcion: f.descripcion ?? null,
    estado: f.estado,
    prioridad: f.prioridad,
    tipo: f.tipo,
    local: f.locales?.nombre ?? '',
    programadaPara: f.programada_para ?? null,
    venceEn: f.vence_en ?? null,
    version: f.version,
  };
}
