import { leerInforme, type InformeDiario, type MaterialTarea } from '@gior/shared';
import { supabase } from './supabase';
import { conCache, type ConCache } from './almacen';
import { fallo } from './datos';

/** Informe diario (ADR 144): las OT, llegadas y tareas del día; sin señal, lo último guardado. */
export function miInforme(empresaId: string, usuarioId: string, fecha: string): Promise<ConCache<InformeDiario>> {
  return conCache(`informe.${empresaId}.${usuarioId}.${fecha}`, async () => {
    const { data, error } = await supabase.rpc('informe_diario', { p_empresa: empresaId, p_usuario: usuarioId, p_fecha: fecha });
    if (error) fallo(error);
    return leerInforme(data);
  });
}

export interface DatosTarea {
  localId: string | null;
  lugar: string;
  descripcion: string;
  /** Materiales que usó (ADR 150). */
  materiales: MaterialTarea[];
}

/** Suma una tarea (la base controla que sea de hoy o de ayer y de quien está conectado). */
export async function agregarTarea(empresaId: string, fecha: string, d: DatosTarea): Promise<string> {
  const { data, error } = await supabase.from('tareas_diarias').insert({
    empresa_id: empresaId,
    fecha,
    local_id: d.localId,
    lugar: d.localId ? null : d.lugar.trim(),
    descripcion: d.descripcion.trim(),
    materiales: d.materiales,
  }).select('id').single();
  if (error) fallo(error);
  return (data as { id: string }).id;
}

export async function editarTarea(id: string, version: number, d: DatosTarea): Promise<void> {
  const { data, error } = await supabase
    .from('tareas_diarias')
    .update({ local_id: d.localId, lugar: d.localId ? null : d.lugar.trim(), descripcion: d.descripcion.trim(), materiales: d.materiales, version })
    .eq('id', id)
    .select('id');
  if (error) fallo(error);
  if (!data?.length) fallo({ message: 'No se pudo guardar.' });
}

/** "No estuve en esta": saca la tarea de cuadrilla de su informe; los demás la siguen viendo (ADR 154). */
export async function salirDeTarea(id: string): Promise<void> {
  const { error } = await supabase.rpc('salir_de_tarea', { p_tarea: id });
  if (error) fallo(error);
}

export async function borrarTarea(id: string): Promise<void> {
  const { error } = await supabase.from('tareas_diarias').delete().eq('id', id);
  if (error) fallo(error);
}
