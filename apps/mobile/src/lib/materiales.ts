import { supabase } from './supabase';
import { conCache, type ConCache } from './almacen';
import { fallo } from './datos';
import type { CategoriaPedido, EstadoSolicitud, RenglonSolicitudApp } from '@/utils/materiales';

export interface ArticuloApp {
  id: string;
  codigo: string | null;
  nombre: string;
  categoria: string;
  unidad: string;
  /** Foto de referencia, si tiene (ADR 163). */
  fotoId: string | null;
}

export interface SolicitudApp {
  id: string;
  numero: number;
  categoria: string;
  estado: EstadoSolicitud;
  urgente: boolean;
  creadoEn: string;
  items: RenglonSolicitudApp[];
}

export interface HerramientaACargo {
  id: string;
  codigo: string;
  nombre: string;
  modalidad: 'asignacion' | 'prestamo';
  entregadaEn: string;
  devolverAntes: string | null;
  /** Pidió tenerla más días y falta que le contesten (ADR 195). */
  pideHasta: string | null;
  pideMotivo: string | null;
  /** La última foto, de la auditoría o del panel (ADR 163). */
  fotoId: string | null;
}

/** Artículos que se pueden pedir (los mismos que ofrece el panel). */
export function catalogo(empresaId: string): Promise<ConCache<ArticuloApp[]>> {
  return conCache(`catalogo2:${empresaId}`, async () => {
    const { data, error } = await supabase.rpc('catalogo_solicitudes', { p_empresa: empresaId });
    if (error) fallo(error);
    return ((data ?? []) as Array<Omit<ArticuloApp, 'fotoId'> & { foto_archivo_id?: string | null }>).map((a) => ({
      id: a.id, codigo: a.codigo, nombre: a.nombre, categoria: a.categoria, unidad: a.unidad, fotoId: a.foto_archivo_id ?? null,
    }));
  });
}

/** Lo que pidió el técnico, lo más nuevo primero, con lo entregado y lo que falta de cada renglón (ADR 129). */
export function misSolicitudes(empresaId: string, usuarioId: string): Promise<ConCache<SolicitudApp[]>> {
  return conCache(`solicitudes2:${empresaId}:${usuarioId}`, async () => {
    const { data, error } = await supabase
      .from('solicitudes')
      .select(COLUMNAS_SOLICITUD)
      .eq('empresa_id', empresaId)
      .eq('solicitante_id', usuarioId)
      .order('numero', { ascending: false })
      .limit(100);
    if (error) fallo(error);
    return armarSolicitudes(data ?? []);
  });
}

/** Lo pedido para una OT, en el orden en que se pidió (ADR 199). La base deja ver los pedidos propios o para uno. */
export function solicitudesDeOt(otId: string): Promise<ConCache<SolicitudApp[]>> {
  return conCache(`solicitudesot:${otId}`, async () => {
    const { data, error } = await supabase.from('solicitudes').select(COLUMNAS_SOLICITUD).eq('ot_id', otId).order('numero').limit(100);
    if (error) fallo(error);
    return armarSolicitudes(data ?? []);
  });
}

const COLUMNAS_SOLICITUD =
  'id, numero, categoria, estado, urgente, creado_en, solicitud_items (id, descripcion, observaciones, cantidad, unidad, orden)';

/** Suma a cada renglón lo entregado y lo que está en camino. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
async function armarSolicitudes(filas: any[]): Promise<SolicitudApp[]> {
  const cantidades = new Map<string, { entregada: number; enCamino: number }>();
  if (filas.length > 0) {
    const { data: c, error: e2 } = await supabase.rpc('cantidades_de_solicitudes', { p_ids: filas.map((f) => f.id) });
    if (e2) fallo(e2);
    for (const x of (c ?? []) as Array<{ item_id: string; entregada: number; en_camino: number }>) {
      cantidades.set(x.item_id, { entregada: Number(x.entregada), enCamino: Number(x.en_camino) });
    }
  }
  return filas.map((f) => ({
    id: f.id,
    numero: f.numero,
    categoria: f.categoria,
    estado: f.estado,
    urgente: f.urgente,
    creadoEn: f.creado_en,
    items: [...(f.solicitud_items ?? [])]
      .sort((a: { orden: number }, b: { orden: number }) => a.orden - b.orden)
      .map((i: { id: string; descripcion: string; observaciones: string | null; cantidad: number; unidad: string }) => ({
        descripcion: i.descripcion,
        observaciones: i.observaciones,
        unidad: i.unidad,
        cantidad: Number(i.cantidad),
        entregada: cantidades.get(i.id)?.entregada ?? 0,
        enCamino: cantidades.get(i.id)?.enCamino ?? 0,
      })),
  }));
}

/**
 * Pide materiales (la base valida permiso, renglones y que la OT sea de la empresa). `operacion` identifica al pedido:
 * si se vuelve a mandar con el mismo, la base contesta con el que ya creó (ADR 192).
 */
export async function pedirMateriales(
  empresaId: string,
  operacion: string,
  d: { categoria: CategoriaPedido; otId: string | null; tareaId?: string | null; urgente: boolean; motivo: string | null; items: unknown[] },
): Promise<string> {
  const { data, error } = await supabase.rpc('pedir_materiales', {
    p_operacion: operacion,
    p_empresa: empresaId,
    p_categoria: d.categoria,
    p_ot: d.otId,
    // Desde una tarea propia del informe diario, el pedido queda unido a la tarea (ADR 151).
    p_tarea: d.tareaId ?? null,
    p_urgente: d.urgente,
    p_motivo: d.motivo,
    p_items: d.items,
  });
  if (error) fallo(error);
  return data as string;
}

/** Herramientas que el técnico tiene ahora (asignadas o prestadas, sin devolver). */
export function aMiCargo(empresaId: string, usuarioId: string): Promise<ConCache<HerramientaACargo[]>> {
  return conCache(`acargo3:${empresaId}:${usuarioId}`, async () => {
    const { data, error } = await supabase
      .from('asignaciones_herramienta')
      .select('id, modalidad, entregada_en, devolucion_prevista_en, pide_hasta, pide_motivo, herramientas (codigo, nombre, foto_archivo_id)')
      .eq('empresa_id', empresaId)
      .eq('tecnico_id', usuarioId)
      .is('devuelta_en', null)
      // Las que faltan firmar van arriba, en "Entregas por confirmar" (ADR 159).
      .not('confirmada_en', 'is', null)
      .order('entregada_en', { ascending: false });
    if (error) fallo(error);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    return ((data ?? []) as any[]).map((f) => ({
      id: f.id,
      codigo: f.herramientas?.codigo ?? '',
      nombre: f.herramientas?.nombre ?? '',
      modalidad: f.modalidad,
      entregadaEn: f.entregada_en,
      devolverAntes: f.devolucion_prevista_en,
      pideHasta: f.pide_hasta ?? null,
      pideMotivo: f.pide_motivo ?? null,
      fotoId: f.herramientas?.foto_archivo_id ?? null,
    }));
  });
}

/** Le pide al pañol tenerla hasta ese día (ADR 195). Hace falta señal: contesta una persona. */
export async function pedirMasDias(asignacionId: string, hasta: string, motivo: string): Promise<void> {
  const { error } = await supabase.rpc('pedir_mas_dias', { p_asignacion: asignacionId, p_hasta: hasta, p_motivo: motivo.trim() || null });
  if (error) fallo(error);
}

export interface EppRecibido {
  clave: string;
  nombre: string;
  categoria: string;
  cantidad: number;
  entregadoEn: string;
  reponerEl: string | null;
}

/** La última ropa y EPP recibidos de cada artículo, con el día en que toca reponerlos (RF-STK-09, ADR 072). */
export function miEpp(empresaId: string, usuarioId: string): Promise<ConCache<EppRecibido[]>> {
  return conCache(`epp:${empresaId}:${usuarioId}`, async () => {
    const { data, error } = await supabase.rpc('epp_tecnicos', { p_empresa: empresaId, p_tecnico: usuarioId });
    if (error) fallo(error);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    return ((data ?? []) as any[]).map((f, n) => ({
      clave: `${f.articulo_id ?? f.descripcion ?? ''}-${n}`,
      nombre: f.descripcion ?? '',
      categoria: f.categoria,
      cantidad: Number(f.cantidad),
      entregadoEn: f.entregado_en,
      reponerEl: f.reponer_el ?? null,
    }));
  });
}
