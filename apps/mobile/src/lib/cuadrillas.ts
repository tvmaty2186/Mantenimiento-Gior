import { leerMiCuadrilla, type EstadoMiCuadrilla } from '@gior/shared';
import { conCache, type ConCache } from './almacen';
import { fallo } from './datos';
import { supabase } from './supabase';

/** Con quién trabaja hoy y los días que vienen (ADR 154); sin señal, lo último guardado. */
export function miCuadrilla(empresaId: string, usuarioId: string): Promise<ConCache<EstadoMiCuadrilla>> {
  return conCache(`cuadrilla.v2.${empresaId}.${usuarioId}`, async () => {
    const { data, error } = await supabase.rpc('mi_cuadrilla', { p_empresa: empresaId });
    if (error) fallo(error);
    return leerMiCuadrilla(data);
  });
}

async function llamar(funcion: string, datos: Record<string, unknown>): Promise<void> {
  const { error } = await supabase.rpc(funcion, datos);
  if (error) fallo(error);
}

/** Pide armar la de hoy con esos compañeros: queda armada cuando confirma el primero. */
export const armarCuadrilla = (empresaId: string, companeros: string[]) => llamar('armar_cuadrilla', { p_empresa: empresaId, p_tecnicos: companeros });
export const sumarACuadrilla = (cuadrillaId: string, companeros: string[]) => llamar('sumar_a_cuadrilla', { p_cuadrilla: cuadrillaId, p_tecnicos: companeros });
/** Confirma o rechaza: la invitación propia o el pedido de quien quiere sumarse. */
export const responderCuadrilla = (integranteId: string, acepta: boolean) => llamar('responder_cuadrilla', { p_integrante: integranteId, p_acepta: acepta });
/** En qué vehículo salieron hoy (ADR 155): el de la cuadrilla o, si anda solo, el suyo. Con null, ninguno. */
export const elegirVehiculo = (empresaId: string, vehiculoId: string | null, para: { cuadrilla: string } | { usuario: string }) =>
  llamar('asignar_vehiculo', { p_empresa: empresaId, p_vehiculo: vehiculoId, ...('cuadrilla' in para ? { p_cuadrilla: para.cuadrilla } : { p_usuario: para.usuario }) });
export const salirDeCuadrilla = (integranteId: string) => llamar('salir_de_cuadrilla', { p_integrante: integranteId });
