import { supabase } from './supabase';
import { conCache, type ConCache } from './almacen';
import { fallo } from './datos';
import type { Posicion } from './ubicacion';
import type { VisitaAbierta, VisitaGuardada } from '@/utils/cola';
import type { LocalParaVisita } from '@/utils/visitas';

/**
 * Llegué / me fui (ADR 094): el técnico marca la entrada y la salida del local, aparte de la OT.
 * La base (public.marcar_visita) controla el permiso, la ubicación y que no haya dos visitas abiertas.
 */

/** La última marca del técnico: si es una llegada, está en ese local. Sin señal, lo último guardado. */
export function miVisitaAbierta(empresaId: string, usuarioId: string): Promise<ConCache<VisitaAbierta | null>> {
  return conCache(`visita.${empresaId}.${usuarioId}`, async () => {
    const { data, error } = await supabase
      .from('visitas_local')
      .select('tipo, registrada_en, local_id, locales (nombre)')
      .eq('empresa_id', empresaId)
      .eq('usuario_id', usuarioId)
      .order('registrada_en', { ascending: false })
      .order('recibida_en', { ascending: false })
      .limit(1);
    if (error) fallo(error);
    const v = (data ?? [])[0] as unknown as { tipo: string; registrada_en: string; local_id: string; locales: { nombre: string } | null } | undefined;
    if (!v || v.tipo !== 'llegada') return null;
    return { localId: v.local_id, localNombre: v.locales?.nombre ?? '', desde: v.registrada_en };
  });
}

/** Locales activos de la empresa con su ubicación (para elegir dónde llegó). */
export function localesParaVisita(empresaId: string): Promise<ConCache<LocalParaVisita[]>> {
  // Otra clave que Mis locales (`locales.`): compartían la misma y una pisaba a la otra en el celular (ADR 189).
  return conCache(`localesEmpresa.${empresaId}`, async () => {
    const { data, error } = await supabase
      .from('locales')
      .select('id, nombre, direccion, lat, lng')
      .eq('empresa_id', empresaId)
      .eq('activo', true)
      .order('nombre');
    if (error) fallo(error);
    return (data ?? []).map((l) => ({
      id: l.id as string,
      nombre: l.nombre as string,
      direccion: (l.direccion as string | null) ?? null,
      lat: l.lat === null ? null : Number(l.lat),
      lng: l.lng === null ? null : Number(l.lng),
    }));
  });
}

/** Manda una marca. El id es el de la cola: si se manda dos veces, la base la guarda una sola. */
export async function marcarVisita(d: {
  id: string;
  localId: string;
  marca: 'llegada' | 'salida';
  posicion: Posicion;
  hora?: string;
}): Promise<void> {
  const { error } = await supabase.rpc('marcar_visita', {
    p_id: d.id,
    p_local: d.localId,
    p_tipo: d.marca,
    p_lat: d.posicion.lat,
    p_lng: d.posicion.lng,
    p_precision: d.posicion.precisionM,
    p_registrada_en: d.hora ?? null,
    p_simulada: d.posicion.simulada,
  });
  if (error) fallo(error);
}

/** Manda una marca guardada sin señal, con su hora. */
export const enviarVisitaGuardada = (i: VisitaGuardada) =>
  marcarVisita({ id: i.id, localId: i.localId, marca: i.marca, posicion: i.posicion, hora: i.hora });
