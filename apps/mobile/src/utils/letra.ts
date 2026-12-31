/** Una familia por grosor: en Android una letra propia no cambia sola de grosor con `fontWeight`. */
export const FAMILIA = {
  '400': 'Atkinson-400',
  '500': 'Atkinson-500',
  '600': 'Atkinson-600',
  '700': 'Atkinson-700',
  '800': 'Atkinson-800',
} as const;

/**
 * La familia para un grosor. `adentro`: texto dentro de otro texto; sin grosor propio hereda el de afuera (null).
 */
export function familiaPara(grosor: unknown, adentro: boolean): string | null {
  if (grosor === undefined || grosor === null) return adentro ? null : FAMILIA['400'];
  const g = String(grosor);
  if (g === 'bold') return FAMILIA['700'];
  return g in FAMILIA ? FAMILIA[g as keyof typeof FAMILIA] : FAMILIA['400'];
}
