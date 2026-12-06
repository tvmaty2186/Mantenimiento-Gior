import { useEffect } from 'react';
import { AppState } from 'react-native';
import * as Location from 'expo-location';
import type { ConfigSeguimiento } from '@gior/shared';
import { configSeguimiento, enviarPosicion } from './datos';
import { aPosicion } from './ubicacion';
import { debeEnviar, intervaloMs, type UltimaEnviada } from '@/utils/seguimiento';

const RELEER_CONFIG_MS = 30 * 60_000;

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
          config = await configSeguimiento(empresaId!);
          leidaEn = Date.now();
        }
        if (!config?.activo) return;
        const permiso = await Location.getForegroundPermissionsAsync();
        if (!permiso.granted) return;
        const p = aPosicion(await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }));
        const ahora = new Date();
        if (!debeEnviar(config, ultima, p, ahora)) return;
        const r = await enviarPosicion(empresaId!, p, ahora);
        if (r.guardada) ultima = { lat: p.lat, lng: p.lng, registradaEn: ahora.toISOString() };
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
