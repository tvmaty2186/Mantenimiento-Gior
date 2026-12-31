import 'server-only';
import { todas } from '@/lib/datos/paginas';
import { sumarRepuestos } from '@/lib/datos/repuestos';
import type { Articulo, DatosArticulo, DatosDeposito, Deposito, Repositorio } from '@/lib/datos/tipos';
import { clienteServidor } from '@/lib/supabase/servidor';
import { nombreCompleto, traducir } from './comun';

const COLUMNAS_ARTICULO = 'id, codigo, nombre, categoria, unidad, marca, descripcion, stock_minimo, reposicion_dias, activo, version, foto_archivo_id';

function aArticulo(f: any, total: number): Articulo {
  return {
    id: f.id,
    codigo: f.codigo,
    nombre: f.nombre,
    categoria: f.categoria,
    unidad: f.unidad,
    marca: f.marca,
    descripcion: f.descripcion,
    stockMinimo: Number(f.stock_minimo),
    reposicionDias: f.reposicion_dias ?? null,
    activo: f.activo,
    stockTotal: total,
    fotoId: f.foto_archivo_id ?? null,
    version: f.version,
  };
}

const filaArticulo = (d: DatosArticulo) => ({
  codigo: d.codigo,
  nombre: d.nombre,
  categoria: d.categoria,
  unidad: d.unidad,
  marca: d.marca,
  descripcion: d.descripcion,
  stock_minimo: d.stockMinimo,
  reposicion_dias: d.reposicionDias,
  activo: d.activo,
});

function aDeposito(f: any): Deposito {
  return {
    id: f.id,
    nombre: f.nombre,
    tipo: f.tipo,
    tecnicoId: f.tecnico_id,
    tecnicoNombre: nombreCompleto(f.usuarios),
    sitioId: f.sitio_id ?? null,
    sitioNombre: f.sitios?.nombre ?? null,
    activo: f.activo,
    version: f.version,
  };
}

const filaDeposito = (d: DatosDeposito) => ({
  nombre: d.nombre,
  tipo: d.tipo,
  tecnico_id: d.tecnicoId,
  sitio_id: d.tipo === 'movil_tecnico' ? null : d.sitioId,
  activo: d.activo,
});

/** Totales por artículo a partir de la vista stock_saldos. */
async function totalesStock(sb: Awaited<ReturnType<typeof clienteServidor>>, empresaId: string) {
  const data = await todas((a, b) =>
    sb.from('stock_saldos').select('articulo_id, deposito_id, cantidad').eq('empresa_id', empresaId).order('articulo_id').order('deposito_id').range(a, b),
  );
  const t = new Map<string, number>();
  for (const f of data) t.set(f.articulo_id, Math.round(((t.get(f.articulo_id) ?? 0) + Number(f.cantidad)) * 100) / 100);
  return t;
}

/** Artículos, depósitos y movimientos de stock. */
export const stockSupabase = {
  async importarArticulos(empresaId, filas) {
    const sb = await clienteServidor();
    const { error } = await sb.from('articulos').insert(filas.map((d) => ({ empresa_id: empresaId, ...filaArticulo(d) })));
    if (error) return traducir(error);
    return { ok: true, datos: { cantidad: filas.length } };
  },

  async articulos(empresaId) {
    const sb = await clienteServidor();
    const [data, totales] = await Promise.all([
      todas((a, b) =>
        sb.from('articulos').select(COLUMNAS_ARTICULO).eq('empresa_id', empresaId).order('activo', { ascending: false }).order('nombre').order('id').range(a, b),
      ),
      totalesStock(sb, empresaId),
    ]);
    return data.map((f) => aArticulo(f, totales.get(f.id) ?? 0));
  },

  async articulo(empresaId, id) {
    const sb = await clienteServidor();
    const { data, error } = await sb.from('articulos').select(COLUMNAS_ARTICULO).eq('empresa_id', empresaId).eq('id', id).maybeSingle();
    if (error) throw error;
    if (!data) return null;
    const totales = await totalesStock(sb, empresaId);
    return aArticulo(data, totales.get(id) ?? 0);
  },

  async guardarArticulo(empresaId, id, datos, version) {
    const sb = await clienteServidor();
    if (id === null) {
      const { data, error } = await sb.from('articulos').insert({ empresa_id: empresaId, ...filaArticulo(datos) }).select('id').single();
      if (error) return traducir(error);
      return { ok: true, datos: { id: data.id as string } };
    }
    const { data, error } = await sb
      .from('articulos')
      .update({ ...filaArticulo(datos), version })
      .eq('empresa_id', empresaId)
      .eq('id', id)
      .select('id');
    if (error) return traducir(error);
    if (!data || data.length === 0) return { ok: false, codigo: 'sin_permiso', mensaje: 'No tenés permiso para editar este artículo.' };
    return { ok: true, datos: { id } };
  },

  async depositos(empresaId) {
    const sb = await clienteServidor();
    const { data, error } = await sb
      .from('depositos')
      .select('id, nombre, tipo, tecnico_id, sitio_id, activo, version, usuarios (nombre, apellido), sitios (nombre)')
      .eq('empresa_id', empresaId)
      .order('activo', { ascending: false })
      .order('nombre');
    if (error) throw error;
    return (data ?? []).map(aDeposito);
  },

  async guardarDeposito(empresaId, id, datos, version) {
    const sb = await clienteServidor();
    if (id === null) {
      const { data, error } = await sb.from('depositos').insert({ empresa_id: empresaId, ...filaDeposito(datos) }).select('id').single();
      if (error) return traducir(error);
      return { ok: true, datos: { id: data.id as string } };
    }
    const { data, error } = await sb
      .from('depositos')
      .update({ ...filaDeposito(datos), version })
      .eq('empresa_id', empresaId)
      .eq('id', id)
      .select('id');
    if (error) return traducir(error);
    if (!data || data.length === 0) return { ok: false, codigo: 'sin_permiso', mensaje: 'No tenés permiso para editar este depósito.' };
    return { ok: true, datos: { id } };
  },

  async saldosStock(empresaId) {
    const sb = await clienteServidor();
    const { data, error } = await sb.from('stock_saldos').select('articulo_id, deposito_id, cantidad').eq('empresa_id', empresaId);
    if (error) throw error;
    return (data ?? []).map((f) => ({ articuloId: f.articulo_id, depositoId: f.deposito_id, cantidad: Number(f.cantidad) }));
  },

  async movimientosStock(empresaId, filtro = {}) {
    const sb = await clienteServidor();
    let q = sb
      .from('stock_movimientos')
      .select('id, grupo_id, articulo_id, deposito_id, tipo, cantidad, motivo, creado_en, ot_id, articulos (nombre, unidad), depositos (nombre), usuarios (nombre, apellido), ordenes_trabajo (numero)')
      .eq('empresa_id', empresaId);
    if (filtro.articuloId) q = q.eq('articulo_id', filtro.articuloId);
    if (filtro.otId) q = q.eq('ot_id', filtro.otId);
    const { data, error } = await q.order('creado_en', { ascending: false }).limit(200);
    if (error) throw error;
    return (data ?? []).map((f: any) => ({
      id: f.id,
      grupoId: f.grupo_id,
      articuloId: f.articulo_id,
      articuloNombre: f.articulos?.nombre ?? '',
      unidad: f.articulos?.unidad ?? '',
      depositoId: f.deposito_id,
      depositoNombre: f.depositos?.nombre ?? '',
      tipo: f.tipo,
      cantidad: Number(f.cantidad),
      motivo: f.motivo,
      registradoPorNombre: nombreCompleto(f.usuarios) ?? '',
      creadoEn: f.creado_en,
      otId: f.ot_id ?? null,
      otNumero: f.ordenes_trabajo?.numero ?? null,
    }));
  },

  async repuestosUsados(empresaId, desdeIso, hastaIso) {
    const sb = await clienteServidor();
    const filas = await todas((a, b) =>
      sb
        .from('stock_movimientos')
        .select('id, articulo_id, cantidad, ot_id, articulos (nombre, unidad), ordenes_trabajo (local_id, locales (nombre))')
        .eq('empresa_id', empresaId)
        .eq('tipo', 'egreso')
        .not('ot_id', 'is', null)
        .gte('creado_en', desdeIso)
        .lt('creado_en', hastaIso)
        .order('id')
        .range(a, b),
    );
    return sumarRepuestos(
      filas.map((f: any) => ({
        localId: f.ordenes_trabajo?.local_id ?? '',
        localNombre: f.ordenes_trabajo?.locales?.nombre ?? '',
        articuloId: f.articulo_id,
        articuloNombre: f.articulos?.nombre ?? '',
        unidad: f.articulos?.unidad ?? '',
        cantidad: -Number(f.cantidad),
        otId: f.ot_id,
      })),
    );
  },

  async moverStock(empresaId, d) {
    const sb = await clienteServidor();
    const { data, error } = await sb.rpc('mover_stock', {
      p_empresa: empresaId,
      p_tipo: d.tipo,
      p_articulo: d.articuloId,
      p_deposito: d.depositoId,
      p_cantidad: d.cantidad,
      p_destino: d.destinoId,
      p_motivo: d.motivo,
      p_ot: d.tipo === 'egreso' ? (d.otId ?? null) : null,
    });
    if (error) return traducir(error);
    return { ok: true, datos: { grupoId: (data as string | null) ?? null } };
  },

  async moverStockVarios(empresaId, d) {
    const sb = await clienteServidor();
    const { data, error } = await sb.rpc('mover_stock_varios', {
      p_empresa: empresaId, p_tipo: d.tipo, p_deposito: d.depositoId, p_destino: d.destinoId, p_motivo: d.motivo,
      p_ot: d.tipo === 'egreso' ? (d.otId ?? null) : null,
      p_renglones: d.renglones.map((r) => ({ articulo_id: r.articuloId, cantidad: r.cantidad })),
    });
    if (error) return traducir(error);
    return { ok: true, datos: { hechos: (data as number | null) ?? 0 } };
  },
} satisfies Partial<Repositorio>;
