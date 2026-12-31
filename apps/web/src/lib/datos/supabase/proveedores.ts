import 'server-only';
import type { Repositorio } from '@/lib/datos/tipos';
import { clienteServidor } from '@/lib/supabase/servidor';
import { traducir } from './comun';

/** Proveedores. */
export const proveedoresSupabase = {
  async proveedores(empresaId) {
    const sb = await clienteServidor();
    const { data, error } = await sb
      .from('proveedores')
      .select('id, nombre, telefono, notas, para_supervisor, activo, version, proveedor_especialidades (area_gestion_id)')
      .eq('empresa_id', empresaId)
      .order('nombre');
    if (error) throw error;
    return (data ?? []).map((p) => ({
      id: p.id as string,
      nombre: p.nombre as string,
      telefono: p.telefono as string,
      notas: (p.notas ?? null) as string | null,
      especialidades: ((p.proveedor_especialidades ?? []) as Array<{ area_gestion_id: string }>).map((x) => x.area_gestion_id),
      paraSupervisor: p.para_supervisor as boolean,
      activo: p.activo as boolean,
      version: p.version as number,
    }));
  },

  async guardarProveedor(empresaId, id, datos, version) {
    const sb = await clienteServidor();
    const { data, error } = await sb.rpc('guardar_proveedor', {
      p_empresa: empresaId, p_id: id, p_nombre: datos.nombre, p_telefono: datos.telefono, p_notas: datos.notas,
      p_especialidades: datos.especialidades, p_para_supervisor: datos.paraSupervisor, p_activo: datos.activo, p_version: version,
    });
    if (error) return error.code === '23505' ? { ok: false, codigo: 'validacion', mensaje: 'Ya hay un proveedor con ese nombre.' } : traducir(error);
    return { ok: true, datos: { id: data as string } };
  },

  async proveedoresOrden(empresaId, ordenId) {
    const sb = await clienteServidor();
    const { data, error } = await sb
      .from('ot_proveedores')
      .select('id, proveedor_id, nombre, motivo, creado_en, quitado_en')
      .eq('empresa_id', empresaId)
      .eq('ot_id', ordenId)
      .order('creado_en', { ascending: false });
    if (error) throw error;
    return (data ?? []).map((p) => ({
      id: p.id as string,
      proveedorId: p.proveedor_id as string,
      nombre: p.nombre as string,
      motivo: (p.motivo ?? null) as string | null,
      desde: p.creado_en as string,
      hasta: (p.quitado_en ?? null) as string | null,
    }));
  },

  async asignarProveedor(_empresaId, ordenId, proveedorId, motivo, version) {
    const sb = await clienteServidor();
    const { data, error } = await sb.rpc('asignar_proveedor_ot', { p_ot: ordenId, p_proveedor: proveedorId, p_motivo: motivo, p_version: version });
    if (error) return traducir(error);
    return { ok: true, datos: { version: data as number } };
  },

  async terminarProveedor(_empresaId, ordenId, comentario, version) {
    const sb = await clienteServidor();
    const { data, error } = await sb.rpc('terminar_proveedor_ot', { p_ot: ordenId, p_comentario: comentario, p_version: version });
    if (error) return traducir(error);
    return { ok: true, datos: { version: data as number } };
  },
} satisfies Partial<Repositorio>;
