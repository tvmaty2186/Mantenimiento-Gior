import { leerMiVehiculo, type ControlVehiculo, type MiVehiculo } from '@gior/shared';
import { conCache, type ConCache } from './almacen';
import { fallo } from './datos';
import { supabase } from './supabase';

/** Vehículo asignado (ADR 156): el que lleva, lo pendiente, lo que le entregan y los demás. Sin señal, lo último guardado. */
export function miVehiculo(empresaId: string, usuarioId: string): Promise<ConCache<MiVehiculo>> {
  return conCache(`vehiculo.${empresaId}.${usuarioId}`, async () => {
    const { data, error } = await supabase.rpc('mi_vehiculo', { p_empresa: empresaId });
    if (error) fallo(error);
    return leerMiVehiculo(data);
  });
}

async function llamar(funcion: string, datos: Record<string, unknown>): Promise<void> {
  const { error } = await supabase.rpc(funcion, datos);
  if (error) fallo(error);
}

/** Desde acá queda a mi nombre: el que me entregan, uno libre o el que tenía otro. */
export const recibirVehiculo = (empresaId: string, vehiculoId: string, kilometros: number, c: ControlVehiculo, nota: string) =>
  llamar('recibir_vehiculo', {
    p_empresa: empresaId, p_vehiculo: vehiculoId, p_kilometros: kilometros, p_limpieza: c.limpieza, p_combustible: c.combustible,
    p_aceite: c.aceite, p_agua: c.agua, p_ruedas: c.ruedas, p_nota: nota.trim() || null,
  });
/** A un compañero (cambia cuando lo recibe) o, con null, queda libre. */
export const entregarVehiculo = (empresaId: string, vehiculoId: string, a: string | null) =>
  llamar('entregar_vehiculo', { p_empresa: empresaId, p_vehiculo: vehiculoId, p_a: a });
/** Lo cancela quien lo entrega o quien no lo quiere recibir. */
export const cancelarEntrega = (entregaId: string) => llamar('cancelar_entrega_vehiculo', { p_entrega: entregaId });
/** Lo que contesta el anterior sobre cómo lo recibió el otro. */
export const responderEntrega = (entregaId: string, conforme: boolean) => llamar('responder_entrega_vehiculo', { p_entrega: entregaId, p_conforme: conforme });
export const responderMulta = (multaId: string, eraYo: boolean) => llamar('responder_multa_vehiculo', { p_multa: multaId, p_era_yo: eraYo });
export const eventoHecho = (eventoId: string) => llamar('cerrar_evento_vehiculo', { p_evento: eventoId, p_hecho: true });
export const cargarKilometros = (empresaId: string, vehiculoId: string, kilometros: number) =>
  llamar('cargar_kilometros', { p_empresa: empresaId, p_vehiculo: vehiculoId, p_kilometros: kilometros });
