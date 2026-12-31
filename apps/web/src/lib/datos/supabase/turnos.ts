import 'server-only';
import type { Repositorio, TipoTurno, Turno } from '@/lib/datos/tipos';
import { clienteServidor } from '@/lib/supabase/servidor';
import { traducir } from './comun';

const COLUMNAS_TURNO = 'id, usuario_id, tipo, inicio, fin, area_gestion_id, nota, version, ficha_id, fecha, areas_gestion(nombre)';

type ClienteSb = Awaited<ReturnType<typeof clienteServidor>>;

async function conNombres(sb: ClienteSb, empresaId: string, filas: Array<Record<string, unknown>>): Promise<Turno[]> {
  const ids = [...new Set(filas.map((f) => f.usuario_id as string))];
  const { data } = ids.length
    ? await sb.rpc('nombres_usuarios', { p_empresa: empresaId, p_ids: ids })
    : { data: [] as Array<{ id: string; nombre: string }> };
  const nombre = new Map(((data ?? []) as Array<{ id: string; nombre: string }>).map((p) => [p.id, p.nombre]));
  return filas.map((f) => ({
    id: f.id as string,
    usuarioId: f.usuario_id as string,
    usuarioNombre: nombre.get(f.usuario_id as string) ?? '',
    tipo: f.tipo as TipoTurno,
    inicio: f.inicio as string,
    fin: f.fin as string,
    areaId: (f.area_gestion_id as string | null) ?? null,
    areaNombre: ((f.areas_gestion as { nombre: string } | null) ?? null)?.nombre ?? null,
    nota: (f.nota as string | null) ?? null,
    version: f.version as number,
    fichaId: (f.ficha_id as string | null) ?? null,
    fecha: (f.fecha as string | null) ?? null,
  }));
}

/** Técnicos, personal y turnos. */
export const turnosSupabase = {
  async tecnicos(empresaId) {
    const sb = await clienteServidor();
    const { data, error } = await sb.rpc('tecnicos_empresa', { p_empresa: empresaId });
    if (error) throw error;
    return (data ?? []) as Array<{ id: string; nombre: string }>;
  },

  async personal(empresaId) {
    const sb = await clienteServidor();
    const { data, error } = await sb.rpc('personal_empresa', { p_empresa: empresaId });
    if (error) throw error;
    return ((data ?? []) as Array<{ id: string; nombre: string; es_tecnico: boolean }>).map((p) => ({
      id: p.id,
      nombre: p.nombre,
      esTecnico: p.es_tecnico,
    }));
  },

  async tecnicosDetalle(empresaId) {
    const sb = await clienteServidor();
    const [personal, esp, loc] = await Promise.all([
      sb.rpc('personal_empresa', { p_empresa: empresaId }),
      sb.from('tecnico_especialidades').select('usuario_id, area_gestion_id').eq('empresa_id', empresaId),
      sb.from('tecnico_locales').select('usuario_id, local_id').eq('empresa_id', empresaId),
    ]);
    if (personal.error) throw personal.error;
    if (esp.error) throw esp.error;
    if (loc.error) throw loc.error;
    const personas = ((personal.data ?? []) as Array<{ id: string; nombre: string; es_tecnico: boolean }>).filter((p) => p.es_tecnico);
    return personas.map((p) => ({
      id: p.id,
      nombre: p.nombre,
      especialidades: (esp.data ?? []).filter((x) => x.usuario_id === p.id).map((x) => x.area_gestion_id as string),
      locales: (loc.data ?? []).filter((x) => x.usuario_id === p.id).map((x) => x.local_id as string),
    }));
  },

  async guardarPerfilTecnico(empresaId, usuarioId, especialidades, locales) {
    const sb = await clienteServidor();
    const { error } = await sb.rpc('guardar_perfil_tecnico', {
      p_empresa: empresaId, p_usuario: usuarioId, p_especialidades: especialidades, p_locales: locales,
    });
    if (error) return traducir(error);
    return { ok: true };
  },

  async turnos(empresaId, desde, hasta, usuarioId) {
    const sb = await clienteServidor();
    // Quien ve toda la empresa ve el borrador; el resto, lo publicado (ADR 147).
    const { data, error } = await sb.rpc('turnos_visibles', {
      p_empresa: empresaId, p_desde: desde, p_hasta: hasta, p_usuario: usuarioId ?? null,
    });
    if (error) throw error;
    const filas = ((data ?? []) as Array<Record<string, unknown>>).map((f) => ({
      ...f,
      areas_gestion: f.area_nombre ? { nombre: f.area_nombre } : null,
    }));
    return conNombres(sb, empresaId, filas);
  },

  async turno(empresaId, id) {
    const sb = await clienteServidor();
    const { data, error } = await sb.from('turnos').select(COLUMNAS_TURNO).eq('empresa_id', empresaId).eq('id', id).maybeSingle();
    if (error) throw error;
    return data ? (await conNombres(sb, empresaId, [data]))[0] ?? null : null;
  },

  async guardarTurno(empresaId, id, datos, version) {
    const sb = await clienteServidor();
    const fila = {
      usuario_id: datos.usuarioId, tipo: datos.tipo, inicio: datos.inicio, fin: datos.fin,
      area_gestion_id: datos.areaId, nota: datos.nota,
    };
    if (id === null) {
      const { data, error } = await sb.from('turnos').insert({ ...fila, empresa_id: empresaId }).select('id').single();
      if (error) return traducir(error);
      return { ok: true, datos: { id: data.id as string } };
    }
    const { data, error } = await sb.from('turnos').update({ ...fila, version }).eq('id', id).eq('empresa_id', empresaId).select('id');
    if (error) return traducir(error);
    if (!data?.length) return { ok: false, codigo: 'sin_permiso', mensaje: 'No tenés permiso para hacer esto.' };
    return { ok: true, datos: { id } };
  },

  async borrarTurno(empresaId, id) {
    const sb = await clienteServidor();
    const { data, error } = await sb.from('turnos').delete().eq('id', id).eq('empresa_id', empresaId).select('id');
    if (error) return traducir(error);
    if (!data?.length) return { ok: false, codigo: 'sin_permiso', mensaje: 'No tenés permiso para hacer esto.' };
    return { ok: true };
  },

  async fichasTurno(empresaId) {
    const sb = await clienteServidor();
    const { data, error } = await sb
      .from('fichas_turno')
      .select('id, nombre, sigla, color, tipo, hora_desde, hora_hasta, orden, activo, version')
      .eq('empresa_id', empresaId)
      .order('orden')
      .order('nombre');
    if (error) throw error;
    const hora = (h: unknown) => (h ? String(h).slice(0, 5) : null);
    return (data ?? []).map((f) => ({
      id: f.id as string,
      nombre: f.nombre as string,
      sigla: f.sigla as string,
      color: f.color as string,
      tipo: f.tipo as TipoTurno,
      horaDesde: hora(f.hora_desde),
      horaHasta: hora(f.hora_hasta),
      orden: f.orden as number,
      activo: f.activo as boolean,
      version: f.version as number,
    }));
  },

  async guardarFichaTurno(empresaId, id, datos, version) {
    const sb = await clienteServidor();
    const fila = {
      nombre: datos.nombre, sigla: datos.sigla, color: datos.color, tipo: datos.tipo,
      hora_desde: datos.horaDesde, hora_hasta: datos.horaHasta, activo: datos.activo,
    };
    if (id === null) {
      const { data: ultima } = await sb.from('fichas_turno').select('orden').eq('empresa_id', empresaId).order('orden', { ascending: false }).limit(1);
      const orden = ((ultima?.[0]?.orden as number | undefined) ?? 0) + 1;
      const { data, error } = await sb.from('fichas_turno').insert({ ...fila, orden, empresa_id: empresaId }).select('id').single();
      if (error) return traducir(error);
      return { ok: true, datos: { id: data.id as string } };
    }
    const { data, error } = await sb.from('fichas_turno').update({ ...fila, version }).eq('id', id).eq('empresa_id', empresaId).eq('version', version).select('id');
    if (error) return traducir(error);
    if (!data?.length) return { ok: false, codigo: 'conflicto', mensaje: 'Alguien la cambió recién: recargá la página.' };
    return { ok: true, datos: { id } };
  },

  async asignarFichaTurno(empresaId, usuarioId, fecha, fichaId) {
    const sb = await clienteServidor();
    const { error } = await sb.rpc('asignar_ficha_turno', { p_empresa: empresaId, p_usuario: usuarioId, p_fecha: fecha, p_ficha: fichaId });
    if (error) return traducir(error);
    return { ok: true };
  },

  async turnosPorPublicar(empresaId) {
    const sb = await clienteServidor();
    const { data, error } = await sb.rpc('turnos_por_publicar', { p_empresa: empresaId });
    if (error) throw error;
    const d = (data ?? {}) as { cambios?: number; personas?: number; ultima?: string | null; ultima_por?: string | null };
    return { cambios: d.cambios ?? 0, personas: d.personas ?? 0, ultima: d.ultima ?? null, ultimaPor: d.ultima_por ?? null };
  },

  async publicarTurnos(empresaId) {
    const sb = await clienteServidor();
    const { data, error } = await sb.rpc('publicar_turnos', { p_empresa: empresaId });
    if (error) return traducir(error);
    const d = (data ?? {}) as { cambios?: number; personas?: number };
    return { ok: true, datos: { cambios: d.cambios ?? 0, personas: d.personas ?? 0 } };
  },
} satisfies Partial<Repositorio>;
