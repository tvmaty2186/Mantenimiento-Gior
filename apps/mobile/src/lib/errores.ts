import Constants from 'expo-constants';
import * as Device from 'expo-device';
import * as Updates from 'expo-updates';
import { Platform } from 'react-native';
import { armarReporte, crearFiltroErrores, type ReporteError } from '@gior/shared';
import { encolarError, textoVersionApp } from '@/utils/reporte-errores';
import { supabase } from './supabase';
import { configurada } from './config';

/**
 * Reporte de errores de la app (ADR 064): cada error sin atrapar se manda a la base (reportar_error) y de ahí
 * a GitHub para arreglarlo. Sin señal queda guardado en el celular y se manda después. Nunca rompe la app.
 */
const CLAVE = 'gior.errores.espera';
const filtro = crearFiltroErrores();
let empresaActual: string | null = null;

export const versionApp = () => textoVersionApp(Constants.expoConfig?.version, Updates.isEnabled ? Updates.updateId : null);

const dispositivo = () => `${Platform.OS} ${Platform.Version ?? ''} · ${Device.modelName ?? '?'}`.trim();

function enEspera(): ReporteError[] {
  try {
    return JSON.parse(localStorage.getItem(CLAVE) ?? '[]') as ReporteError[];
  } catch {
    return [];
  }
}

function guardarEspera(lista: ReporteError[]) {
  try {
    if (lista.length) localStorage.setItem(CLAVE, JSON.stringify(lista));
    else localStorage.removeItem(CLAVE);
  } catch {
    // Sin lugar para guardar: se pierde.
  }
}

async function mandar(r: ReporteError): Promise<boolean> {
  const { error } = await supabase.rpc('reportar_error', {
    p_origen: r.origen,
    p_mensaje: r.mensaje,
    p_pila: r.pila,
    p_ruta: r.ruta,
    p_version: r.version,
    p_dispositivo: r.dispositivo,
    p_empresa: r.empresaId,
    p_ocurrido_en: r.ocurridoEn,
  });
  return !error;
}

let enviando = false;

/** Manda los errores guardados sin señal. Se llama al abrir la app y después de cada error. */
export async function enviarErroresPendientes(): Promise<void> {
  if (enviando || !configurada) return;
  enviando = true;
  try {
    let lista = enEspera();
    while (lista.length) {
      if (!(await mandar(lista[0]!))) break;
      lista = lista.slice(1);
      guardarEspera(lista);
    }
  } catch {
    // Sin señal: queda para la próxima.
  } finally {
    enviando = false;
  }
}

/** Empresa elegida: se agrega al reporte para saber dónde pasó (la base la guarda solo si sos miembro). */
export function empresaParaErrores(id: string | null) {
  empresaActual = id;
}

export function reportarError(e: unknown, ruta: string | null = null): void {
  try {
    const r = armarReporte('app', e, { ruta, version: versionApp(), dispositivo: dispositivo(), empresaId: empresaActual });
    if (!filtro(r)) return;
    guardarEspera(encolarError(enEspera(), r));
    void enviarErroresPendientes();
  } catch {
    // Reportar nunca puede romper la app.
  }
}

let instalado = false;

/** Atrapa los errores que ninguna pantalla atrapó (y deja seguir al manejador de React Native). */
export function instalarReporteErrores(): void {
  if (instalado) return;
  instalado = true;
  const global = globalThis as {
    ErrorUtils?: {
      getGlobalHandler: () => (e: unknown, fatal?: boolean) => void;
      setGlobalHandler: (f: (e: unknown, fatal?: boolean) => void) => void;
    };
  };
  const eu = global.ErrorUtils;
  if (eu) {
    const anterior = eu.getGlobalHandler();
    eu.setGlobalHandler((e, fatal) => {
      reportarError(e, fatal ? 'fatal' : null);
      anterior(e, fatal);
    });
  }
  void enviarErroresPendientes();
}
