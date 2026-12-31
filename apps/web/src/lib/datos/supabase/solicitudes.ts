import 'server-only';
import { resumenItems } from '@/lib/datos/solicitudes';
import type { EntregaDeSolicitud, EstadoSolicitud, Repositorio } from '@/lib/datos/tipos';
import { clienteServidor } from '@/lib/supabase/servidor';
import { nombres, traducir } from './comun';

const COLUMNAS_SOLICITUD =
  'id, numero, categoria, solicitante_id, para_usuario_id, local_id, urgente, estado, creado_en, locales (nombre), ' +
  'tipo_id, area_id, tipos_solicitud (nombre), areas_solicitud (nombre), ' +
  'solicitud_items (id, orden, articulo_id, descripcion, observaciones, unidad, cantidad, talle)';

function itemsSolicitud(f: any, reservas: Map<string, number> = new Map(), entregas: EntregaDeSolicitud[] = []) {
  const suma = (itemId: string, estado: EntregaDeSolicitud['estado']) =>
    entregas.filter((e) => e.estado === estado).reduce((t, e) => t + (e.items.find((x) => x.itemId === itemId)?.cantidad ?? 0), 0);
  return [...(f.solicitud_items ?? [])]
    .sort((a: any, b: any) => a.orden - b.orden)
    .map((i: any) => ({
      id: i.id, articuloId: i.articulo_id, descripcion: i.descripcion, observaciones: i.observaciones ?? null, unidad: i.unidad,
      cantidad: Number(i.cantidad), talle: i.talle,
      reservada: reservas.get(i.id) ?? 0, entregada: suma(i.id, 'entregada'), enCamino: suma(i.id, 'pendiente'),
    }));
}

/** Filas de public.entregas_de_solicitud agrupadas por entrega (ADR 129). */
function aEntregasDeSolicitud(filas: any[]): EntregaDeSolicitud[] {
  const m = new Map<string, EntregaDeSolicitud>();
  for (const f of filas) {
    const e: EntregaDeSolicitud = m.get(f.entrega_id) ?? { id: f.entrega_id, numero: Number(f.numero), modo: f.modo, estado: f.estado, esperaFirma: f.espera_firma === true, creadoEn: f.creado_en, items: [] };
    e.items.push({ itemId: f.item_id, cantidad: Number(f.cantidad) });
    m.set(f.entrega_id, e);
  }
  return [...m.values()];
}

function aSolicitudResumen(f: any, n: Map<string, string>) {
  return {
    id: f.id, numero: Number(f.numero), categoria: f.categoria,
    tipoId: f.tipo_id ?? null, tipoNombre: f.tipos_solicitud?.nombre ?? null,
    areaId: f.area_id ?? null, areaNombre: f.areas_solicitud?.nombre ?? null,
    solicitanteId: f.solicitante_id, solicitanteNombre: n.get(f.solicitante_id) ?? '',
    paraId: f.para_usuario_id, paraNombre: n.get(f.para_usuario_id) ?? '',
    localId: f.local_id, localNombre: f.locales?.nombre ?? null,
    urgente: f.urgente, estado: f.estado, resumen: resumenItems(itemsSolicitud(f)), creadoEn: f.creado_en,
  };
}

/** Pedidos de materiales. */
export const solicitudesSupabase = {
  async solicitud(empresaId, id) {
    const sb = await clienteServidor();
    const { data, error } = await sb
      .from('solicitudes')
      .select(`${COLUMNAS_SOLICITUD}, motivo, ot_id, entrega_id, version, tareas_diarias (id, fecha, descripcion, usuario_id), solicitud_historial (estado, comentario, usuario_id, creado_en)`)
      .eq('empresa_id', empresaId)
      .eq('id', id)
      .maybeSingle();
    if (error) throw error;
    if (!data) return null;
    const f = data as any;
    const hist = [...(f.solicitud_historial ?? [])].sort((a: any, b: any) => a.creado_en.localeCompare(b.creado_en));
    const n = await nombres(empresaId, [f.solicitante_id, f.para_usuario_id, ...hist.map((h: any) => h.usuario_id)]);
    const { data: res } = await sb.from('stock_reservas').select('item_id, cantidad').eq('solicitud_id', id).is('liberada_en', null);
    const reservas = new Map<string, number>();
    for (const r of (res ?? []) as any[]) reservas.set(r.item_id, (reservas.get(r.item_id) ?? 0) + Number(r.cantidad));
    const { data: ents, error: errEnt } = await sb.rpc('entregas_de_solicitud', { p_solicitud: id });
    if (errEnt) throw errEnt;
    const entregas = aEntregasDeSolicitud((ents ?? []) as any[]);
    const { data: herr } = await sb
      .from('asignaciones_herramienta')
      .select('id, herramienta_id, modalidad, devolucion_prevista_en, confirmada_en, devuelta_en, entregada_en, herramientas (codigo, nombre)')
      .eq('solicitud_id', id)
      .is('rechazada_en', null)
      .order('entregada_en');
    return {
      ...aSolicitudResumen(f, n),
      motivo: f.motivo,
      otId: f.ot_id,
      tarea: f.tareas_diarias
        ? { id: f.tareas_diarias.id, fecha: f.tareas_diarias.fecha, descripcion: f.tareas_diarias.descripcion, usuarioId: f.tareas_diarias.usuario_id }
        : null,
      entregaId: f.entrega_id,
      items: itemsSolicitud(f, reservas, entregas),
      entregas,
      herramientas: ((herr ?? []) as any[]).map((a) => ({
        asignacionId: a.id, herramientaId: a.herramienta_id, codigo: a.herramientas?.codigo ?? '', nombre: a.herramientas?.nombre ?? '',
        modalidad: a.modalidad, vence: a.devolucion_prevista_en, confirmada: !!a.confirmada_en, devuelta: !!a.devuelta_en,
      })),
      historial: hist.map((h: any) => ({ estado: h.estado, comentario: h.comentario, usuarioNombre: n.get(h.usuario_id) ?? '', creadoEn: h.creado_en })),
      version: f.version,
    };
  },

  async pedidosDeOt(empresaId, otId) {
    const sb = await clienteServidor();
    const { data, error } = await sb
      .from('solicitudes')
      .select('id, numero, estado, urgente, solicitud_items (id, orden, descripcion, observaciones, unidad, cantidad)')
      .eq('empresa_id', empresaId)
      .eq('ot_id', otId)
      .order('numero')
      .limit(200);
    if (error) throw error;
    return ((data ?? []) as any[]).map((f) => ({
      id: f.id, numero: Number(f.numero), estado: f.estado, urgente: f.urgente,
      items: itemsSolicitud(f).map(({ id, descripcion, observaciones, unidad, cantidad }) => ({ id, descripcion, observaciones, unidad, cantidad })),
    }));
  },

  async puedoAprobarSolicitud(_empresaId, id) {
    const sb = await clienteServidor();
    const { data, error } = await sb.rpc('puedo_aprobar_solicitud', { p_solicitud: id });
    if (error) throw error;
    return data === true;
  },

  async catalogoSolicitudes(empresaId) {
    const sb = await clienteServidor();
    const { data, error } = await sb.rpc('catalogo_solicitudes', { p_empresa: empresaId });
    if (error) throw error;
    return ((data ?? []) as any[]).map((a) => ({ id: a.id, codigo: a.codigo, nombre: a.nombre, categoria: a.categoria, unidad: a.unidad, fotoId: a.foto_archivo_id ?? null }));
  },

  async crearSolicitud(empresaId, d) {
    const sb = await clienteServidor();
    const { data, error } = await sb.rpc('crear_solicitud_v2', {
      p_empresa: empresaId, p_tipo: d.tipoId, p_para: d.paraId, p_local: d.localId, p_ot: null,
      p_urgente: d.urgente, p_motivo: d.motivo,
      p_items: d.items.map((i) => ({ articulo_id: i.articuloId, descripcion: i.descripcion, observaciones: i.observaciones, cantidad: i.cantidad, talle: i.talle })),
    });
    if (error) return traducir(error);
    return { ok: true, datos: { id: data as string } };
  },

  async cambiarEstadoSolicitud(_empresaId, id, accion, comentario, version) {
    const sb = await clienteServidor();
    const { data, error } = await sb.rpc('cambiar_estado_solicitud', { p_solicitud: id, p_accion: accion, p_comentario: comentario, p_version: version });
    if (error) return traducir(error);
    return { ok: true, datos: { estado: data as EstadoSolicitud } };
  },

  async prepararEntregaSolicitud(_empresaId, id, d) {
    const sb = await clienteServidor();
    const { data, error } = await sb.rpc('entregar_solicitud', {
      p_solicitud: id, p_items: d.items ? d.items.map((i) => ({ item_id: i.itemId, cantidad: i.cantidad })) : null,
      p_modo: d.modo, p_sitio: d.sitioId, p_deposito: d.depositoId, p_nota: d.nota, p_version: d.version,
    });
    if (error) return traducir(error);
    return { ok: true, datos: { entregaId: data as string } };
  },

  async pedidos(empresaId, cerrados) {
    const sb = await clienteServidor();
    const { data, error } = await sb.rpc('pedidos', { p_empresa: empresaId, p_cerrados: cerrados });
    if (error) throw error;
    return ((data ?? []) as any[]).map((p) => ({
      clase: p.clase, id: p.id, numero: Number(p.numero), estado: p.estado, version: Number(p.version), categoria: p.categoria ?? null,
      tipoNombre: p.tipo ?? null, urgente: p.urgente === true, motivo: p.motivo ?? null, creadoEn: p.creado_en, paraId: p.para_id, paraNombre: p.para ?? '',
      localNombre: p.local ?? null, solicitanteId: p.solicitante_id ?? null, puedoAprobar: p.puedo_aprobar === true,
      items: ((p.items ?? []) as any[]).map((i) => ({
        id: i.id, articuloId: i.articulo_id ?? null, descripcion: i.descripcion, observaciones: i.observaciones ?? null, unidad: i.unidad, talle: i.talle ?? null,
        fotoId: i.foto_id ?? null, cantidad: Number(i.cantidad), entregada: Number(i.entregada), enCamino: Number(i.en_camino),
        stock: i.stock === null || i.stock === undefined ? null : Number(i.stock),
      })),
      pendientes: ((p.pendientes ?? []) as any[]).map((e) => ({
        id: e.id, version: Number(e.version), modo: e.modo, dada: e.modo === 'en_mano' || e.dada === true, sitioNombre: e.sitio ?? null, creadoEn: e.creado_en,
      })),
    }));
  },

  async tiposSolicitud(empresaId) {
    const sb = await clienteServidor();
    const { data, error } = await sb
      .from('tipos_solicitud')
      .select('id, nombre, categoria, requiere_aprobacion, requiere_local, area_id, activo, version')
      .eq('empresa_id', empresaId)
      .order('orden')
      .order('nombre');
    if (error) throw error;
    return ((data ?? []) as any[]).map((t) => ({
      id: t.id, nombre: t.nombre, categoria: t.categoria, requiereAprobacion: t.requiere_aprobacion,
      requiereLocal: t.requiere_local, areaId: t.area_id, activo: t.activo, version: t.version,
    }));
  },

  async areasSolicitud(empresaId) {
    const sb = await clienteServidor();
    const { data, error } = await sb
      .from('areas_solicitud')
      .select('id, nombre, funcion, activo, version, area_solicitud_miembros (usuario_id)')
      .eq('empresa_id', empresaId)
      .order('nombre');
    if (error) throw error;
    return ((data ?? []) as any[]).map((a) => ({
      id: a.id, nombre: a.nombre, funcion: a.funcion, activo: a.activo, version: a.version,
      miembros: ((a.area_solicitud_miembros ?? []) as any[]).map((m) => m.usuario_id),
    }));
  },

  async guardarTipoSolicitud(empresaId, d) {
    const sb = await clienteServidor();
    const { data, error } = await sb.rpc('guardar_tipo_solicitud', {
      p_empresa: empresaId, p_id: d.id, p_nombre: d.nombre, p_categoria: d.categoria,
      p_requiere_aprobacion: d.requiereAprobacion, p_requiere_local: d.requiereLocal, p_area: d.areaId,
      p_activo: d.activo, p_version: d.version,
    });
    if (error) return traducir(error);
    return { ok: true, datos: { id: data as string } };
  },

  async guardarAreaSolicitud(empresaId, d) {
    const sb = await clienteServidor();
    const { data, error } = await sb.rpc('guardar_area_solicitud', {
      p_empresa: empresaId, p_id: d.id, p_nombre: d.nombre, p_funcion: d.funcion, p_activo: d.activo,
      p_miembros: d.miembros, p_version: d.version,
    });
    if (error) return traducir(error);
    return { ok: true, datos: { id: data as string } };
  },

  async entregarHerramientaSolicitud(_empresaId, id, d) {
    const sb = await clienteServidor();
    const { error } = await sb.rpc('entregar_herramienta_solicitud', {
      p_solicitud: id, p_herramienta: d.herramientaId, p_modalidad: d.modalidad, p_vence: d.vence,
      p_version: d.version,
    });
    if (error) return traducir(error);
    const { data } = await sb.from('solicitudes').select('estado').eq('id', id).maybeSingle();
    return { ok: true, datos: { estado: ((data as any)?.estado ?? 'en_panol') as EstadoSolicitud } };
  },
} satisfies Partial<Repositorio>;
