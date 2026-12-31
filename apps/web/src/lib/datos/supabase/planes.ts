import 'server-only';
import { todas } from '@/lib/datos/paginas';
import type { DatosPlan, Repositorio } from '@/lib/datos/tipos';
import { clienteServidor } from '@/lib/supabase/servidor';
import { aPlan, COLUMNAS_PLAN, traducir } from './comun';

const filaPlan = (d: DatosPlan) => ({
  titulo: d.titulo,
  descripcion: d.descripcion,
  local_id: d.localId,
  equipo_id: d.equipoId,
  area_gestion_id: d.areaId,
  formulario_id: d.formularioId,
  tecnico_id: d.tecnicoId ?? null,
  prioridad: d.prioridad,
  frecuencia: d.frecuencia,
  cada: d.cada,
  fecha_inicio: d.fechaInicio,
  hora: d.hora,
  anticipacion_dias: d.anticipacionDias,
  tolerancia_dias: d.toleranciaDias,
  desde_realizada: d.desdeRealizada,
  activo: d.activo,
});

/** Planes preventivos. */
export const planesSupabase = {
  async planes(empresaId) {
    const sb = await clienteServidor();
    const data = await todas((a, b) =>
      sb
        .from('planes_mantenimiento')
        .select(COLUMNAS_PLAN)
        .eq('empresa_id', empresaId)
        .order('activo', { ascending: false })
        .order('proxima_fecha')
        .order('id')
        .range(a, b),
    );
    return data.map(aPlan);
  },

  async plan(empresaId, id) {
    const sb = await clienteServidor();
    const { data, error } = await sb.from('planes_mantenimiento').select(COLUMNAS_PLAN).eq('empresa_id', empresaId).eq('id', id).maybeSingle();
    if (error) throw error;
    return data ? aPlan(data) : null;
  },

  async guardarPlan(empresaId, id, datos, version) {
    const sb = await clienteServidor();
    if (id === null) {
      const { data, error } = await sb
        .from('planes_mantenimiento')
        .insert({ empresa_id: empresaId, ...filaPlan(datos) })
        .select('id')
        .single();
      if (error) return traducir(error);
      return { ok: true, datos: { id: data.id as string } };
    }
    const { data, error } = await sb
      .from('planes_mantenimiento')
      .update({ ...filaPlan(datos), version })
      .eq('empresa_id', empresaId)
      .eq('id', id)
      .select('id');
    if (error) return traducir(error);
    if (!data || data.length === 0) return { ok: false, codigo: 'sin_permiso', mensaje: 'No tenés permiso para editar este plan.' };
    return { ok: true, datos: { id } };
  },

  async crearPlanes(empresaId, lista) {
    if (lista.length === 0) return { ok: true, datos: { creados: 0 } };
    const sb = await clienteServidor();
    // Un solo insert: si una fila falla (permiso, validación), no se crea ninguna.
    const { data, error } = await sb
      .from('planes_mantenimiento')
      .insert(lista.map((d) => ({ empresa_id: empresaId, ...filaPlan(d) })))
      .select('id');
    if (error) return traducir(error);
    return { ok: true, datos: { creados: data?.length ?? 0 } };
  },

  async generarPreventivas(empresaId) {
    const sb = await clienteServidor();
    const { data, error } = await sb.rpc('generar_ot_preventivas', { p_empresa: empresaId });
    if (error) return traducir(error);
    return { ok: true, datos: { creadas: data as number } };
  },
} satisfies Partial<Repositorio>;
