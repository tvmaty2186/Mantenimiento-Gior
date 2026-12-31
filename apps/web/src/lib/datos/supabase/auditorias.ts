import 'server-only';
import type { AuditoriaResumen, Repositorio, RespuestaAuditoriaResumen } from '@/lib/datos/tipos';
import { clienteServidor } from '@/lib/supabase/servidor';
import { nombres, traducir } from './comun';

const COLUMNAS_RESPUESTA =
  'id, auditoria_id, tecnico_id, tipo, estado, enviada_en, auditorias_herramienta (mensaje, vence_en), auditoria_items (id, revision)';

function aAuditoria(a: any, n: Map<string, string>): AuditoriaResumen {
  const r = (a.auditoria_respuestas ?? []) as Array<{ estado: string }>;
  return {
    id: a.id, tipo: a.tipo, mensaje: a.mensaje, origen: a.origen, venceEn: a.vence_en, creadoEn: a.creado_en,
    creadoPorNombre: a.creado_por ? n.get(a.creado_por) ?? null : null, total: r.length,
    enviadas: r.filter((x) => x.estado !== 'pendiente').length, revisadas: r.filter((x) => x.estado === 'revisada').length,
  };
}

function aRespuestaResumen(r: any, n: Map<string, string>): RespuestaAuditoriaResumen {
  const items = (r.auditoria_items ?? []) as Array<{ revision: string | null }>;
  return {
    id: r.id, auditoriaId: r.auditoria_id, tipo: r.tipo, mensaje: r.auditorias_herramienta?.mensaje ?? null,
    tecnicoId: r.tecnico_id, tecnicoNombre: n.get(r.tecnico_id) ?? '', estado: r.estado, venceEn: r.auditorias_herramienta?.vence_en,
    enviadaEn: r.enviada_en, cantidadItems: items.length, observados: items.filter((i) => i.revision === 'observada').length,
  };
}

/** Auditorías de herramientas. */
export const auditoriasSupabase = {
  async tecnicosAuditoria(empresaId) {
    const sb = await clienteServidor();
    const { data, error } = await sb.rpc('tecnicos_auditoria', { p_empresa: empresaId });
    if (error) throw error;
    return (data ?? []) as Array<{ id: string; nombre: string }>;
  },

  async auditorias(empresaId) {
    const sb = await clienteServidor();
    const { data, error } = await sb
      .from('auditorias_herramienta')
      .select('id, tipo, mensaje, origen, vence_en, creado_en, creado_por, auditoria_respuestas (estado)')
      .eq('empresa_id', empresaId)
      .order('creado_en', { ascending: false })
      .limit(200);
    if (error) throw error;
    const n = await nombres(empresaId, (data ?? []).map((a) => a.creado_por as string | null));
    return (data ?? []).map((a: any) => aAuditoria(a, n));
  },

  async auditoria(empresaId, id) {
    const sb = await clienteServidor();
    const { data, error } = await sb
      .from('auditorias_herramienta')
      .select('id, tipo, mensaje, origen, vence_en, creado_en, creado_por, auditoria_respuestas (estado)')
      .eq('empresa_id', empresaId)
      .eq('id', id)
      .maybeSingle();
    if (error) throw error;
    if (!data) return null;
    const { data: resp, error: e2 } = await sb.from('auditoria_respuestas').select(COLUMNAS_RESPUESTA).eq('auditoria_id', id);
    if (e2) throw e2;
    const n = await nombres(empresaId, [data.creado_por as string | null, ...(resp ?? []).map((r: any) => r.tecnico_id)]);
    return {
      auditoria: aAuditoria(data, n),
      respuestas: (resp ?? []).map((r: any) => aRespuestaResumen(r, n)).sort((a, b) => a.tecnicoNombre.localeCompare(b.tecnicoNombre)),
    };
  },

  async misAuditorias(empresaId) {
    const sb = await clienteServidor();
    const { data: u } = await sb.auth.getUser();
    if (!u.user) return [];
    const { data, error } = await sb
      .from('auditoria_respuestas')
      .select(COLUMNAS_RESPUESTA)
      .eq('empresa_id', empresaId)
      .eq('tecnico_id', u.user.id);
    if (error) throw error;
    const n = await nombres(empresaId, [u.user.id]);
    return (data ?? []).map((r: any) => aRespuestaResumen(r, n)).sort((a, b) => b.venceEn.localeCompare(a.venceEn));
  },

  async respuestaAuditoria(empresaId, id) {
    const sb = await clienteServidor();
    const { data: r, error } = await sb
      .from('auditoria_respuestas')
      .select(`${COLUMNAS_RESPUESTA}, lat, lng, precision_m, revisada_en`)
      .eq('empresa_id', empresaId)
      .eq('id', id)
      .maybeSingle();
    if (error) throw error;
    if (!r) return null;
    const { data: items, error: e2 } = await sb.from('auditoria_items').select('*').eq('respuesta_id', id).order('es_nueva').order('descripcion');
    if (e2) throw e2;
    const filas = (items ?? []) as any[];
    // Foto anterior: la última aceptada de la misma herramienta del pañol, o la de lo declarado.
    const herr = filas.map((i) => i.herramienta_id).filter(Boolean);
    const decl = filas.map((i) => i.declarada_id).filter(Boolean);
    const anteriores = new Map<string, string>();
    if (herr.length > 0) {
      const { data: prev } = await sb
        .from('auditoria_items')
        .select('herramienta_id, foto_archivo_id, respondido_en')
        .in('herramienta_id', herr)
        .eq('revision', 'aceptada')
        .neq('respuesta_id', id)
        .not('foto_archivo_id', 'is', null)
        .order('respondido_en', { ascending: false });
      for (const x of prev ?? []) if (!anteriores.has(`h:${x.herramienta_id}`)) anteriores.set(`h:${x.herramienta_id}`, x.foto_archivo_id as string);
    }
    if (decl.length > 0) {
      const { data: prev } = await sb.from('herramientas_declaradas').select('id, foto_archivo_id').in('id', decl);
      for (const x of prev ?? []) if (x.foto_archivo_id) anteriores.set(`d:${x.id}`, x.foto_archivo_id as string);
    }
    const n = await nombres(empresaId, [(r as any).tecnico_id, ...filas.map((i) => i.prestada_a)]);
    return {
      ...aRespuestaResumen(r, n),
      lat: (r as any).lat === null ? null : Number((r as any).lat),
      lng: (r as any).lng === null ? null : Number((r as any).lng),
      precisionM: (r as any).precision_m === null ? null : Number((r as any).precision_m),
      revisadaEn: (r as any).revisada_en,
      items: filas.map((i) => ({
        id: i.id, descripcion: i.descripcion, esNueva: i.es_nueva, herramientaId: i.herramienta_id, declaradaId: i.declarada_id,
        modalidad: i.modalidad, estado: i.estado, situacion: i.situacion, prestadaA: i.prestada_a,
        prestadaANombre: i.prestada_a ? n.get(i.prestada_a) ?? null : null, confirmacionPrestamo: i.confirmacion_prestamo,
        fotoId: i.foto_archivo_id,
        fotoAnteriorId: anteriores.get(i.herramienta_id ? `h:${i.herramienta_id}` : `d:${i.declarada_id}`) ?? null,
        respondidoEn: i.respondido_en, lat: i.lat === null ? null : Number(i.lat), lng: i.lng === null ? null : Number(i.lng),
        revision: i.revision, notaRevision: i.nota_revision, version: i.version,
      })),
    };
  },

  async prestamosPorConfirmar(empresaId) {
    const sb = await clienteServidor();
    const { data: u } = await sb.auth.getUser();
    if (!u.user) return [];
    const { data, error } = await sb
      .from('auditoria_items')
      .select('id, descripcion, foto_archivo_id, respondido_en, auditoria_respuestas (tecnico_id, estado)')
      .eq('empresa_id', empresaId)
      .eq('prestada_a', u.user.id)
      .eq('confirmacion_prestamo', 'pendiente');
    if (error) throw error;
    const filas = ((data ?? []) as any[]).filter((i) => i.auditoria_respuestas?.estado !== 'pendiente');
    const n = await nombres(empresaId, filas.map((i) => i.auditoria_respuestas?.tecnico_id));
    return filas.map((i) => ({
      itemId: i.id, descripcion: i.descripcion, deNombre: n.get(i.auditoria_respuestas?.tecnico_id) ?? '', fotoId: i.foto_archivo_id,
      respondidoEn: i.respondido_en,
    }));
  },

  async crearAuditoria(empresaId, d) {
    const sb = await clienteServidor();
    const { data, error } = await sb.rpc('crear_auditoria', {
      p_empresa: empresaId, p_tecnicos: d.tecnicos, p_vence: d.venceEn, p_mensaje: d.mensaje,
    });
    if (error) return traducir(error);
    return { ok: true, datos: { id: data as string } };
  },

  async agregarItemAuditoria(_empresaId, respuestaId, descripcion, modalidad) {
    const sb = await clienteServidor();
    const { data, error } = await sb.rpc('agregar_item_auditoria', { p_respuesta: respuestaId, p_descripcion: descripcion, p_modalidad: modalidad });
    if (error) return traducir(error);
    return { ok: true, datos: { id: data as string } };
  },

  async quitarItemAuditoria(_empresaId, itemId) {
    const sb = await clienteServidor();
    const { error } = await sb.rpc('quitar_item_auditoria', { p_item: itemId });
    if (error) return traducir(error);
    return { ok: true, datos: null };
  },

  async responderItemAuditoria(_empresaId, itemId, d, version) {
    const sb = await clienteServidor();
    const { error } = await sb.rpc('responder_item_auditoria', {
      p_item: itemId, p_estado: d.estado, p_situacion: d.situacion, p_prestada_a: d.prestadaA, p_foto: d.fotoId,
      p_lat: d.lat, p_lng: d.lng, p_version: version,
    });
    if (error) return traducir(error);
    return { ok: true, datos: null };
  },

  async enviarAuditoria(_empresaId, respuestaId, u) {
    const sb = await clienteServidor();
    const { error } = await sb.rpc('enviar_auditoria', {
      p_respuesta: respuestaId, p_lat: u?.lat ?? null, p_lng: u?.lng ?? null, p_precision: u?.precision ?? null,
    });
    if (error) return traducir(error);
    return { ok: true, datos: null };
  },

  async confirmarPrestamoAuditoria(_empresaId, itemId, laTengo) {
    const sb = await clienteServidor();
    const { error } = await sb.rpc('confirmar_prestamo_auditoria', { p_item: itemId, p_la_tengo: laTengo });
    if (error) return traducir(error);
    return { ok: true, datos: null };
  },

  async revisarItemAuditoria(_empresaId, itemId, resultado, nota, version) {
    const sb = await clienteServidor();
    const { error } = await sb.rpc('revisar_item_auditoria', { p_item: itemId, p_resultado: resultado, p_nota: nota, p_version: version });
    if (error) return traducir(error);
    return { ok: true, datos: null };
  },

  async programasAuditoria(empresaId) {
    const sb = await clienteServidor();
    const { data, error } = await sb.from('auditoria_programas').select('*').eq('empresa_id', empresaId).order('nombre');
    if (error) throw error;
    return ((data ?? []) as any[]).map((p) => ({
      id: p.id, nombre: p.nombre, tecnicos: p.tecnicos ?? [], porMes: p.por_mes, horaDesde: p.hora_desde, horaHasta: p.hora_hasta,
      plazoHoras: p.plazo_horas, activo: p.activo, proximaEn: p.proxima_en, version: p.version,
    }));
  },

  async guardarProgramaAuditoria(empresaId, id, d, version) {
    const sb = await clienteServidor();
    const fila = {
      nombre: d.nombre, tecnicos: d.tecnicos, por_mes: d.porMes, hora_desde: d.horaDesde, hora_hasta: d.horaHasta,
      plazo_horas: d.plazoHoras, activo: d.activo,
    };
    if (id === null) {
      const { data, error } = await sb.from('auditoria_programas').insert({ empresa_id: empresaId, ...fila }).select('id').single();
      if (error) return traducir(error);
      return { ok: true, datos: { id: data.id as string } };
    }
    const { data, error } = await sb.from('auditoria_programas').update({ ...fila, version }).eq('empresa_id', empresaId).eq('id', id).select('id');
    if (error) return traducir(error);
    if (!data || data.length === 0) return { ok: false, codigo: 'sin_permiso', mensaje: 'No tenés permiso para cambiar esta auditoría programada.' };
    return { ok: true, datos: { id } };
  },
} satisfies Partial<Repositorio>;
