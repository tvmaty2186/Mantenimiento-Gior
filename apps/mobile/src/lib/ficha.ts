import { supabase } from './supabase';
import { conCache } from './almacen';
import { fallo } from './datos';
import { aFicha, type FichaOt } from '@/utils/ficha';

export type { FichaOt };

export async function fichaOt(otId: string): Promise<FichaOt | null> {
  const { data, error } = await supabase.rpc('ficha_ot_app', { p_ot: otId });
  if (error) fallo(error);
  return data ? aFicha(data) : null;
}

export const fichaOtGuardada = (otId: string) => conCache(`ficha.${otId}`, () => fichaOt(otId));

/** Comentario de la OT (el mismo del panel; el técnico nunca escribe internos). */
export async function comentarOt(empresaId: string, otId: string, texto: string): Promise<void> {
  const { error } = await supabase.from('ot_comentarios').insert({ empresa_id: empresaId, ot_id: otId, texto });
  if (error) fallo(error);
}

/** Mensaje en la conversación del pedido: lo ve el encargado en su portal. */
export async function escribirAlLocal(empresaId: string, ticketId: string, texto: string): Promise<void> {
  const { error } = await supabase.from('ticket_mensajes').insert({ empresa_id: empresaId, ticket_id: ticketId, texto });
  if (error) fallo(error);
}
