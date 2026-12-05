import type { Local, Sitio } from './datos/tipos';

/** Puntos de interés para el mapa: sitios de la gestión (con sus tipos) y locales con ubicación. */
export function puntosDeInteres(sitios: Sitio[], locales: Local[]) {
  return [
    ...sitios
      .filter((s) => s.activo)
      .map((s) => ({ id: s.id, nombre: s.nombre, lat: s.lat, lng: s.lng, radioM: s.radioM, clases: [...s.tipos] })),
    ...locales
      .filter((l) => l.activo && l.lat !== null && l.lng !== null)
      .map((l) => ({ id: l.id, nombre: l.nombre, lat: l.lat!, lng: l.lng!, radioM: l.radioM, clases: ['local' as const] })),
  ];
}
