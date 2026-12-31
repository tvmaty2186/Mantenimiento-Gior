import type { HaceFalta } from '@gior/shared';
import { supabase } from './supabase';
import { conCache, type ConCache } from './almacen';
import { fallo } from './datos';
import type { PrioridadOrden } from '@/utils/ordenes';

/** Problemas que el técnico encuentra y no puede resolver (ADR 202): cada uno levanta un ticket técnico. */

export interface DatosProblema {
  localId: string | null;
  equipoId: string | null;
  /** La OT que estaba haciendo; la base toma de ahí el local. */
  otId: string | null;
  titulo: string;
  descripcion: string;
  urgencia: PrioridadOrden;
  haceFalta: HaceFalta;
}

/** Crea el ticket y devuelve su id. Con la misma operación contesta el que ya creó: reintentar no lo duplica. */
export async function reportarProblema(empresaId: string, operacion: string, d: DatosProblema): Promise<string> {
  const { data, error } = await supabase.rpc('reportar_problema', {
    p_operacion: operacion,
    p_empresa: empresaId,
    p_local: d.localId,
    p_equipo: d.equipoId,
    p_ot: d.otId,
    p_titulo: d.titulo,
    p_descripcion: d.descripcion,
    p_urgencia: d.urgencia,
    p_hace_falta: d.haceFalta,
  });
  if (error) fallo(error);
  return data as string;
}

export interface EquipoDeLocal {
  id: string;
  codigo: string;
  nombre: string;
}

/** Equipos del local; sin señal, los últimos que se vieron. */
export function equiposDelLocal(localId: string): Promise<ConCache<EquipoDeLocal[]>> {
  return conCache(`equiposLocal.${localId}`, async () => {
    const { data, error } = await supabase
      .from('equipos')
      .select('id, codigo, nombre')
      .eq('local_id', localId)
      .eq('activo', true)
      .neq('estado', 'de_baja')
      .order('nombre');
    if (error) fallo(error);
    return (data ?? []) as EquipoDeLocal[];
  });
}

export interface TicketAbierto {
  id: string;
  numero: number;
  titulo: string;
  equipoId: string | null;
}

/** Los tickets abiertos del local, para avisar si ese equipo ya tiene uno. */
export async function ticketsAbiertosDelLocal(empresaId: string, localId: string): Promise<TicketAbierto[]> {
  const { data, error } = await supabase.rpc('problemas_abiertos_del_local', { p_empresa: empresaId, p_local: localId });
  if (error) fallo(error);
  return ((data ?? []) as { id: string; numero: number; titulo: string; equipo_id: string | null }[]).map((t) => ({
    id: t.id, numero: Number(t.numero), titulo: t.titulo, equipoId: t.equipo_id,
  }));
}
