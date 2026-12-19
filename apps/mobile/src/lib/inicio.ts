import { conCache } from './almacen';
import { fallo } from './datos';
import { supabase } from './supabase';
import { RESUMEN_VACIO, type ResumenApp, type TurnoApp } from '@/utils/inicio';

/** Inicio de la app (ADR 121): permisos, cantidades pendientes, turnos y locales. Sin señal, lo último guardado. */

export const misPermisos = (empresaId: string) =>
  conCache(`permisos.${empresaId}`, async () => {
    const { data, error } = await supabase.rpc('mis_permisos', { p_empresa: empresaId });
    if (error) fallo(error);
    return ((data ?? []) as Array<{ permiso: string }>).map((p) => p.permiso);
  });

export const resumenApp = (empresaId: string) =>
  conCache(`resumen.${empresaId}`, async () => {
    const { data, error } = await supabase.rpc('resumen_app', { p_empresa: empresaId });
    if (error) fallo(error);
    return { ...RESUMEN_VACIO, ...((data ?? {}) as Partial<ResumenApp>) } as ResumenApp;
  });

export interface TurnoDia extends TurnoApp {
  fecha: string;
  nota: string | null;
}

export const misTurnos = (empresaId: string, desde: string, hasta: string) =>
  conCache(`turnos.${empresaId}.${desde}`, async () => {
    const { data, error } = await supabase.rpc('mis_turnos', { p_empresa: empresaId, p_desde: desde, p_hasta: hasta });
    if (error) fallo(error);
    return (data ?? []) as TurnoDia[];
  });

export interface LocalMio {
  id: string;
  nombre: string;
  marca: string | null;
  direccion: string | null;
  localidad: string | null;
  telefono: string | null;
  horario: string | null;
  lat: number | null;
  lng: number | null;
  ot_abiertas: number;
}

export const misLocales = (empresaId: string) =>
  conCache(`locales.${empresaId}`, async () => {
    const { data, error } = await supabase.rpc('mis_locales', { p_empresa: empresaId });
    if (error) fallo(error);
    return (data ?? []) as LocalMio[];
  });
