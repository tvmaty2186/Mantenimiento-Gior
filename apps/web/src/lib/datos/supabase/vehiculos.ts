import 'server-only';
import { leerEstadoVehiculos, leerHistorialVehiculo } from '@gior/shared';
import type { ReglaVehiculo } from '@gior/shared';
import type { Repositorio, TeniaVehiculo } from '@/lib/datos/tipos';
import { clienteServidor } from '@/lib/supabase/servidor';
import { traducir } from './comun';

/** Vehículos. */
export const vehiculosSupabase = {
  async estadoVehiculos(empresaId) {
    const sb = await clienteServidor();
    const { data, error } = await sb.rpc('estado_vehiculos', { p_empresa: empresaId });
    if (error) {
      if (error.code === '42501') return null;
      throw error;
    }
    return leerEstadoVehiculos(data);
  },

  async historialVehiculo(empresaId, vehiculoId) {
    const sb = await clienteServidor();
    const { data, error } = await sb.rpc('historial_vehiculo', { p_empresa: empresaId, p_vehiculo: vehiculoId });
    if (error) {
      if (error.code === '42501') return null;
      throw error;
    }
    return leerHistorialVehiculo(data);
  },

  async guardarVehiculo(empresaId, id, datos, version) {
    const sb = await clienteServidor();
    const { data, error } = id
      ? await sb.from('vehiculos').update({ ...datos, version: version ?? 0 }).eq('id', id).eq('empresa_id', empresaId).select('id')
      : await sb.from('vehiculos').insert({ ...datos, empresa_id: empresaId }).select('id');
    if (error) return error.code === '23505' ? { ok: false, codigo: 'validacion', mensaje: 'Ya hay un vehículo con ese nombre o patente.' } : traducir(error);
    if (!data?.length) return { ok: false, codigo: 'sin_permiso', mensaje: 'No tenés permiso para hacer esto.' };
    return { ok: true, datos: { id: data[0]!.id as string } };
  },

  async entregarVehiculo(empresaId, vehiculoId, usuarioId) {
    const sb = await clienteServidor();
    const { error } = await sb.rpc('entregar_vehiculo', { p_empresa: empresaId, p_vehiculo: vehiculoId, p_a: usuarioId });
    return error ? traducir(error) : { ok: true };
  },

  async cancelarEntregaVehiculo(entregaId) {
    const sb = await clienteServidor();
    const { error } = await sb.rpc('cancelar_entrega_vehiculo', { p_entrega: entregaId });
    return error ? traducir(error) : { ok: true };
  },

  async quienTeniaVehiculo(empresaId, vehiculoId, fecha, hora) {
    const sb = await clienteServidor();
    const { data, error } = await sb.rpc('quien_tenia_vehiculo', { p_empresa: empresaId, p_vehiculo: vehiculoId, p_fecha: fecha, p_hora: hora });
    if (error) {
      if (error.code === '42501') return [];
      throw error;
    }
    return (data ?? []) as TeniaVehiculo[];
  },

  async reglasVehiculo(empresaId) {
    const sb = await clienteServidor();
    const { data, error } = await sb
      .from('vehiculo_reglas')
      .select('id, vehiculoId:vehiculo_id, titulo, tipo, valor, avisoAntes:aviso_antes, activo, version')
      .eq('empresa_id', empresaId)
      .order('activo', { ascending: false })
      .order('creado_en');
    if (error) throw error;
    return (data ?? []) as ReglaVehiculo[];
  },

  async guardarReglaVehiculo(empresaId, id, d, version) {
    const sb = await clienteServidor();
    const fila = { vehiculo_id: d.vehiculoId, titulo: d.titulo, tipo: d.tipo, valor: d.valor, aviso_antes: d.avisoAntes, activo: d.activo };
    const { data, error } = id
      ? await sb.from('vehiculo_reglas').update({ ...fila, version: version ?? 0 }).eq('id', id).eq('empresa_id', empresaId).select('id')
      : await sb.from('vehiculo_reglas').insert({ ...fila, empresa_id: empresaId }).select('id');
    if (error) return traducir(error);
    return data?.length ? { ok: true } : { ok: false, codigo: 'sin_permiso', mensaje: 'No tenés permiso para hacer esto.' };
  },

  async crearEventoVehiculo(empresaId, vehiculoId, d) {
    const sb = await clienteServidor();
    const { error } = await sb.rpc('crear_evento_vehiculo', { p_empresa: empresaId, p_vehiculo: vehiculoId, p_titulo: d.titulo, p_detalle: d.detalle, p_vence_el: d.venceEl });
    return error ? traducir(error) : { ok: true };
  },

  async cerrarEventoVehiculo(eventoId, hecho) {
    const sb = await clienteServidor();
    const { error } = await sb.rpc('cerrar_evento_vehiculo', { p_evento: eventoId, p_hecho: hecho });
    return error ? traducir(error) : { ok: true };
  },

  async guardarMultaVehiculo(empresaId, id, d, version) {
    const sb = await clienteServidor();
    const { error } = await sb.rpc('guardar_multa_vehiculo', {
      p_empresa: empresaId, p_id: id, p_vehiculo: d.vehiculoId, p_usuario: d.usuarioId, p_fecha: d.fecha, p_hora: d.hora, p_motivo: d.motivo,
      p_lugar: d.lugar, p_acta: d.acta, p_importe: d.importe, p_vence_el: d.venceEl, p_pagada_en: d.pagadaEn, p_anulada: d.anulada, p_version: version,
    });
    if (error?.code === '23505') return { ok: false, codigo: 'validacion', mensaje: 'Ya cargaste una multa con ese número de acta.' };
    return error ? traducir(error) : { ok: true };
  },
} satisfies Partial<Repositorio>;
