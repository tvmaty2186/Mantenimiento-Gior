/** Colores y medidas: los mismos valores que el panel (packages/ui/src/estilos.css, doc 11). */
export const colores = {
  fondo: '#ffffff',
  superficie: '#f3f4f6',
  texto: '#1f2328',
  texto2: '#4b5260',
  borde: '#d8dadd',
  bordeCampo: '#6b7280',
  foco: '#017e84',
  marca: '#714b67',
  sobreMarca: '#ffffff',
  marcaSuave: '#f4eef3',
  exito: '#15803d',
  exitoSuave: '#ecfdf3',
  alerta: '#a16207',
  alertaSuave: '#fef9e7',
  peligro: '#b91c1c',
  peligroSuave: '#fdecec',
  info: '#01656a',
  infoSuave: '#e6f4f4',
  neutro: '#4b5260',
  neutroSuave: '#eceef1',
  /** Trabajo nuevo, en los avisos (ADR 161). */
  azul: '#1d4ed8',
  apagado: '#e9ebee',
} as const;

export type Tono = 'neutro' | 'info' | 'exito' | 'alerta' | 'peligro';

export const TONOS: Record<Tono, { texto: string; fondo: string }> = {
  neutro: { texto: colores.neutro, fondo: colores.neutroSuave },
  info: { texto: colores.info, fondo: colores.infoSuave },
  exito: { texto: colores.exito, fondo: colores.exitoSuave },
  alerta: { texto: colores.alerta, fondo: colores.alertaSuave },
  peligro: { texto: colores.peligro, fondo: colores.peligroSuave },
};

/** Espacios (múltiplos de 4) y alto mínimo táctil (48, doc 11 §4.2). */
export const espacio = { s: 4, m: 8, l: 16, xl: 24 } as const;
export const ALTO_TACTIL = 48;
export const letra = { chica: 14, base: 16, grande: 20, titulo: 24 } as const;
