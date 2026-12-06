import { fallo } from './datos';
import { supabase } from './supabase';
import type { Posicion } from './ubicacion';
import type { AuditoriaApp, EstadoHerr, ItemAuditoriaApp, SituacionHerr } from '@/utils/auditorias';

/** Auditorías de herramientas del técnico (ADR 041 y 063). Mismas funciones de la base que usa el panel. */

/* eslint-disable @typescript-eslint/no-explicit-any -- filas sin tipos generados. */
export async function misAuditorias(empresaId: string, usuarioId: string): Promise<AuditoriaApp[]> {
  const { data, error } = await supabase
    .from('auditoria_respuestas')
    .select('id, estado, auditorias_herramienta (tipo, mensaje, vence_en), auditoria_items (id, situacion)')
    .eq('empresa_id', empresaId)
    .eq('tecnico_id', usuarioId);
  if (error) fallo(error);
  return (data ?? []).map((r: any) => {
    const items = (r.auditoria_items ?? []) as Array<{ situacion: string | null }>;
    return {
      id: r.id,
      tipo: r.auditorias_herramienta?.tipo ?? 'control',
      mensaje: r.auditorias_herramienta?.mensaje ?? null,
      venceEn: r.auditorias_herramienta?.vence_en ?? '',
      estado: r.estado,
      total: items.length,
      completas: items.filter((i) => i.situacion).length,
    };
  });
}

export async function detalleAuditoria(id: string): Promise<{ auditoria: AuditoriaApp; items: ItemAuditoriaApp[] } | null> {
  const lista = await supabase
    .from('auditoria_respuestas')
    .select('id, estado, auditorias_herramienta (tipo, mensaje, vence_en)')
    .eq('id', id)
    .maybeSingle();
  if (lista.error) fallo(lista.error);
  if (!lista.data) return null;
  const { data, error } = await supabase
    .from('auditoria_items')
    .select('id, descripcion, es_nueva, modalidad, estado, situacion, prestada_a, foto_archivo_id, version')
    .eq('respuesta_id', id)
    .order('es_nueva')
    .order('descripcion');
  if (error) fallo(error);
  const r: any = lista.data;
  const items: ItemAuditoriaApp[] = (data ?? []).map((i: any) => ({
    id: i.id,
    descripcion: i.descripcion,
    esNueva: i.es_nueva,
    modalidad: i.modalidad,
    estado: i.estado,
    situacion: i.situacion,
    prestadaA: i.prestada_a,
    fotoId: i.foto_archivo_id,
    version: i.version,
  }));
  return {
    auditoria: {
      id: r.id,
      tipo: r.auditorias_herramienta?.tipo ?? 'control',
      mensaje: r.auditorias_herramienta?.mensaje ?? null,
      venceEn: r.auditorias_herramienta?.vence_en ?? '',
      estado: r.estado,
      total: items.length,
      completas: items.filter((i) => i.situacion).length,
    },
    items,
  };
}

export async function prestamosPorConfirmar(empresaId: string, usuarioId: string) {
  const { data, error } = await supabase
    .from('auditoria_items')
    .select('id, descripcion, auditoria_respuestas (tecnico_id, estado)')
    .eq('empresa_id', empresaId)
    .eq('prestada_a', usuarioId)
    .eq('confirmacion_prestamo', 'pendiente');
  if (error) fallo(error);
  const filas = ((data ?? []) as any[]).filter((i) => i.auditoria_respuestas?.estado !== 'pendiente');
  const nombres = await tecnicosAuditoria(empresaId);
  return filas.map((i) => ({
    id: i.id as string,
    descripcion: i.descripcion as string,
    de: nombres.find((t) => t.id === i.auditoria_respuestas?.tecnico_id)?.nombre ?? '',
  }));
}
/* eslint-enable @typescript-eslint/no-explicit-any */

export async function tecnicosAuditoria(empresaId: string): Promise<Array<{ id: string; nombre: string }>> {
  const { data, error } = await supabase.rpc('tecnicos_auditoria', { p_empresa: empresaId });
  if (error) fallo(error);
  return (data ?? []) as Array<{ id: string; nombre: string }>;
}

export async function responderItem(
  itemId: string,
  d: { estado: EstadoHerr; situacion: SituacionHerr; prestadaA: string | null; fotoId: string | null; posicion: Posicion | null; version: number },
) {
  const { error } = await supabase.rpc('responder_item_auditoria', {
    p_item: itemId,
    p_estado: d.estado,
    p_situacion: d.situacion,
    p_prestada_a: d.situacion === 'prestada' ? d.prestadaA : null,
    p_foto: d.fotoId,
    p_lat: d.posicion?.lat ?? null,
    p_lng: d.posicion?.lng ?? null,
    p_version: d.version,
  });
  if (error) fallo(error);
}

export async function agregarItem(respuestaId: string, descripcion: string, modalidad: 'asignacion' | 'prestamo') {
  const { error } = await supabase.rpc('agregar_item_auditoria', { p_respuesta: respuestaId, p_descripcion: descripcion, p_modalidad: modalidad });
  if (error) fallo(error);
}

export async function quitarItem(itemId: string) {
  const { error } = await supabase.rpc('quitar_item_auditoria', { p_item: itemId });
  if (error) fallo(error);
}

export async function enviarAuditoria(respuestaId: string, posicion: Posicion | null) {
  const { error } = await supabase.rpc('enviar_auditoria', {
    p_respuesta: respuestaId,
    p_lat: posicion?.lat ?? null,
    p_lng: posicion?.lng ?? null,
    p_precision: posicion?.precisionM ?? null,
  });
  if (error) fallo(error);
}

export async function confirmarPrestamo(itemId: string, laTengo: boolean) {
  const { error } = await supabase.rpc('confirmar_prestamo_auditoria', { p_item: itemId, p_la_tengo: laTengo });
  if (error) fallo(error);
}
