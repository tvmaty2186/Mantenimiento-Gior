import { useEffect } from 'react';
import { AppState } from 'react-native';
import * as Location from 'expo-location';
import type { ConfigSeguimiento } from '@gior/shared';
import { configSeguimiento, enviarPosicion } from './datos';
import { conCache } from './almacen';
import type { Posicion } from './ubicacion';
import { esSinConexion } from '@/utils/errores';
import { aPosicion } from './ubicacion';
import { debeEnviar, intervaloMs, type UltimaEnviada } from '@/utils/seguimiento';

const RELEER_CONFIG_MS = 30 * 60_000;
/** Posiciones tomadas sin señal (ADR 062): se mandan después con su hora; como mucho las últimas 300. */
const MAX_GUARDADAS = 300;
type Guardada = { p: Posicion; en: string };
const claveGuardadas = (empresaId: string) => `gior.posiciones.${empresaId}`;

function leerGuardadas(empresaId: string): Guardada[] {
  try {
    return JSON.parse(localStorage.getItem(claveGuardadas(empresaId)) ?? '[]') as Guardada[];
  } catch {
    return [];
  }
}

const escribirGuardadas = (empresaId: string, lista: Guardada[]) =>
  localStorage.setItem(claveGuardadas(empresaId), JSON.stringify(lista.slice(-MAX_GUARDADAS)));

/** Manda las guardadas en orden; se corta si sigue sin señal. */
async function mandarGuardadas(empresaId: string) {
  let lista = leerGuardadas(empresaId);
  while (lista.length) {
    try {
      await enviarPosicion(empresaId, lista[0].p, new Date(lista[0].en));
    } catch (e) {
      if (esSinConexion(e)) return;
      // La base no la quiere (por ejemplo, muy vieja): se descarta.
    }
    lista = lista.slice(1);
    escribirGuardadas(empresaId, lista);
  }
}

/**
 * Manda la posición del técnico cada 2 minutos (o lo que diga la empresa) mientras la app está abierta y en el
 * horario de seguimiento (ADR 047, 056 y 060). No pide permiso por su cuenta: usa el que se dio al iniciar una OT o
 * al tomar una ubicación. Los errores se ignoran: el próximo turno vuelve a probar.
 */
export function useSeguimiento(empresaId: string | null) {
  useEffect(() => {
    if (!empresaId) return;
    let config: ConfigSeguimiento | null = null;
    let leidaEn = 0;
    let ultima: UltimaEnviada | null = null;
    let temporizador: ReturnType<typeof setTimeout> | null = null;
    let vivo = true;

    async function turno() {
      try {
        if (AppState.currentState !== 'active') return;
        if (!config || Date.now() - leidaEn > RELEER_CONFIG_MS) {
          config = (await conCache(`seguimiento.${empresaId}`, () => configSeguimiento(empresaId!))).datos;
          leidaEn = Date.now();
        }
        if (!config?.activo) return;
        const permiso = await Location.getForegroundPermissionsAsync();
        if (!permiso.granted) return;
        const p = aPosicion(await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }));
        const ahora = new Date();
        if (!debeEnviar(config, ultima, p, ahora)) return;
        try {
          await mandarGuardadas(empresaId!);
          const r = await enviarPosicion(empresaId!, p, ahora);
          if (r.guardada) ultima = { lat: p.lat, lng: p.lng, registradaEn: ahora.toISOString() };
        } catch (e) {
          if (!esSinConexion(e)) throw e;
          escribirGuardadas(empresaId!, [...leerGuardadas(empresaId!), { p, en: ahora.toISOString() }]);
          ultima = { lat: p.lat, lng: p.lng, registradaEn: ahora.toISOString() };
        }
      } catch {
        // Sin señal o sin GPS: se prueba en el próximo turno.
      } finally {
        if (vivo) temporizador = setTimeout(turno, config ? intervaloMs(config) : 120_000);
      }
    }

    void turno();
    return () => {
      vivo = false;
      if (temporizador) clearTimeout(temporizador);
    };
  }, [empresaId]);
}
