import 'server-only';
import { todosLosCampos } from '@gior/shared';
import type { DefinicionFormulario, Valores } from '@gior/shared';
import { todas } from '@/lib/datos/paginas';
import type {
  EstadoFormulario, EstadoRespuesta, EstadoTicket, Formulario, FormularioOrden, Repositorio, UsoFormulario,
} from '@/lib/datos/tipos';
import { clienteServidor } from '@/lib/supabase/servidor';
import { aPlan, COLUMNAS_PLAN, nombres, traducir } from './comun';

const aFormulario = (f: any): Formulario => ({
  id: f.id,
  nombre: f.nombre,
  descripcion: f.descripcion,
  areaId: f.area_gestion_id,
  areaNombre: f.areas_gestion?.nombre ?? null,
  uso: (f.uso ?? 'general') as UsoFormulario,
  tiposEquipo: (f.tipos_equipo ?? []) as string[],
  estado: f.estado as EstadoFormulario,
  versionPublicada: f.version_publicada,
  cambiosSinPublicar: f.cambios_sin_publicar,
  cantidadCampos: todosLosCampos(f.borrador as DefinicionFormulario).length,
  actualizadoEn: f.actualizado_en,
  version: f.version,
  borrador: f.borrador as DefinicionFormulario,
});

const COLUMNAS_FORMULARIO =
  'id, nombre, descripcion, area_gestion_id, uso, tipos_equipo, estado, version_publicada, cambios_sin_publicar, borrador, actualizado_en, version, ' +
  'areas_gestion (nombre)';

/** Formularios, respuestas y recorridas. */
export const formulariosSupabase = {
  async formularios(empresaId) {
    const sb = await clienteServidor();
    const { data, error } = await sb.from('formularios').select(COLUMNAS_FORMULARIO).eq('empresa_id', empresaId).order('nombre');
    if (error) throw error;
    return (data ?? []).map((f) => {
      const { borrador: _b, ...resumen } = aFormulario(f);
      return resumen;
    });
  },

  async formulario(empresaId, id) {
    const sb = await clienteServidor();
    const { data } = await sb.from('formularios').select(COLUMNAS_FORMULARIO).eq('empresa_id', empresaId).eq('id', id).maybeSingle();
    return data ? aFormulario(data) : null;
  },

  async crearFormulario(empresaId, datos, definicion) {
    const sb = await clienteServidor();
    const { data, error } = await sb
      .from('formularios')
      .insert({
        empresa_id: empresaId,
        nombre: datos.nombre,
        descripcion: datos.descripcion,
        area_gestion_id: datos.areaId,
        uso: datos.uso ?? 'general',
        tipos_equipo: datos.uso === 'equipo' ? (datos.tiposEquipo ?? []) : [],
        borrador: definicion,
      })
      .select('id')
      .single();
    if (error) return traducir(error);
    return { ok: true, datos: { id: data.id as string } };
  },

  async guardarFormulario(empresaId, id, datos, definicion, version) {
    const sb = await clienteServidor();
    const { data, error } = await sb
      .from('formularios')
      .update({
        nombre: datos.nombre,
        descripcion: datos.descripcion,
        area_gestion_id: datos.areaId,
        uso: datos.uso ?? 'general',
        tipos_equipo: datos.uso === 'equipo' ? (datos.tiposEquipo ?? []) : [],
        borrador: definicion,
        version,
      })
      .eq('id', id)
      .eq('empresa_id', empresaId)
      .select('version')
      .maybeSingle();
    if (error) return traducir(error);
    if (!data) return { ok: false, codigo: 'sin_permiso', mensaje: 'No tenés permiso para modificar este formulario.' };
    return { ok: true, datos: { version: data.version as number } };
  },

  async publicarFormulario(_empresaId, id, version) {
    const sb = await clienteServidor();
    const { data, error } = await sb.rpc('publicar_formulario', { p_formulario: id, p_version: version });
    if (error) return traducir(error);
    return { ok: true, datos: { numero: data as number } };
  },

  async archivarFormulario(_empresaId, id, version, archivar) {
    const sb = await clienteServidor();
    const { error } = await sb.rpc('archivar_formulario', { p_formulario: id, p_version: version, p_archivar: archivar });
    if (error) return traducir(error);
    return { ok: true };
  },

  async versionesFormulario(empresaId, id) {
    const sb = await clienteServidor();
    const { data, error } = await sb
      .from('formulario_versiones')
      .select('numero, publicada_en, definicion')
      .eq('empresa_id', empresaId)
      .eq('formulario_id', id)
      .order('numero', { ascending: false });
    if (error) throw error;
    return (data ?? []).map((v) => ({
      numero: v.numero as number,
      publicadaEn: v.publicada_en as string,
      cantidadCampos: todosLosCampos(v.definicion as DefinicionFormulario).length,
    }));
  },

  async usosFormulario(empresaId, formularioId) {
    const sb = await clienteServidor();
    const [planes, ordenes] = await Promise.all([
      todas((a, b) =>
        sb.from('planes_mantenimiento').select(COLUMNAS_PLAN).eq('empresa_id', empresaId).eq('formulario_id', formularioId).order('id').range(a, b),
      ),
      sb
        .from('ot_formularios')
        .select('ordenes_trabajo!inner (id, numero, titulo, estado, locales (nombre))')
        .eq('empresa_id', empresaId)
        .eq('formulario_id', formularioId)
        .in('ordenes_trabajo.estado', ['nueva', 'asignada', 'en_curso', 'pausada', 'devuelta'])
        .limit(200),
    ]);
    if (ordenes.error) throw ordenes.error;
    return {
      planes: planes.map(aPlan).map((p) => ({ id: p.id, titulo: p.titulo, localNombre: p.localNombre, equipoNombre: p.equipoNombre, activo: p.activo })),
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      ordenes: (ordenes.data ?? []).map((f: any) => ({
        id: f.ordenes_trabajo.id,
        numero: f.ordenes_trabajo.numero,
        titulo: f.ordenes_trabajo.titulo,
        localNombre: f.ordenes_trabajo.locales?.nombre ?? '',
        estado: f.ordenes_trabajo.estado,
      })).sort((x: { numero: number }, y: { numero: number }) => y.numero - x.numero),
    };
  },

  async formulariosOrden(empresaId, ordenId) {
    const sb = await clienteServidor();
    const { data, error } = await sb
      .from('ot_formularios')
      .select('id, formulario_id, formularios (nombre), formulario_versiones (numero, definicion)')
      .eq('empresa_id', empresaId)
      .eq('ot_id', ordenId)
      .order('creado_en');
    if (error) throw error;
    const filas = (data ?? []) as unknown as Array<{
      id: string;
      formulario_id: string;
      formularios: { nombre: string } | null;
      formulario_versiones: { numero: number; definicion: DefinicionFormulario } | null;
    }>;
    if (filas.length === 0) return [];
    const { data: resp, error: e2 } = await sb
      .from('respuestas_formulario')
      .select('id, ot_formulario_id, estado, valores, no_conforme, campos_no_conformes, enviada_en, enviada_por, actualizado_en, version')
      .eq('empresa_id', empresaId)
      .eq('ot_id', ordenId);
    if (e2) throw e2;
    const mapa = await nombres(empresaId, (resp ?? []).map((r) => r.enviada_por as string | null));
    const porVinculo = new Map((resp ?? []).map((r) => [r.ot_formulario_id as string, r]));
    return filas.map((f): FormularioOrden => {
      const r = porVinculo.get(f.id);
      return {
        id: f.id,
        formularioId: f.formulario_id,
        nombre: f.formularios?.nombre ?? '',
        versionNumero: f.formulario_versiones?.numero ?? 1,
        definicion: f.formulario_versiones?.definicion ?? { version_esquema: 1, secciones: [] },
        respuesta: r
          ? {
              id: r.id as string,
              estado: r.estado as EstadoRespuesta,
              valores: r.valores as Valores,
              noConforme: r.no_conforme as boolean,
              camposNoConformes: r.campos_no_conformes as string[],
              enviadaEn: r.enviada_en as string | null,
              enviadaPor: mapa.get(r.enviada_por as string) ?? null,
              actualizadoEn: r.actualizado_en as string,
              version: r.version as number,
            }
          : null,
      };
    });
  },

  async formulariosRecorrida(empresaId) {
    const sb = await clienteServidor();
    const { data, error } = await sb.rpc('formularios_recorrida', { p_empresa: empresaId });
    if (error) throw error;
    return ((data ?? []) as Array<{ id: string; nombre: string }>).map((f) => ({ id: f.id, nombre: f.nombre }));
  },

  async eliminarRecorrida(_empresaId, ordenId, version) {
    const sb = await clienteServidor();
    const { error } = await sb.rpc('eliminar_recorrida', { p_ot: ordenId, p_version: version });
    if (error) return traducir(error);
    return { ok: true };
  },

  async iniciarRecorrida(_empresaId, localId, formularioId) {
    const sb = await clienteServidor();
    const { data, error } = await sb.rpc('iniciar_recorrida', { p_local: localId, p_formulario: formularioId });
    if (error) return traducir(error);
    return { ok: true, datos: { id: data as string } };
  },

  async ticketsRelevados(empresaId, ordenId) {
    const sb = await clienteServidor();
    const { data: resp, error: e1 } = await sb
      .from('respuestas_formulario')
      .select('id')
      .eq('empresa_id', empresaId)
      .eq('ot_id', ordenId);
    if (e1) throw e1;
    const ids = (resp ?? []).map((r) => r.id as string);
    if (ids.length === 0) return [];
    const { data, error } = await sb
      .from('tickets')
      .select('id, numero, titulo, estado, equipos (nombre)')
      .eq('empresa_id', empresaId)
      .in('respuesta_id', ids)
      .order('numero');
    if (error) throw error;
    return ((data ?? []) as unknown as Array<{
      id: string;
      numero: number;
      titulo: string;
      estado: EstadoTicket;
      equipos: { nombre: string } | null;
    }>).map((t) => ({ id: t.id, numero: t.numero, titulo: t.titulo, estado: t.estado, equipoNombre: t.equipos?.nombre ?? null }));
  },

  async guardarRespuesta(_empresaId, otFormularioId, datos, enviar, version) {
    const sb = await clienteServidor();
    const { data, error } = await sb.rpc('guardar_respuesta_formulario', {
      p_ot_formulario: otFormularioId,
      p_valores: datos.valores,
      p_no_conforme: datos.noConforme,
      p_campos_no_conformes: datos.camposNoConformes,
      p_enviar: enviar,
      ...(version === null ? {} : { p_version: version }),
    });
    if (error) return traducir(error);
    return { ok: true, datos: { version: data as number } };
  },

  async agregarFormulariosOrden(empresaId, ordenId, formularioIds) {
    const sb = await clienteServidor();
    // La versión publicada la pone la base (privado.validar_vinculo_ot), igual que en crear_orden_trabajo().
    const { error } = await sb
      .from('ot_formularios')
      .insert(formularioIds.map((f) => ({ empresa_id: empresaId, ot_id: ordenId, formulario_id: f, formulario_version_id: f })));
    if (error) return traducir(error);
    return { ok: true };
  },
} satisfies Partial<Repositorio>;
