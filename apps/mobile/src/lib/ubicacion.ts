import * as Location from 'expo-location';
import { textos } from '@gior/ui/textos';

/** Posición del celular en un momento (ADR 060). */
export interface Posicion {
  lat: number;
  lng: number;
  precisionM: number | null;
  /** Android avisa si la ubicación es simulada: se manda igual, la base la marca. */
  simulada: boolean;
}

/** Cuánto se espera al GPS antes de usar la última posición conocida (si es reciente). */
const ESPERA_MS = 15_000;
const VIEJA_MS = 2 * 60_000;

/**
 * Pide permiso y toma la posición actual. Si el GPS tarda, usa la última conocida de hace menos de 2 minutos.
 * Tira un error con un texto para el técnico si no hay permiso o no se pudo ubicar.
 */
export async function posicionActual(): Promise<Posicion> {
  const permiso = await Location.requestForegroundPermissionsAsync();
  if (!permiso.granted) throw new Error(textos.mensajes.sinPermisoGps);
  const activo = await Location.hasServicesEnabledAsync();
  if (!activo) throw new Error(textos.mensajes.gpsApagado);
  // Si el GPS falla, se prueba con la última posición; el técnico nunca ve el error crudo (en inglés) del celular.
  const actual = Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High }).catch(() => null);
  const tiempo = new Promise<null>((r) => setTimeout(() => r(null), ESPERA_MS));
  let r = await Promise.race([actual, tiempo]);
  if (!r) {
    const ultima = await Location.getLastKnownPositionAsync({ maxAge: VIEJA_MS }).catch(() => null);
    if (!ultima) throw new Error(textos.mensajes.sinUbicacion);
    r = ultima;
  }
  return aPosicion(r);
}

export function aPosicion(r: Location.LocationObject): Posicion {
  return {
    lat: Number(r.coords.latitude.toFixed(6)),
    lng: Number(r.coords.longitude.toFixed(6)),
    precisionM: r.coords.accuracy != null ? Math.round(r.coords.accuracy) : null,
    simulada: r.mocked === true,
  };
}
