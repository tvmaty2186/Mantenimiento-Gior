import 'server-only';
import { ordenarACargo, ordenMovimiento, reponerEl } from '@/lib/datos/herramientas';
import { todas } from '@/lib/datos/paginas';
import type { ACargoTecnico, EstadoHerramienta, HerramientaResumen, Repositorio } from '@/lib/datos/tipos';
import { clienteServidor } from '@/lib/supabase/servidor';
import { nombres, traducir } from './comun';

const COLUMNAS_HERRAMIENTA =
  'id, codigo, nombre, marca, nro_serie, modalidad, plazo_dias, estado, foto_archivo_id, deposito_id, depositos!herramientas_deposito_id_fkey (nombre), ' +
  'asignaciones_herramienta (id, tecnico_id, modalidad, motivo, entregada_en, confirmada_en, devolucion_prevista_en, pide_hasta, pide_motivo, version)';

function aHerramientaResumen(f: any, n: Map<string, string>): HerramientaResumen {
  const a = (f.asignaciones_herramienta ?? [])[0];
  return {
    id: f.id, codigo: f.codigo, nombre: f.nombre, marca: f.marca, nroSerie: f.nro_serie, modalidad: f.modalidad, plazoDias: f.plazo_dias,
    estado: f.estado,
    depositoId: f.deposito_id ?? null,
    depositoNombre: f.depositos?.nombre ?? null,
    fotoId: f.foto_archivo_id ?? null,
    tenencia: a
      ? {
          asignacionId: a.id, tecnicoId: a.tecnico_id, tecnicoNombre: n.get(a.tecnico_id) ?? '', modalidad: a.modalidad, motivo: a.motivo,
          desde: a.entregada_en, vence: a.devolucion_prevista_en, confirmada: !!a.confirmada_en,
          pide: a.pide_hasta ? { hasta: a.pide_hasta, motivo: a.pide_motivo ?? null } : null, version: a.version,
        }
      : null,
  };
}

/** Herramientas y préstamos. */
export const herramientasSupabase = {
  async herramientas(empresaId) {
    const sb = await clienteServidor();
    const filas = (await todas((a, b) =>
      sb
        .from('herramientas')
        .select(COLUMNAS_HERRAMIENTA)
        .eq('empresa_id', empresaId)
        .is('asignaciones_herramienta.devuelta_en', null)
        .order('codigo')
        .order('id')
        .range(a, b),
    )) as any[];
    const n = await nombres(empresaId, filas.flatMap((f) => (f.asignaciones_herramienta ?? []).map((a: any) => a.tecnico_id)));
    return filas.map((f) => aHerramientaResumen(f, n));
  },

  async herramienta(empresaId, id) {
    const sb = await clienteServidor();
    const { data, error } = await sb
      .from('herramientas')
      .select(`${COLUMNAS_HERRAMIENTA}, notas, version, foto:archivos!herramientas_foto_archivo_id_fkey (entidad, creado_en), herramienta_movimientos (tipo, estado, deposito_id, depositos!herramienta_movimientos_deposito_id_fkey (nombre), tecnico_id, nombre_firma, firma, firma_escrita, comentario, vence_en, usuario_id, hora_servidor, hash_contenido, asignacion_id, asignacion:asignaciones_herramienta!herramienta_movimientos_asignacion_id_fkey (confirmada_en, devuelta_en, estado_devolucion, devolucion_firmada_en, devolucion_objetada_en, rechazada_en))`)
      .eq('empresa_id', empresaId)
      .eq('id', id)
      .is('asignaciones_herramienta.devuelta_en', null)
      .maybeSingle();
    if (error) throw error;
    if (!data) return null;
    const f = data as any;
    const { data: aud } = await sb
      .from('auditoria_items')
      .select('estado, situacion, respondido_en')
      .eq('empresa_id', empresaId)
      .eq('herramienta_id', id)
      .not('respondido_en', 'is', null)
      .order('respondido_en', { ascending: false })
      .limit(1);
    const ultAud = (aud as any[] | null)?.[0];
    const movs = [...(f.herramienta_movimientos ?? [])].sort((a: any, b: any) => b.hora_servidor.localeCompare(a.hora_servidor) || ordenMovimiento(b.tipo) - ordenMovimiento(a.tipo));
    const ultimaDevolucion = new Map<string, any>();
    for (const m of movs) if (m.tipo === 'devolucion' && !ultimaDevolucion.has(m.asignacion_id)) ultimaDevolucion.set(m.asignacion_id, m);
    const n = await nombres(empresaId, [
      ...(f.asignaciones_herramienta ?? []).map((a: any) => a.tecnico_id), ...movs.flatMap((m: any) => [m.tecnico_id, m.usuario_id]),
    ]);
    return {
      ...aHerramientaResumen(f, n),
      notas: f.notas,
      version: f.version,
      fotoOrigen: f.foto ? { auditoria: f.foto.entidad === 'auditoria_item', fecha: f.foto.creado_en } : null,
      historial: movs.map((m: any) => ({
        tipo: m.tipo, estado: m.estado, depositoNombre: m.depositos?.nombre ?? null, tecnicoNombre: m.tecnico_id ? n.get(m.tecnico_id) ?? '' : null, nombreFirma: m.nombre_firma,
        firma: m.firma, firmaEscrita: m.firma_escrita, comentario: m.comentario, venceEn: m.vence_en,
        usuarioNombre: n.get(m.usuario_id) ?? '', horaServidor: m.hora_servidor, hash: m.hash_contenido,
        // Solo la última devolución de cada asignación (si se deshizo, la anterior ya no espera firma – ADR 184).
        esperaFirma: m.tipo === 'devolucion' && ultimaDevolucion.get(m.asignacion_id) === m && !!m.asignacion?.confirmada_en && !!m.asignacion.devuelta_en
          && m.asignacion.estado_devolucion !== 'no_devuelta' && !m.asignacion.devolucion_firmada_en && !m.asignacion.devolucion_objetada_en,
      })),
      devolucionDeshacible: (() => {
        // Como public.deshacer_devolucion(): la última devolución, sin respuesta del técnico, de las últimas 24 h y sin nada después.
        const ult = movs.find((m: any) => m.tipo === 'devolucion');
        const a = ult?.asignacion;
        if (!ult || !a?.devuelta_en || a.rechazada_en || a.devolucion_firmada_en || a.devolucion_objetada_en) return null;
        if (Date.now() - new Date(a.devuelta_en).getTime() > 24 * 3_600_000) return null;
        if (movs.some((m: any) => m.hora_servidor >= a.devuelta_en && m.asignacion_id !== ult.asignacion_id)) return null;
        if ((f.asignaciones_herramienta ?? []).length > 0) return null;
        return { asignacionId: ult.asignacion_id, tecnicoNombre: ult.tecnico_id ? n.get(ult.tecnico_id) ?? '' : '', como: a.estado_devolucion };
      })(),
      ultimaAuditoria: ultAud ? { estado: ultAud.estado, situacion: ultAud.situacion, fecha: ultAud.respondido_en } : null,
    };
  },

  async guardarHerramienta(empresaId, id, d, version) {
    const sb = await clienteServidor();
    const fila = { codigo: d.codigo, nombre: d.nombre, marca: d.marca, nro_serie: d.nroSerie, notas: d.notas };
    if (id === null) {
      const { data, error } = await sb.from('herramientas').insert({ empresa_id: empresaId, ...fila, deposito_id: d.depositoId }).select('id').single();
      if (error) return error.code === '23505' ? { ok: false, codigo: 'validacion', mensaje: 'Ya hay una herramienta con ese código.' } : traducir(error);
      return { ok: true, datos: { id: data.id as string } };
    }
    const { data, error } = await sb.from('herramientas').update({ ...fila, version }).eq('empresa_id', empresaId).eq('id', id).select('id');
    if (error) return error.code === '23505' ? { ok: false, codigo: 'validacion', mensaje: 'Ya hay una herramienta con ese código.' } : traducir(error);
    if (!data || data.length === 0) return { ok: false, codigo: 'sin_permiso', mensaje: 'No tenés permiso para editar herramientas.' };
    return { ok: true, datos: { id } };
  },

  async entregarHerramienta(_empresaId, id, d) {
    const sb = await clienteServidor();
    const { error } = await sb.rpc('entregar_herramienta', {
      p_herramienta: id, p_tecnico: d.tecnicoId, p_modalidad: d.modalidad, p_vence: d.vence, p_motivo: d.motivo, p_ot: null, p_local: null,
    });
    if (error) return traducir(error);
    return { ok: true, datos: undefined };
  },

  async devolverHerramienta(_empresaId, asignacionId, d) {
    const sb = await clienteServidor();
    const { data, error } = d.firma
      ? await sb.rpc('devolver_herramienta_firmada', { p_asignacion: asignacionId, p_estado: d.estado, p_nota: d.nota, p_firma: d.firma })
      : await sb.rpc('devolver_herramienta', { p_asignacion: asignacionId, p_estado: d.estado, p_nota: d.nota });
    if (error) return traducir(error);
    return { ok: true, datos: { estado: data as EstadoHerramienta } };
  },

  async entregarHerramientas(_empresaId, d) {
    const sb = await clienteServidor();
    const { data, error } = await sb.rpc('entregar_herramientas', {
      p_tecnico: d.tecnicoId, p_herramientas: d.herramientaIds, p_modalidad: d.modalidad, p_vence: d.vence, p_motivo: d.motivo,
      p_firma: d.firma,
    });
    if (error) return traducir(error);
    return { ok: true, datos: { cantidad: ((data as string[] | null) ?? []).length } };
  },

  async deshacerDevolucion(_empresaId, asignacionId) {
    const sb = await clienteServidor();
    const { error } = await sb.rpc('deshacer_devolucion', { p_asignacion: asignacionId });
    if (error) return traducir(error);
    return { ok: true, datos: undefined };
  },

  async extenderPrestamo(_empresaId, asignacionId, vence, motivo) {
    const sb = await clienteServidor();
    const { error } = await sb.rpc('extender_prestamo', { p_asignacion: asignacionId, p_vence: vence, p_motivo: motivo });
    if (error) return traducir(error);
    return { ok: true, datos: undefined };
  },

  async responderMasDias(_empresaId, asignacionId, dar, comentario) {
    const sb = await clienteServidor();
    const { error } = await sb.rpc('responder_mas_dias', { p_asignacion: asignacionId, p_dar: dar, p_comentario: comentario });
    if (error) return traducir(error);
    return { ok: true, datos: undefined };
  },

  async cambiarEstadoHerramienta(_empresaId, id, estado, comentario, version) {
    const sb = await clienteServidor();
    const { error } = await sb.rpc('cambiar_estado_herramienta', { p_herramienta: id, p_estado: estado, p_comentario: comentario, p_version: version });
    if (error) return traducir(error);
    return { ok: true, datos: undefined };
  },

  async moverHerramienta(_empresaId, id, depositoId, comentario, version) {
    const sb = await clienteServidor();
    const { error } = await sb.rpc('mover_herramienta', { p_herramienta: id, p_deposito: depositoId, p_comentario: comentario, p_version: version });
    if (error) return traducir(error);
    return { ok: true, datos: undefined };
  },

  async aCargo(empresaId) {
    const sb = await clienteServidor();
    const [herr, recib] = await Promise.all([
      sb
        .from('asignaciones_herramienta')
        .select('herramientas!inner (id, codigo, nombre, marca, nro_serie, modalidad, plazo_dias, estado, deposito_id, depositos!herramientas_deposito_id_fkey (nombre)), id, tecnico_id, modalidad, motivo, entregada_en, confirmada_en, devolucion_prevista_en, pide_hasta, pide_motivo, version')
        .eq('empresa_id', empresaId)
        .is('devuelta_en', null)
        .limit(2000),
      sb
        .from('entregas_programadas_items')
        .select('descripcion, categoria, cantidad, articulos (nombre, unidad, reposicion_dias), entregas_programadas!inner (id, tecnico_id, estado, entregada_en)')
        .eq('empresa_id', empresaId)
        .in('categoria', ['epp', 'ropa'])
        .eq('entregas_programadas.estado', 'entregada')
        .limit(2000),
    ]);
    if (herr.error) throw herr.error;
    if (recib.error) throw recib.error;
    const asig = (herr.data ?? []) as any[];
    const items = (recib.data ?? []) as any[];
    const n = await nombres(empresaId, [...asig.map((a) => a.tecnico_id), ...items.map((i) => i.entregas_programadas.tecnico_id)]);
    const porTecnico = new Map<string, ACargoTecnico>();
    const de = (id: string) => {
      if (!porTecnico.has(id)) porTecnico.set(id, { tecnicoId: id, tecnicoNombre: n.get(id) ?? '', herramientas: [], recibido: [] });
      return porTecnico.get(id)!;
    };
    for (const a of asig) {
      de(a.tecnico_id).herramientas.push(aHerramientaResumen({ ...a.herramientas, asignaciones_herramienta: [a] }, n));
    }
    for (const i of items) {
      const e = i.entregas_programadas;
      de(e.tecnico_id).recibido.push({
        nombre: i.articulos?.nombre ?? i.descripcion ?? '', categoria: i.categoria, cantidad: Number(i.cantidad),
        unidad: i.articulos?.unidad ?? 'u', fecha: e.entregada_en, entregaId: e.id,
        reponerEl: reponerEl(e.entregada_en, i.articulos?.reposicion_dias ?? null),
      });
    }
    return ordenarACargo([...porTecnico.values()]);
  },
} satisfies Partial<Repositorio>;
