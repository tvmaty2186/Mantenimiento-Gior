import 'server-only';
import type { Atencion } from '@gior/shared';
import { todas } from '@/lib/datos/paginas';
import type { Conformidad, EstadoOrden, Orden, PrioridadOrden, Repositorio } from '@/lib/datos/tipos';
import { clienteServidor } from '@/lib/supabase/servidor';
import { nombreCompleto, nombres, traducir } from './comun';

const COLUMNAS_ORDEN =
  'id, numero, tipo, local_id, area_gestion_id, prioridad, atencion, titulo, descripcion, estado, programada_para, vence_en, ' +
  'iniciada_en, finalizada_en, validada_en, creado_en, version, plan_id, locales (nombre), areas_gestion (nombre), ' +
  'ot_tecnicos (usuario_id, principal), ot_proveedores (nombre, quitado_en), origen';

const COLUMNAS_CONFORMIDAD =
  'id, firmante_usuario_id, nombre_firmante, cargo, conforme, calificacion, comentario, firma, firma_escrita, estado_ot, ' +
  'hora_servidor, hash_contenido, registrado:usuarios!conformidades_registrado_por_fkey (nombre, apellido)';

function aConformidad(f: any): Conformidad {
  return {
    id: f.id,
    firmanteUsuarioId: f.firmante_usuario_id,
    nombre: f.nombre_firmante,
    cargo: f.cargo,
    conforme: f.conforme,
    calificacion: f.calificacion,
    comentario: f.comentario,
    firma: f.firma,
    firmaEscrita: f.firma_escrita,
    estadoOt: f.estado_ot,
    horaServidor: f.hora_servidor,
    hash: f.hash_contenido,
    registradoPorNombre: nombreCompleto(f.registrado) ?? '',
  };
}

/** Estados de una OT que todavía no terminó (para las atrasadas y las sin fecha del almanaque, ADR 127). */
const ESTADOS_ABIERTOS_AGENDA = ['nueva', 'asignada', 'en_curso', 'pausada', 'devuelta'];

const COLUMNAS_ORDEN_DETALLE =
  COLUMNAS_ORDEN + ', ticket_id, creado_por, asignacion_automatica, ot_equipos (equipos (id, codigo, nombre)), ot_formularios (formulario_id, formularios (nombre), formulario_versiones (numero))';

function aOrden(f: any, nombres: Map<string, string>): Orden {
  const asignados = ((f.ot_tecnicos ?? []) as Array<{ usuario_id: string; principal: boolean }>)
    .map((t) => ({ id: t.usuario_id, principal: t.principal, nombre: nombres.get(t.usuario_id) ?? '' }))
    .sort((a, b) => Number(b.principal) - Number(a.principal));
  return {
    id: f.id,
    numero: Number(f.numero),
    tipo: f.tipo,
    localId: f.local_id,
    localNombre: f.locales?.nombre ?? '',
    areaId: f.area_gestion_id,
    areaNombre: f.areas_gestion?.nombre ?? null,
    prioridad: f.prioridad as PrioridadOrden,
    atencion: (f.atencion ?? 'programada') as Atencion,
    titulo: f.titulo,
    descripcion: f.descripcion,
    estado: f.estado as EstadoOrden,
    programadaPara: f.programada_para,
    venceEn: f.vence_en,
    iniciadaEn: f.iniciada_en,
    finalizadaEn: f.finalizada_en,
    validadaEn: f.validada_en,
    creadoEn: f.creado_en,
    version: f.version,
    asignados,
    tecnicos: asignados.map((a) => a.nombre),
    tecnicoIds: asignados.map((a) => a.id),
    proveedor: ((f.ot_proveedores ?? []) as Array<{ nombre: string; quitado_en: string | null }>).find((p) => !p.quitado_en)?.nombre ?? null,
    ticketId: f.ticket_id ?? null,
    ...(f.origen !== undefined ? { origen: f.origen as string, creadoPor: (f.creado_por ?? null) as string | null } : {}),
    planId: f.plan_id ?? null,
    asignacionAutomatica: f.asignacion_automatica
      ? {
          usuarioId: f.asignacion_automatica.usuario_id,
          cobertura: f.asignacion_automatica.cobertura,
          turno: f.asignacion_automatica.turno ?? null,
          distanciaM: f.asignacion_automatica.distancia_m ?? null,
          carga: Number(f.asignacion_automatica.carga ?? 0),
          en: f.asignacion_automatica.en,
        }
      : null,
    equipos: (f.ot_equipos ?? []).map((e: any) => e.equipos).filter(Boolean),
    formularios: (f.ot_formularios ?? []).map((x: any) => ({
      id: x.formulario_id,
      nombre: x.formularios?.nombre ?? '',
      version: x.formulario_versiones?.numero ?? 0,
    })),
  };
}

const filaOrden = (d: {
  titulo: string; descripcion: string | null; prioridad: PrioridadOrden; areaId: string | null;
  programadaPara: string | null; venceEn: string | null; atencion?: Atencion;
}) => ({
  ...(d.atencion ? { atencion: d.atencion } : {}),
  titulo: d.titulo,
  descripcion: d.descripcion,
  prioridad: d.prioridad,
  area_gestion_id: d.areaId,
  programada_para: d.programadaPara,
  vence_en: d.venceEn,
});

/** Órdenes de trabajo y conformidades. */
export const ordenesSupabase = {
  async ordenes(empresaId, filtro = {}) {
    const sb = await clienteServidor();
    let ids: string[] | null = null;
    if (filtro.equipoId) {
      const { data } = await sb.from('ot_equipos').select('ot_id').eq('empresa_id', empresaId).eq('equipo_id', filtro.equipoId);
      ids = (data ?? []).map((x) => x.ot_id as string);
      if (ids.length === 0) return [];
    }
    const filas = await todas((a, b) => {
      let consulta = sb.from('ordenes_trabajo').select(COLUMNAS_ORDEN).eq('empresa_id', empresaId);
      if (filtro.estados) consulta = consulta.in('estado', [...filtro.estados]);
      if (filtro.tipo) consulta = consulta.eq('tipo', filtro.tipo);
      if (filtro.programadasDesde) consulta = consulta.gte('programada_para', filtro.programadasDesde);
      if (filtro.programadasHasta) consulta = consulta.lt('programada_para', filtro.programadasHasta);
      if (filtro.localId) consulta = consulta.eq('local_id', filtro.localId);
      if (filtro.planId) consulta = consulta.eq('plan_id', filtro.planId);
      if (filtro.creadasDesde) consulta = consulta.gte('creado_en', filtro.creadasDesde);
      if (filtro.creadasHasta) consulta = consulta.lt('creado_en', filtro.creadasHasta);
      if (ids) consulta = consulta.in('id', ids);
      return consulta.order('numero', { ascending: false }).range(a, b);
    });
    const mapa = await nombres(
      empresaId,
      filas.flatMap((f) => ((f as { ot_tecnicos?: Array<{ usuario_id: string }> }).ot_tecnicos ?? []).map((t) => t.usuario_id)),
    );
    return filas.map((f) => {
      const { equipos: _e, formularios: _f, asignados: _a, validadaEn: _v, ...r } = aOrden(f, mapa);
      return r;
    });
  },

  async ultimasRecorridas(empresaId) {
    const sb = await clienteServidor();
    const { data, error } = await sb.rpc('ultimas_recorridas', { p_empresa: empresaId });
    if (error) throw error;
    return (data ?? {}) as Record<string, string>;
  },

  async ultimasTerminadas(empresaId) {
    const sb = await clienteServidor();
    const { data, error } = await sb.rpc('ultimas_terminadas', { p_empresa: empresaId });
    if (error) throw error;
    return (data ?? {}) as Record<string, string>;
  },

  async ordenesAgenda(empresaId, desde, hasta) {
    const sb = await clienteServidor();
    const columnas = COLUMNAS_ORDEN + ', ot_equipos (equipos (id, codigo, nombre, tipo))';
    const base = () => sb.from('ordenes_trabajo').select(columnas).eq('empresa_id', empresaId);
    // Tres consultas chicas en vez de traer todas las OT de la empresa (ADR 127).
    const [enRango, atrasadas, sinFecha] = await Promise.all([
      todas((a, b) => base().gte('programada_para', desde).lt('programada_para', hasta).order('programada_para').order('id').range(a, b)),
      todas((a, b) => base().lt('programada_para', desde).in('estado', ESTADOS_ABIERTOS_AGENDA).order('programada_para').order('id').range(a, b)),
      todas((a, b) => base().is('programada_para', null).in('estado', ESTADOS_ABIERTOS_AGENDA).order('numero').order('id').range(a, b)),
    ]);
    const filas = [...enRango, ...atrasadas, ...sinFecha];
    const mapa = await nombres(
      empresaId,
      filas.flatMap((f) => ((f as { ot_tecnicos?: Array<{ usuario_id: string }> }).ot_tecnicos ?? []).map((t) => t.usuario_id)),
    );
    return filas.map((f: any) => {
      const { equipos: _e, formularios: _f, asignados: _a, validadaEn: _v, ...r } = aOrden(f, mapa);
      const equipos = ((f.ot_equipos ?? []) as Array<{ equipos: { id: string; codigo: string; nombre: string; tipo: string | null } | null }>)
        .flatMap((x) => (x.equipos ? [{ id: x.equipos.id, codigo: x.equipos.codigo, nombre: x.equipos.nombre, tipo: x.equipos.tipo ?? null }] : []));
      return { ...r, equipos };
    });
  },

  async orden(empresaId, id) {
    const sb = await clienteServidor();
    const { data } = await sb.from('ordenes_trabajo').select(COLUMNAS_ORDEN_DETALLE).eq('empresa_id', empresaId).eq('id', id).maybeSingle();
    if (!data) return null;
    const mapa = await nombres(empresaId, ((data as { ot_tecnicos?: Array<{ usuario_id: string }> }).ot_tecnicos ?? []).map((t) => t.usuario_id));
    return aOrden(data, mapa);
  },

  async crearOrden(empresaId, localId, datos, equipos, formularios) {
    const sb = await clienteServidor();
    const { data, error } = await sb.rpc('crear_orden_trabajo', {
      p_empresa: empresaId,
      p_local: localId,
      p_titulo: datos.titulo,
      p_descripcion: datos.descripcion,
      p_prioridad: datos.prioridad,
      p_area: datos.areaId,
      p_programada: datos.programadaPara,
      p_vence: datos.venceEn,
      p_equipos: equipos,
      p_formularios: formularios,
      p_atencion: datos.atencion ?? 'programada',
    });
    if (error) return traducir(error);
    return { ok: true, datos: { id: data as string } };
  },

  async guardarOrden(empresaId, id, datos, version) {
    const sb = await clienteServidor();
    const { data, error } = await sb
      .from('ordenes_trabajo')
      .update({ ...filaOrden(datos), version })
      .eq('id', id)
      .eq('empresa_id', empresaId)
      .select('version')
      .maybeSingle();
    if (error) return traducir(error);
    if (!data) return { ok: false, codigo: 'sin_permiso', mensaje: 'No tenés permiso para modificar esta OT.' };
    return { ok: true, datos: { version: data.version as number } };
  },

  async asignarTecnicos(_empresaId, id, tecnicos, principal, version) {
    const sb = await clienteServidor();
    const { data, error } = await sb.rpc('asignar_tecnicos_ot', {
      p_ot: id, p_tecnicos: tecnicos, p_principal: principal, p_version: version,
    });
    if (error) return traducir(error);
    return { ok: true, datos: { version: data as number } };
  },

  async cambiarEstadoOrden(_empresaId, id, estado, motivo, version) {
    const sb = await clienteServidor();
    const { data, error } = await sb.rpc('cambiar_estado_ot', { p_ot: id, p_estado: estado, p_motivo: motivo, p_version: version });
    if (error) return traducir(error);
    return { ok: true, datos: { version: data as number } };
  },

  async historialOrden(empresaId, id) {
    const sb = await clienteServidor();
    const { data, error } = await sb
      .from('ot_historial')
      .select('id, creado_en, estado_anterior, estado_nuevo, motivo, creado_por, lat, lng, precision_m, distancia_local_m, sin_conexion, hora_dispositivo')
      .eq('empresa_id', empresaId)
      .eq('ot_id', id)
      .order('creado_en', { ascending: false });
    if (error) throw error;
    const mapa = await nombres(empresaId, (data ?? []).map((h) => h.creado_por as string | null));
    return (data ?? []).map((h) => ({
      id: h.id as string,
      fecha: h.creado_en as string,
      de: h.estado_anterior as EstadoOrden | null,
      a: h.estado_nuevo as EstadoOrden,
      motivo: h.motivo as string | null,
      por: mapa.get(h.creado_por as string) ?? null,
      ubicacion:
        h.lat === null || h.lat === undefined
          ? null
          : {
              lat: Number(h.lat),
              lng: Number(h.lng),
              precisionM: h.precision_m === null ? null : Number(h.precision_m),
              distanciaLocalM: h.distancia_local_m === null ? null : Number(h.distancia_local_m),
            },
      horaCelular: h.sin_conexion ? ((h.hora_dispositivo as string | null) ?? null) : null,
    }));
  },

  async conformidades(empresaId, ordenId) {
    const sb = await clienteServidor();
    const { data, error } = await sb
      .from('conformidades')
      .select(COLUMNAS_CONFORMIDAD)
      .eq('empresa_id', empresaId)
      .eq('ot_id', ordenId)
      .order('hora_servidor', { ascending: false });
    if (error) throw error;
    return (data ?? []).map(aConformidad);
  },

  async cierreOrden(empresaId, ordenId) {
    const sb = await clienteServidor();
    const { data, error } = await sb
      .from('cierres_ot')
      .select(
        'id, comentario, firma_tecnico, motivo_sin_firma, creado_en, tecnico:usuarios!cierres_ot_tecnico_id_fkey (nombre, apellido), ' +
          'ot_materiales_usados (descripcion, unidad, cantidad, solicitud_item_id, orden)',
      )
      .eq('empresa_id', empresaId)
      .eq('ot_id', ordenId)
      .order('creado_en', { ascending: false })
      .limit(1)
      .maybeSingle();
    if (error) throw error;
    if (!data) return null;
    const f = data as any;
    return {
      tecnicoNombre: nombreCompleto(f.tecnico) ?? '',
      fecha: f.creado_en,
      comentario: f.comentario,
      firmaTecnico: f.firma_tecnico,
      motivoSinFirma: f.motivo_sin_firma,
      materiales: ((f.ot_materiales_usados ?? []) as any[])
        .sort((a, b) => a.orden - b.orden)
        .map((m) => ({ descripcion: m.descripcion, unidad: m.unidad, cantidad: Number(m.cantidad), deLoEntregado: !!m.solicitud_item_id })),
    };
  },

  async otParaConformidad(empresaId, ordenId) {
    const sb = await clienteServidor();
    const { data, error } = await sb.rpc('ot_para_conformidad', { p_ot: ordenId });
    if (error) throw error;
    const f = (data as any[] | null)?.[0];
    if (!f) return null;
    return { numero: f.numero, titulo: f.titulo, estado: f.estado, puedeFirmar: f.puede_firmar };
  },

  async firmarConformidad(empresaId, ordenId, datos) {
    const sb = await clienteServidor();
    const { data, error } = await sb.rpc('firmar_conformidad', {
      p_ot: ordenId,
      p_nombre: datos.nombre,
      p_cargo: datos.cargo,
      p_conforme: datos.conforme,
      p_calificacion: datos.calificacion,
      p_comentario: datos.comentario,
      p_firma: datos.firmaEscrita ? null : datos.firma,
      p_firma_escrita: datos.firmaEscrita,
    });
    if (error) return traducir(error);
    return { ok: true, datos: { id: data as string } };
  },

  async trabajoDeOrdenes(empresaId, desde, hasta) {
    const sb = await clienteServidor();
    const { data, error } = await sb.rpc('trabajo_de_ordenes', { p_empresa: empresaId, p_desde: desde, p_hasta: hasta });
    if (error) throw error;
    return (data ?? {}) as Record<string, number>;
  },
} satisfies Partial<Repositorio>;
