import { textos } from '@gior/ui/textos';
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
const PESO_ESTADO: Partial<Record<EstadoOrden, number>> = { en_curso: 0, devuelta: 1, pausada: 2, asignada: 3 };

/** Primero lo que está en curso o devuelto, después por prioridad y por fecha (sin fecha al final). */
export function ordenarOrdenes(lista: OrdenApp[]): OrdenApp[] {
  const fecha = (o: OrdenApp) => o.programadaPara ?? o.venceEn ?? '9999';
  return [...lista].sort(
    (a, b) =>
      (PESO_ESTADO[a.estado] ?? 9) - (PESO_ESTADO[b.estado] ?? 9) ||
      PESO_PRIORIDAD[a.prioridad] - PESO_PRIORIDAD[b.prioridad] ||
      fecha(a).localeCompare(fecha(b)) ||
      a.numero - b.numero,
  );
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
export const fechaCorta = (iso: string | null) =>
  iso ? new Date(iso.length === 10 ? `${iso}T12:00:00` : iso).toLocaleDateString('es-AR') : '';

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
