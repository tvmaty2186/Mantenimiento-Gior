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
  /** Si el técnico se movió menos que esto desde la última posición guardada, no se guarda otra (ADR 056). */
  distanciaMinimaM: number;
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
  distanciaMinimaM: 50,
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

/** Lo propio de cada técnico para el seguimiento (ADR 152): el tilde de 24 horas y sus turnos publicados cercanos. */
export interface SeguimientoPropio {
  seguir24h: boolean;
  turnos: Array<{ fecha: string; inicio: string; fin: string; tipo: string }>;
}

/** Turnos en los que se sigue al técnico: trabajo y guardia activa (no franco, vacaciones, licencia ni guardia pasiva). */
export const TURNOS_CON_SEGUIMIENTO = ['trabajo', 'guardia_activa'];

/** "2026-12-23" en la hora de Argentina. */
function diaArgentina(fecha: Date): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: ZONA_HORARIA, year: 'numeric', month: '2-digit', day: '2-digit' }).format(fecha);
}
const diasEntre = (a: string, b: string) => Math.round((Date.parse(`${a}T00:00:00Z`) - Date.parse(`${b}T00:00:00Z`)) / 86_400_000);

/**
 * ¿Se sigue a este técnico en ese momento? (ADR 152) Con el seguimiento de la empresa apagado, no. Con el tilde de
 * 24 horas, siempre. Si tiene turnos publicados (de 7 días antes a 7 después, o uno corriendo), solo dentro de un
 * turno de trabajo o guardia activa. Si no tiene turnos, el horario de la empresa.
 * Igual que privado.en_horario_seguimiento(empresa, usuario, momento).
 */
export function enHorarioTecnico(config: ConfigSeguimiento, propio: SeguimientoPropio | null, fecha: Date): boolean {
  if (!config.activo) return false;
  if (!propio) return enHorarioSeguimiento(config, fecha);
  if (propio.seguir24h) return true;
  const t = fecha.getTime();
  const corre = (x: { inicio: string; fin: string }) => Date.parse(x.inicio) <= t && t < Date.parse(x.fin);
  if (propio.turnos.some((x) => TURNOS_CON_SEGUIMIENTO.includes(x.tipo) && corre(x))) return true;
  const dia = diaArgentina(fecha);
  if (propio.turnos.some((x) => Math.abs(diasEntre(x.fecha, dia)) <= 7 || corre(x))) return false;
  return enHorarioSeguimiento(config, fecha);
}

/** Lee lo que devuelve public.mi_seguimiento(). */
export function leerSeguimientoPropio(x: unknown): SeguimientoPropio {
  const r = (x ?? {}) as Record<string, unknown>;
  const turnos = Array.isArray(r.turnos) ? (r.turnos as Array<Record<string, unknown>>) : [];
  return {
    seguir24h: r.seguir_24h === true,
    turnos: turnos.map((t) => ({ fecha: String(t.fecha ?? ''), inicio: String(t.inicio ?? ''), fin: String(t.fin ?? ''), tipo: String(t.tipo ?? '') })),
  };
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

/**
 * Seguimiento sin repetir el mismo lugar (ADR 056). Si el técnico está quieto (a menos de `distanciaMinimaM` de la
 * última posición guardada) no se guarda otra, salvo una cada MINUTOS_SIGUE_AHI para saber que el celular sigue
 * andando. Misma regla que public.registrar_ubicacion() en la base.
 */
export const MINUTOS_SIGUE_AHI = 30;

export function mismoLugar(
  ultima: { lat: number; lng: number; registradaEn: string } | null,
  nueva: { lat: number; lng: number },
  distanciaMinimaM: number,
  ahora: Date,
): boolean {
  if (!ultima) return false;
  const minutos = (ahora.getTime() - new Date(ultima.registradaEn).getTime()) / 60_000;
  if (minutos >= MINUTOS_SIGUE_AHI || minutos < 0) return false;
  return distanciaMetros(ultima.lat, ultima.lng, nueva.lat, nueva.lng) < distanciaMinimaM;
}
