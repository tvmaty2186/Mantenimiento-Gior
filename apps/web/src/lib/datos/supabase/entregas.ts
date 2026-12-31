import 'server-only';
import { todas } from '@/lib/datos/paginas';
import type { Entrega, EntregaResumen, Repositorio } from '@/lib/datos/tipos';
import { clienteServidor } from '@/lib/supabase/servidor';
import { nombres, traducir } from './comun';

const COLUMNAS_ENTREGA =
  'id, numero, tecnico_id, modo, sitio_id, nota, estado, avisado_cerca_en, entregada_en, motivo_cancelacion, dada_en, creado_en, creado_por, version, ' +
  'sitios (nombre), entregas_programadas_items (orden, articulo_id, descripcion, observaciones, categoria, cantidad, articulos (nombre, codigo, unidad, categoria))';
function aEntrega(f: any, n: Map<string, string>): Entrega & EntregaResumen {
  const items = [...(f.entregas_programadas_items ?? [])]
    .sort((a: any, b: any) => a.orden - b.orden)
    .map((i: any) => ({
      articuloId: i.articulo_id,
      descripcion: i.descripcion,
      observaciones: i.observaciones ?? null,
      categoria: i.articulos?.categoria ?? i.categoria,
      cantidad: Number(i.cantidad),
      nombre: i.articulos?.nombre ?? i.descripcion ?? '',
      codigo: i.articulos?.codigo ?? null,
      unidad: i.articulos?.unidad ?? 'u',
    }));
  return {
    id: f.id,
    numero: Number(f.numero),
    tecnicoId: f.tecnico_id,
    tecnicoNombre: n.get(f.tecnico_id) ?? '',
    modo: f.modo ?? 'retiro',
    sitioId: f.sitio_id,
    sitioNombre: f.sitios?.nombre ?? '',
    estado: f.estado,
    esperaFirma: f.estado === 'pendiente' && (f.modo === 'en_mano' || !!f.dada_en),
    cantidadItems: items.length,
    avisadoCercaEn: f.avisado_cerca_en,
    creadoEn: f.creado_en,
    creadoPorNombre: n.get(f.creado_por) ?? '',
    nota: f.nota,
    items,
    entregadaEn: f.entregada_en,
    motivoCancelacion: f.motivo_cancelacion,
    recepcion: null,
    version: f.version,
  };
}

/** Entregas a técnicos. */
export const entregasSupabase = {
  async entregas(empresaId) {
    const sb = await clienteServidor();
    const data = await todas((a, b) =>
      sb.from('entregas_programadas').select(COLUMNAS_ENTREGA).eq('empresa_id', empresaId).order('numero', { ascending: false }).range(a, b),
    );
    const filas = data as any[];
    const n = await nombres(empresaId, filas.flatMap((f) => [f.tecnico_id, f.creado_por]));
    return filas.map((f) => {
      const { nota: _n, items: _i, entregadaEn: _e, motivoCancelacion: _m, recepcion: _r, version: _v, ...resumen } = aEntrega(f, n);
      return resumen;
    });
  },

  async entrega(empresaId, id) {
    const sb = await clienteServidor();
    const [{ data, error }, rec] = await Promise.all([
      sb.from('entregas_programadas').select(COLUMNAS_ENTREGA).eq('empresa_id', empresaId).eq('id', id).maybeSingle(),
      sb.from('entrega_recepciones').select('nombre_recibe, firma, firma_escrita, hora_servidor, entregado_por, hash_contenido').eq('entrega_id', id).maybeSingle(),
    ]);
    if (error) throw error;
    if (!data) return null;
    const f = data as any;
    const r = rec.data as any;
    const n = await nombres(empresaId, [f.tecnico_id, f.creado_por, r?.entregado_por]);
    return {
      ...aEntrega(f, n),
      recepcion: r
        ? {
            nombreRecibe: r.nombre_recibe,
            firma: r.firma,
            firmaEscrita: r.firma_escrita,
            horaServidor: r.hora_servidor,
            entregadoPorNombre: n.get(r.entregado_por) ?? '',
            hash: r.hash_contenido,
          }
        : null,
    };
  },

  async guardarEntrega(empresaId, id, d, version) {
    const sb = await clienteServidor();
    const { data, error } = await sb.rpc('guardar_entrega_programada', {
      p_empresa: empresaId,
      p_id: id,
      p_tecnico: d.tecnicoId,
      p_sitio: d.sitioId,
      p_nota: d.nota,
      p_items: d.items.map((i) => ({ articulo_id: i.articuloId, descripcion: i.descripcion, observaciones: i.observaciones, categoria: i.categoria, cantidad: i.cantidad })),
      p_version: version,
    });
    if (error) return traducir(error);
    return { ok: true, datos: { id: data as string } };
  },

  async cancelarEntrega(_empresaId, id, motivo, version) {
    const sb = await clienteServidor();
    const { error } = await sb.rpc('cancelar_entrega_programada', { p_entrega: id, p_motivo: motivo, p_version: version });
    if (error) return traducir(error);
    return { ok: true, datos: undefined };
  },

  async registrarEntregaEnMano(empresaId, d) {
    const sb = await clienteServidor();
    const { data, error } = await sb.rpc('registrar_entrega_en_mano', {
      p_empresa: empresaId,
      p_tecnico: d.tecnicoId,
      p_deposito: d.depositoId,
      p_nota: d.nota,
      p_items: d.items.map((i) => ({ articulo_id: i.articuloId, descripcion: i.descripcion, observaciones: i.observaciones, categoria: i.categoria, cantidad: i.cantidad })),
    });
    if (error) return traducir(error);
    return { ok: true, datos: { id: data as string } };
  },

  async confirmarEntrega(_empresaId, id, firma) {
    const sb = await clienteServidor();
    const { error } = await sb.rpc('confirmar_entrega', { p_entrega: id, p_firma: firma });
    if (error) return traducir(error);
    return { ok: true, datos: undefined };
  },

  async rechazarEntrega(_empresaId, id, motivo) {
    const sb = await clienteServidor();
    const { error } = await sb.rpc('rechazar_entrega', { p_entrega: id, p_motivo: motivo });
    if (error) return traducir(error);
    return { ok: true, datos: undefined };
  },
} satisfies Partial<Repositorio>;
