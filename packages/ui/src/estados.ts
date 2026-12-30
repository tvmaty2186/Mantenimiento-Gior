/**
 * Un solo criterio de colores de estado para el panel y el portal (ADR 182, doc 11 §3.3).
 * Cada estado se clasifica por lo que significa para quien lo mira, nunca por gusto:
 * - `urgente` → rojo: urgente, vencido, error, perdido, dañado o rechazado.
 * - `espera`  → amarillo: espera algo o falta algo (una firma, una confirmación, una respuesta, que lo retiren).
 * - `curso`   → azul: nuevo o en curso (alguien ya lo está haciendo o lo tiene).
 * - `listo`   → verde: terminado, resuelto, vigente o disponible.
 * - `info`    → gris: informativo, inactivo o cancelado.
 */
import type { TonoEstado } from './componentes/Insignia';

export type SentidoEstado = 'urgente' | 'espera' | 'curso' | 'listo' | 'info';

/** Tono de la insignia (y de los bloques de color) de cada sentido. */
export const TONO_DE_SENTIDO: Record<SentidoEstado, TonoEstado> = {
  urgente: 'peligro',
  espera: 'alerta',
  curso: 'info',
  listo: 'exito',
  info: 'neutro',
};

/** Clases de fondo y borde de un bloque o tarjeta de cada tono (turnos, agenda, avisos). */
export const BLOQUE_DE_TONO: Record<TonoEstado, string> = {
  peligro: 'border-l-peligro bg-peligro-suave',
  alerta: 'border-l-alerta bg-alerta-suave',
  info: 'border-l-info bg-info-suave',
  exito: 'border-l-exito bg-exito-suave',
  neutro: 'border-l-neutro bg-neutro-suave',
};

/** Círculo lleno (ícono en blanco) de cada tono: avisos y tarjetas con dibujo. */
export const CIRCULO_DE_TONO: Record<TonoEstado, string> = {
  peligro: 'bg-peligro text-fondo',
  alerta: 'bg-alerta text-fondo',
  info: 'bg-info text-fondo',
  exito: 'bg-exito text-fondo',
  neutro: 'bg-neutro text-fondo',
};

/** Estado listo para la insignia: `estado('espera', 'Por confirmar')`. */
export function estado(sentido: SentidoEstado, texto: string): { tono: TonoEstado; texto: string; sentido: SentidoEstado } {
  return { tono: TONO_DE_SENTIDO[sentido], texto, sentido };
}
