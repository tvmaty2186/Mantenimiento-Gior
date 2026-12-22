import { enHorarioTecnico, mismoLugar, type ConfigSeguimiento, type SeguimientoPropio } from '@gior/shared';

export interface UltimaEnviada {
  lat: number;
  lng: number;
  registradaEn: string;
}

/**
 * ¿Hay que mandar esta posición? (ADR 060) Solo en el horario de seguimiento del técnico (sus turnos, las 24 horas o el
 * de la empresa, ADR 152) y si no es el
 * "mismo lugar" que la última guardada (misma regla que la base, ADR 056): así no se gastan datos ni batería
 * en algo que la base no va a guardar.
 */
export function debeEnviar(
  config: ConfigSeguimiento | null,
  ultima: UltimaEnviada | null,
  nueva: { lat: number; lng: number },
  ahora: Date,
  propio: SeguimientoPropio | null = null,
): boolean {
  if (!config || !enHorarioTecnico(config, propio, ahora)) return false;
  return !mismoLugar(ultima, nueva, config.distanciaMinimaM, ahora);
}

/** Cada cuánto se toma la posición: lo que diga la empresa, entre 30 segundos y 2 minutos. */
export const intervaloMs = (config: ConfigSeguimiento) => Math.min(Math.max(config.intervaloSeg, 30), 120) * 1000;
