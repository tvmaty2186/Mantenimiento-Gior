import type { Trazos } from '@gior/shared';
import { supabase } from './supabase';
import { fallo } from './datos';

export interface ItemEntrega {
  nombre: string;
  cantidad: number;
  unidad: string;
}

/** Lo que le dieron al técnico y tiene que confirmar con su firma: una entrega o una herramienta (ADR 083 y 159). */
export interface EntregaPorConfirmar {
  id: string;
  tipo: 'articulos' | 'prestamo' | 'asignacion';
  /** Herramienta prestada: hasta cuándo la tiene. */
  devolverAntes: string | null;
  numero: number;
  nota: string | null;
  creadoEn: string;
  entrega: string;
  items: ItemEntrega[];
}

/** Todo lo que me entregaron (EPP, insumos, herramientas) y todavía no confirmé. */
export async function entregasPorConfirmar(empresaId: string): Promise<EntregaPorConfirmar[]> {
  const { data, error } = await supabase.rpc('entregas_para_confirmar', { p_empresa: empresaId });
  if (error) fallo(error);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return ((data ?? []) as any[]).map((e) => ({
    id: e.id,
    tipo: e.tipo ?? 'articulos',
    devolverAntes: e.devolver_antes ?? null,
    numero: Number(e.numero),
    nota: e.nota ?? null,
    creadoEn: e.creado_en,
    entrega: e.entrega,
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    items: ((e.items ?? []) as any[]).map((i) => ({ nombre: i.nombre, cantidad: Number(i.cantidad), unidad: i.unidad })),
  }));
}

/** Confirmo que la recibí, con mi firma: queda la constancia. */
export async function confirmarEntrega(id: string, firma: Trazos): Promise<void> {
  const { error } = await supabase.rpc('confirmar_entrega', { p_entrega: id, p_firma: firma });
  if (error) fallo(error);
}

/** Aviso que no me llegó: se cancela y le avisa al pañol. */
export async function rechazarEntrega(id: string, motivo: string): Promise<void> {
  const { error } = await supabase.rpc('rechazar_entrega', { p_entrega: id, p_motivo: motivo });
  if (error) fallo(error);
}
