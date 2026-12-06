import { Platform } from 'react-native';
import { VERSION_TERMINOS } from '@gior/shared';
import { supabase } from './supabase';
import { ESTADOS_ABIERTOS, aOrden, ordenarOrdenes, type AccionOrden, type OrdenApp } from '@/utils/ordenes';

/**
 * Todo lo que la app lee o escribe pasa por acá. Cada consulta va con la sesión del técnico:
 * la base (RLS) decide qué puede ver y hacer; la app no tiene ningún permiso especial.
 */
export interface EmpresaApp { id: string; nombre: string }

export interface DetalleOrden extends OrdenApp {
  equipos: { id: string; codigo: string; nombre: string }[];
  formularios: { id: string; nombre: string }[];
}

const COLUMNAS = 'id, numero, titulo, descripcion, estado, prioridad, tipo, programada_para, vence_en, version, locales (nombre)';

function fallo(error: { message?: string } | null): never {
  throw new Error(error?.message ?? 'Error');
}

export async function misEmpresas(): Promise<EmpresaApp[]> {
  const { data, error } = await supabase.from('empresas').select('id, nombre').eq('activo', true).order('nombre');
  if (error) fallo(error);
  return data ?? [];
}

export async function aceptoTerminos(empresaId: string, usuarioId: string): Promise<boolean> {
  const { data, error } = await supabase
    .from('terminos_aceptaciones')
    .select('id')
    .eq('empresa_id', empresaId)
    .eq('usuario_id', usuarioId)
    .eq('version', VERSION_TERMINOS)
    .limit(1);
  if (error) fallo(error);
  return (data ?? []).length > 0;
}

/** Registra la aceptación: la base pone la fecha y hora del servidor y el usuario de la sesión. */
export async function aceptarTerminos(empresaId: string): Promise<void> {
  const plataforma = Platform.OS === 'ios' || Platform.OS === 'android' ? Platform.OS : 'web';
  const { error } = await supabase.from('terminos_aceptaciones').insert({
    empresa_id: empresaId,
    version: VERSION_TERMINOS,
    plataforma,
    dispositivo: `${Platform.OS} ${String(Platform.Version ?? '')}`.trim().slice(0, 200),
  });
  // 23505 = ya estaba aceptada (por ejemplo, desde otro celular): no es un error para el técnico.
  if (error && error.code !== '23505') fallo(error);
}

/** OTs abiertas asignadas al técnico de la sesión. */
export async function misOrdenes(empresaId: string, usuarioId: string): Promise<OrdenApp[]> {
  const { data, error } = await supabase
    .from('ordenes_trabajo')
    .select(`${COLUMNAS}, ot_tecnicos!inner (usuario_id)`)
    .eq('empresa_id', empresaId)
    .eq('ot_tecnicos.usuario_id', usuarioId)
    .in('estado', ESTADOS_ABIERTOS)
    .order('id')
    .limit(500);
  if (error) fallo(error);
  return ordenarOrdenes((data ?? []).map(aOrden));
}

export async function detalleOrden(id: string): Promise<DetalleOrden | null> {
  const { data, error } = await supabase
    .from('ordenes_trabajo')
    .select(`${COLUMNAS}, ot_equipos (equipos (id, codigo, nombre)), ot_formularios (id, formularios (nombre))`)
    .eq('id', id)
    .maybeSingle();
  if (error) fallo(error);
  if (!data) return null;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const f = data as any;
  return {
    ...aOrden(f),
    equipos: (f.ot_equipos ?? []).map((e: { equipos: { id: string; codigo: string; nombre: string } }) => e.equipos).filter(Boolean),
    formularios: (f.ot_formularios ?? []).map((x: { id: string; formularios: { nombre: string } | null }) => ({ id: x.id, nombre: x.formularios?.nombre ?? '' })),
  };
}

/** Iniciar, pausar o finalizar: la base valida la transición, el permiso y la versión. */
export async function cambiarEstado(id: string, estado: AccionOrden, version: number, motivo?: string): Promise<void> {
  const { error } = await supabase.rpc('cambiar_estado_ot', {
    p_ot: id,
    p_estado: estado,
    p_motivo: motivo ?? null,
    p_version: version,
  });
  if (error) fallo(error);
}
