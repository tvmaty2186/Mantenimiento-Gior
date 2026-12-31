import 'server-only';
import { leerCuadrillas, leerDias, leerEnVivo, leerInforme } from '@gior/shared';
import type { Repositorio } from '@/lib/datos/tipos';
import { clienteServidor } from '@/lib/supabase/servidor';
import { traducir } from './comun';

/** Cuadrillas e informe diario. */
export const cuadrillasSupabase = {
  async informeDiario(empresaId, usuarioId, fecha) {
    const sb = await clienteServidor();
    const { data, error } = await sb.rpc('informe_diario', { p_empresa: empresaId, p_usuario: usuarioId, p_fecha: fecha });
    if (error) {
      if (error.code === '42501') return null;
      throw error;
    }
    return leerInforme(data);
  },

  async cuadrillasDelDia(empresaId, fecha) {
    const sb = await clienteServidor();
    const { data, error } = await sb.rpc('cuadrillas_del_dia', { p_empresa: empresaId, p_fecha: fecha });
    if (error) {
      if (error.code === '42501') return null;
      throw error;
    }
    return leerCuadrillas(data);
  },

  async armarCuadrilla(empresaId, tecnicos, fecha) {
    const sb = await clienteServidor();
    const { error } = await sb.rpc('armar_cuadrilla', { p_empresa: empresaId, p_tecnicos: tecnicos, p_fecha: fecha });
    return error ? traducir(error) : { ok: true };
  },

  async sumarACuadrilla(cuadrillaId, tecnicos) {
    const sb = await clienteServidor();
    const { error } = await sb.rpc('sumar_a_cuadrilla', { p_cuadrilla: cuadrillaId, p_tecnicos: tecnicos });
    return error ? traducir(error) : { ok: true };
  },

  async sacarDeCuadrilla(integranteId) {
    const sb = await clienteServidor();
    const { error } = await sb.rpc('salir_de_cuadrilla', { p_integrante: integranteId });
    return error ? traducir(error) : { ok: true };
  },

  async terminarCuadrilla(cuadrillaId) {
    const sb = await clienteServidor();
    const { error } = await sb.rpc('terminar_cuadrilla', { p_cuadrilla: cuadrillaId });
    return error ? traducir(error) : { ok: true };
  },

  async cuadrillasEnVivo(empresaId) {
    const sb = await clienteServidor();
    const { data, error } = await sb.rpc('cuadrillas_en_vivo', { p_empresa: empresaId });
    if (error) {
      if (error.code === '42501') return null;
      throw error;
    }
    return leerEnVivo(data);
  },

  async informeDiarioDias(empresaId, usuarioId, desde, hasta) {
    const sb = await clienteServidor();
    const { data, error } = await sb.rpc('informe_diario_dias', { p_empresa: empresaId, p_usuario: usuarioId, p_desde: desde, p_hasta: hasta });
    if (error) {
      if (error.code === '42501') return [];
      throw error;
    }
    return leerDias(data);
  },
} satisfies Partial<Repositorio>;
