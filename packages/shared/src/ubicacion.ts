/** Geolocalización: distancias, sitios de la gestión y horario de seguimiento (ADR 027). */

export const TIPOS_SITIO = ['oficina', 'taller', 'deposito', 'panol', 'otro'] as const;
export type TipoSitio = (typeof TIPOS_SITIO)[number];

/** Precisión máxima (m) para usar una posición en avisos de cercanía. Peor que esto, se guarda pero no avisa. */
export const PRECISION_MAXIMA_AVISO = 100;
/** Si ya se avisó que el técnico está cerca, no se vuelve a avisar antes de estas horas. */
export const HORAS_ENTRE_AVISOS = 4;

const RADIO_TIERRA_M = 6_371_008.8;
const rad = (g: number) => (g * Math.PI) / 180;

/** Distancia en metros entre dos puntos (fórmula del semiverseno). Igual que privado.distancia_m(). */
export function distanciaMetros(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const a =
    Math.sin(rad(lat2 - lat1) / 2) ** 2 + Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(rad(lng2 - lng1) / 2) ** 2;
  return 2 * RADIO_TIERRA_M * Math.asin(Math.min(1, Math.sqrt(a)));
}

export interface ConfigSeguimiento {
  activo: boolean;
  /** Cada cuántos segundos manda la posición el celular. */
  intervaloSeg: number;
  /** O cada cuántos metros recorridos, lo que pase primero. */
  distanciaM: number;
  /** Días de la semana: 1 = lunes … 7 = domingo. */
  dias: number[];
  /** HH:MM, hora de Argentina. */
  horaDesde: string;
  horaHasta: string;
}

export const CONFIG_SEGUIMIENTO_INICIAL: ConfigSeguimiento = {
  activo: false,
  intervaloSeg: 120,
  distanciaM: 100,
  dias: [1, 2, 3, 4, 5],
  horaDesde: '08:00',
  horaHasta: '18:00',
};

export const ZONA_HORARIA = 'America/Argentina/Buenos_Aires';

/** Día de la semana (1–7) y minutos desde medianoche en la hora de Argentina. */
function horaLocal(fecha: Date): { dia: number; minutos: number } {
  const partes = new Intl.DateTimeFormat('en-US', {
    timeZone: ZONA_HORARIA, weekday: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  }).formatToParts(fecha);
  const valor = (t: string) => partes.find((p) => p.type === t)?.value ?? '';
  const dia = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].indexOf(valor('weekday')) + 1;
  return { dia, minutos: Number(valor('hour')) * 60 + Number(valor('minute')) };
}

const aMinutos = (hhmm: string) => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3, 5));

/**
 * ¿Se puede seguir al técnico en ese momento? Solo con el seguimiento activo, en los días elegidos
 * y entre las horas indicadas (si "hasta" es menor que "desde", el horario cruza la medianoche).
 * Igual que privado.en_horario_seguimiento().
 */
export function enHorarioSeguimiento(config: ConfigSeguimiento, fecha: Date): boolean {
  if (!config.activo) return false;
  const { dia, minutos } = horaLocal(fecha);
  const desde = aMinutos(config.horaDesde);
  const hasta = aMinutos(config.horaHasta);
  if (desde === hasta) return config.dias.includes(dia);
  if (desde < hasta) return config.dias.includes(dia) && minutos >= desde && minutos < hasta;
  // Cruza la medianoche: la parte de después de las 0 h pertenece al turno del día anterior.
  if (minutos >= desde) return config.dias.includes(dia);
  const anterior = dia === 1 ? 7 : dia - 1;
  return minutos < hasta && config.dias.includes(anterior);
}

/** Un punto con nombre y radio (sitio de la gestión o local). */
export interface PuntoConRadio {
  id: string;
  nombre: string;
  lat: number;
  lng: number;
  radioM: number;
}

/** El punto más cercano y si la posición cae dentro de su radio. */
export function puntoMasCercano<T extends PuntoConRadio>(
  lat: number,
  lng: number,
  puntos: readonly T[],
): { punto: T; distanciaM: number; dentro: boolean } | null {
  let mejor: { punto: T; distanciaM: number; dentro: boolean } | null = null;
  for (const punto of puntos) {
    const distanciaM = distanciaMetros(lat, lng, punto.lat, punto.lng);
    if (!mejor || distanciaM < mejor.distanciaM) mejor = { punto, distanciaM, dentro: distanciaM <= punto.radioM };
  }
  return mejor;
}
