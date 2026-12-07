import { useEffect, useSyncExternalStore } from 'react';
import { AppState, Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import { supabase } from './supabase';
import { fallo } from './datos';

/** Aviso de la bandeja del técnico (tabla notificaciones, ADR 066). */
export interface AvisoApp {
  id: string;
  titulo: string;
  cuerpo: string | null;
  entidad: string | null;
  entidad_id: string | null;
  enlace: string | null;
  creado_en: string;
  leida_en: string | null;
}

const COLUMNAS = 'id, titulo, cuerpo, entidad, entidad_id, enlace, creado_en, leida_en';

export async function misAvisos(empresaId: string): Promise<AvisoApp[]> {
  const { data, error } = await supabase
    .from('notificaciones')
    .select(COLUMNAS)
    .eq('empresa_id', empresaId)
    .order('creado_en', { ascending: false })
    .limit(100);
  if (error) fallo(error);
  return (data ?? []) as AvisoApp[];
}

export async function aviso(id: string): Promise<AvisoApp | null> {
  const { data, error } = await supabase.from('notificaciones').select(COLUMNAS).eq('id', id).maybeSingle();
  if (error) fallo(error);
  return (data as AvisoApp | null) ?? null;
}

async function contarSinLeer(empresaId: string): Promise<number> {
  const { count, error } = await supabase
    .from('notificaciones')
    .select('id', { count: 'exact', head: true })
    .eq('empresa_id', empresaId)
    .is('leida_en', null);
  if (error) fallo(error);
  return count ?? 0;
}

/** Confirma la lectura: la base guarda la hora del servidor y una constancia que no se puede borrar. */
export async function confirmarLectura(id: string): Promise<string> {
  const { data, error } = await supabase.rpc('confirmar_lectura_notificacion', { p_id: id, p_origen: 'app' });
  if (error) fallo(error);
  void actualizarSinLeer();
  return data as string;
}

// Cantidad de avisos sin leer, compartida por la campanita y las pantallas.
let sinLeer = 0;
let empresaActual: string | null = null;
const oyentes = new Set<() => void>();

export async function actualizarSinLeer() {
  if (!empresaActual) return;
  try {
    const n = await contarSinLeer(empresaActual);
    if (n !== sinLeer) {
      sinLeer = n;
      oyentes.forEach((o) => o());
    }
  } catch {
    // Sin señal: queda el último número conocido.
  }
}

export function useSinLeer(): number {
  return useSyncExternalStore(
    (o) => {
      oyentes.add(o);
      return () => oyentes.delete(o);
    },
    () => sinLeer,
  );
}

/** Mantiene al día la cantidad: al entrar, cada minuto, al volver a la app y al llegar un aviso. */
export function useAvisosSinLeer(empresaId: string | null) {
  useEffect(() => {
    empresaActual = empresaId;
    sinLeer = 0;
    oyentes.forEach((o) => o());
    if (!empresaId) return;
    void actualizarSinLeer();
    const reloj = setInterval(() => void actualizarSinLeer(), 60_000);
    const estado = AppState.addEventListener('change', (s) => {
      if (s === 'active') void actualizarSinLeer();
    });
    const llegada = Platform.OS === 'web' ? null : Notifications.addNotificationReceivedListener(() => void actualizarSinLeer());
    return () => {
      clearInterval(reloj);
      estado.remove();
      llegada?.remove();
    };
  }, [empresaId]);
}
