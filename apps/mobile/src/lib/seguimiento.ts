import { useCallback, useEffect, useState } from 'react';
import { AppState, Linking, Platform } from 'react-native';
import * as Location from 'expo-location';
import { textos } from '@gior/ui/textos';
import type { ConfigSeguimiento, SeguimientoPropio } from '@gior/shared';
import { configSeguimiento, enviarPosicion, miSeguimiento } from './datos';
import { conCache, leer } from './almacen';
import type { Posicion } from './ubicacion';
import { esSinConexion } from '@/utils/errores';
import { aPosicion } from './ubicacion';
import { responderPedidosUbicacion } from './pedidos-ubicacion';
import { debeEnviar, intervaloMs, type UltimaEnviada } from '@/utils/seguimiento';

/** Tarea de Android/iOS que recibe la ubicación con la app cerrada (ADR 090). Se define en `tarea-ubicacion.ts`. */
export const TAREA_UBICACION = 'gior-ubicacion';
/** Empresa que se sigue: la tarea de fondo la lee de acá (corre sin pantallas ni sesión en memoria). */
export const CLAVE_EMPRESA = 'gior.seguimiento.empresa';
const CLAVE_INTERVALO = 'gior.seguimiento.intervalo';
const claveUltima = (empresaId: string) => `gior.seguimiento.ultima.${empresaId}`;
const claveLeida = (empresaId: string) => `gior.seguimiento.leida.${empresaId}`;

const RELEER_CONFIG_MS = 30 * 60_000;
/** Posiciones tomadas sin señal (ADR 062): se mandan después con su hora; como mucho las últimas 300. */
const MAX_GUARDADAS = 300;
type Guardada = { p: Posicion; en: string };
const claveGuardadas = (empresaId: string) => `gior.posiciones.${empresaId}`;

function leerJson<T>(clave: string, siNo: T): T {
  try {
    const v = localStorage.getItem(clave);
    return v ? (JSON.parse(v) as T) : siNo;
  } catch {
    return siNo;
  }
}

const leerGuardadas = (empresaId: string) => leerJson<Guardada[]>(claveGuardadas(empresaId), []);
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

/** Configuración de la empresa: se relee cada 30 minutos; sin señal, la última guardada. */
async function leerConfig(empresaId: string): Promise<ConfigSeguimiento | null> {
  const leida = Number(localStorage.getItem(claveLeida(empresaId))) || 0;
  const guardada = leer<ConfigSeguimiento | null>(`seguimiento.${empresaId}`);
  if (guardada && Date.now() - leida < RELEER_CONFIG_MS) return guardada.datos;
  const r = await conCache(`seguimiento.${empresaId}`, () => configSeguimiento(empresaId));
  if (!r.guardadoEn) localStorage.setItem(claveLeida(empresaId), String(Date.now()));
  return r.datos;
}

/**
 * Lo propio del técnico (ADR 152): el tilde de 24 horas y sus turnos publicados cercanos. Se relee junto con la
 * configuración; sin señal, lo último guardado. Si nunca se pudo leer, null: vale el horario de la empresa.
 */
async function leerPropio(empresaId: string): Promise<SeguimientoPropio | null> {
  const clave = `seguimiento.propio.${empresaId}`;
  const leida = Number(localStorage.getItem(`${claveLeida(empresaId)}.propio`)) || 0;
  const guardada = leer<SeguimientoPropio>(clave);
  if (guardada && Date.now() - leida < RELEER_CONFIG_MS) return guardada.datos;
  try {
    const r = await conCache(clave, () => miSeguimiento(empresaId));
    if (!r.guardadoEn) localStorage.setItem(`${claveLeida(empresaId)}.propio`, String(Date.now()));
    return r.datos;
  } catch {
    return guardada?.datos ?? null;
  }
}

/**
 * Manda una posición si corresponde (horario y "no es el mismo lugar", ADR 056 y 060). Sin señal la guarda para
 * después (ADR 062). La usan la tarea de fondo y el turno con la app abierta.
 */
export async function procesarPosicion(empresaId: string, p: Posicion, ahora: Date) {
  const config = await leerConfig(empresaId);
  if (!config?.activo) return;
  const propio = await leerPropio(empresaId);
  const ultima = leerJson<UltimaEnviada | null>(claveUltima(empresaId), null);
  if (!debeEnviar(config, ultima, p, ahora, propio)) return;
  const nueva: UltimaEnviada = { lat: p.lat, lng: p.lng, registradaEn: ahora.toISOString() };
  try {
    await mandarGuardadas(empresaId);
    const r = await enviarPosicion(empresaId, p, ahora);
    if (r.guardada) localStorage.setItem(claveUltima(empresaId), JSON.stringify(nueva));
  } catch (e) {
    if (!esSinConexion(e)) throw e;
    escribirGuardadas(empresaId, [...leerGuardadas(empresaId), { p, en: ahora.toISOString() }]);
    localStorage.setItem(claveUltima(empresaId), JSON.stringify(nueva));
  }
}

const conFondo = Platform.OS === 'android' || Platform.OS === 'ios';

async function fondoIniciado() {
  return conFondo ? Location.hasStartedLocationUpdatesAsync(TAREA_UBICACION).catch(() => false) : false;
}

/** Corta el envío con la app cerrada (al salir, o si la empresa apagó el seguimiento). */
export async function detenerFondo() {
  if (await fondoIniciado()) await Location.stopLocationUpdatesAsync(TAREA_UBICACION).catch(() => undefined);
  localStorage.removeItem(CLAVE_INTERVALO);
}

/**
 * Prende el envío con la app cerrada (ADR 090): el sistema despierta la tarea cada 2 minutos (o lo que diga la
 * empresa) con un aviso fijo en la barra, como piden Android e iOS. Necesita el permiso "Todo el tiempo".
 * Devuelve si quedó andando.
 */
async function iniciarFondo(config: ConfigSeguimiento): Promise<boolean> {
  if (!conFondo) return false;
  const [primerPlano, fondo] = await Promise.all([Location.getForegroundPermissionsAsync(), Location.getBackgroundPermissionsAsync()]);
  if (!primerPlano.granted || !fondo.granted) return false;
  const intervalo = intervaloMs(config);
  if ((await fondoIniciado()) && localStorage.getItem(CLAVE_INTERVALO) === String(intervalo)) return true;
  await Location.startLocationUpdatesAsync(TAREA_UBICACION, {
    accuracy: Location.Accuracy.Balanced,
    timeInterval: intervalo,
    distanceInterval: 0,
    deferredUpdatesInterval: intervalo,
    pausesUpdatesAutomatically: false,
    activityType: Location.ActivityType.AutomotiveNavigation,
    showsBackgroundLocationIndicator: false,
    foregroundService: {
      notificationTitle: textos.mensajes.ubicacionEnFondoTitulo,
      notificationBody: textos.mensajes.ubicacionEnFondo,
      notificationColor: '#714b67',
      killServiceOnDestroy: false,
    },
  });
  localStorage.setItem(CLAVE_INTERVALO, String(intervalo));
  return true;
}

/**
 * Manda la posición del técnico cada 2 minutos (o lo que diga la empresa) en el horario de seguimiento
 * (ADR 047, 056, 060 y 090). Con el permiso "Todo el tiempo" lo hace la tarea de fondo, aunque la app esté cerrada;
 * sin ese permiso, solo mientras la app está abierta. Los errores se ignoran: el próximo turno vuelve a probar.
 */
export function useSeguimiento(empresaId: string | null) {
  useEffect(() => {
    if (!empresaId) {
      // Sin sesión (tocó Salir): no se manda nada más.
      localStorage.removeItem(CLAVE_EMPRESA);
      void detenerFondo();
      return;
    }
    localStorage.setItem(CLAVE_EMPRESA, empresaId);
    let temporizador: ReturnType<typeof setTimeout> | null = null;
    let vivo = true;
    let espera = 120_000;

    async function turno() {
      try {
        const config = await leerConfig(empresaId!);
        if (!config?.activo) {
          await detenerFondo();
          return;
        }
        espera = intervaloMs(config);
        if (AppState.currentState === 'active') await responderPedidosUbicacion(empresaId!);
        if (await iniciarFondo(config)) return; // La tarea de fondo se encarga.
        if (AppState.currentState !== 'active') return;
        const permiso = await Location.getForegroundPermissionsAsync();
        if (!permiso.granted) return;
        const p = aPosicion(await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }));
        await procesarPosicion(empresaId!, p, new Date());
      } catch {
        // Sin señal o sin GPS: se prueba en el próximo turno.
      } finally {
        if (vivo) temporizador = setTimeout(turno, espera);
      }
    }

    void turno();
    return () => {
      vivo = false;
      if (temporizador) clearTimeout(temporizador);
    };
  }, [empresaId]);
}

/**
 * ¿Falta el permiso "Todo el tiempo"? (ADR 090). Solo si la empresa sigue a los técnicos. `pedir` muestra los
 * carteles del sistema (o abre los ajustes de la app si ya los rechazó) y, si lo da, prende el envío de fondo.
 */
export function usePermisoUbicacionSiempre(empresaId: string | null) {
  const [falta, setFalta] = useState(false);

  const revisar = useCallback(async () => {
    if (!empresaId || !conFondo) return setFalta(false);
    try {
      const config = await leerConfig(empresaId);
      const fondo = await Location.getBackgroundPermissionsAsync();
      setFalta(!!config?.activo && !fondo.granted);
    } catch {
      setFalta(false);
    }
  }, [empresaId]);

  useEffect(() => {
    void revisar();
    // Al volver de los ajustes del celular se revisa de nuevo.
    const s = AppState.addEventListener('change', (e) => e === 'active' && void revisar());
    return () => s.remove();
  }, [revisar]);

  const pedir = useCallback(async () => {
    if (!empresaId) return;
    const primerPlano = await Location.requestForegroundPermissionsAsync();
    if (!primerPlano.granted) {
      if (!primerPlano.canAskAgain) await Linking.openSettings();
      return;
    }
    const fondo = await Location.requestBackgroundPermissionsAsync();
    if (!fondo.granted) {
      if (!fondo.canAskAgain) await Linking.openSettings();
      return;
    }
    const config = await leerConfig(empresaId).catch(() => null);
    if (config?.activo) await iniciarFondo(config).catch(() => false);
    await revisar();
  }, [empresaId, revisar]);

  return { falta, pedir };
}
