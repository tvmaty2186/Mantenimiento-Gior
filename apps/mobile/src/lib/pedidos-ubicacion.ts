import { Platform } from 'react-native';
import * as Location from 'expo-location';
import * as Notifications from 'expo-notifications';
import * as TaskManager from 'expo-task-manager';
import { supabase } from './supabase';
import { fallo } from './datos';
import { aPosicion, type Posicion } from './ubicacion';

/**
 * Ubicación en vivo (ADR 095): el panel pide la ubicación y la base manda un push de datos (sin texto). La app la
 * contesta sola: con la tarea de fondo de avisos (app cerrada), al recibir el aviso con la app abierta y, por si el
 * aviso no llega, en cada turno del seguimiento.
 */
export const TAREA_PEDIDO_UBICACION = 'gior-pedido-ubicacion';
/** Tipo de los datos del push que manda public.pedir_ubicacion(). */
export const TIPO_PEDIDO_UBICACION = 'ubicacion.pedido';
/** Igual que la base: se contestan los pedidos de los últimos 30 minutos. */
const VIGENCIA_MS = 30 * 60_000;
const ESPERA_GPS_MS = 20_000;

/** ¿Me pidieron la ubicación y todavía no contesté? */
async function hayPedidos(empresaId: string): Promise<boolean> {
  const { data } = await supabase.auth.getSession();
  const yo = data.session?.user.id;
  if (!yo) return false;
  const { count, error } = await supabase
    .from('pedidos_ubicacion')
    .select('id', { count: 'exact', head: true })
    .eq('empresa_id', empresaId)
    .eq('usuario_id', yo)
    .is('respondido_en', null)
    .gt('pedido_en', new Date(Date.now() - VIGENCIA_MS).toISOString());
  if (error) fallo(error);
  return (count ?? 0) > 0;
}

/** Posición de ahora sin pedir permisos (corre también con la app cerrada). */
async function posicionSinPreguntar(): Promise<Posicion | null> {
  const permiso = await Location.getForegroundPermissionsAsync();
  if (!permiso.granted) return null;
  const actual = Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High }).catch(() => null);
  const tiempo = new Promise<null>((r) => setTimeout(() => r(null), ESPERA_GPS_MS));
  const r = (await Promise.race([actual, tiempo])) ?? (await Location.getLastKnownPositionAsync({ maxAge: 5 * 60_000 }));
  return r ? aPosicion(r) : null;
}

/**
 * Si hay pedidos sin contestar, manda la posición (la que se pasa o la de ahora). Devuelve cuántos contestó.
 * Los errores se tragan: el próximo turno vuelve a probar.
 */
export async function responderPedidosUbicacion(empresaId: string, posicion?: Posicion, registradaEn?: Date): Promise<number> {
  try {
    if (!(await hayPedidos(empresaId))) return 0;
    const p = posicion ?? (await posicionSinPreguntar());
    if (!p) return 0;
    const { data, error } = await supabase.rpc('responder_pedidos_ubicacion', {
      p_empresa: empresaId,
      p_lat: p.lat,
      p_lng: p.lng,
      p_precision: p.precisionM,
      p_registrada_en: (registradaEn ?? new Date()).toISOString(),
      p_simulada: p.simulada,
    });
    if (error) fallo(error);
    return Number(data ?? 0);
  } catch {
    return 0;
  }
}

/** ¿Este push es un pedido de ubicación? */
export function esPedidoUbicacion(datos: unknown): boolean {
  return !!datos && typeof datos === 'object' && (datos as { tipo?: unknown }).tipo === TIPO_PEDIDO_UBICACION;
}

/** Deja que el sistema despierte la app con los pushes de datos (una vez por arranque). */
export async function registrarTareaPedidos() {
  if (Platform.OS === 'web') return;
  if (await TaskManager.isTaskRegisteredAsync(TAREA_PEDIDO_UBICACION).catch(() => false)) return;
  await Notifications.registerTaskAsync(TAREA_PEDIDO_UBICACION).catch(() => undefined);
}
