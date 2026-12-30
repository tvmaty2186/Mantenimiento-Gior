import 'expo-sqlite/localStorage/install';

/**
 * Colores y medidas: los mismos valores que el panel (packages/ui/src/estilos.css, doc 11).
 *
 * Modo sol (ADR 180): fondo blanco puro, texto negro, bordes negros y letra más grande, para leer al sol.
 * Se elige en el menú ⋮ y queda guardado en el celular; se lee acá, antes de armar cualquier estilo, y al
 * cambiarlo la app se vuelve a abrir sola (los estilos se arman una sola vez al abrir).
 */
export const CLAVE_MODO_SOL = 'gior.modoSol';

function leerModoSol(): boolean {
  try {
    return globalThis.localStorage?.getItem(CLAVE_MODO_SOL) === '1';
  } catch {
    return false;
  }
}

export const modoSol = leerModoSol();

const NORMAL = {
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
};

/** Alto contraste (7:1 o más en todo): sin grises claros, bordes negros y colores de estado más oscuros. */
const SOL: typeof NORMAL = {
  ...NORMAL,
  superficie: '#ffffff',
  texto: '#000000',
  texto2: '#000000',
  borde: '#000000',
  bordeCampo: '#000000',
  marca: '#4f2f47',
  marcaSuave: '#ffffff',
  exito: '#0b5a26',
  exitoSuave: '#ffffff',
  alerta: '#6b3f00',
  alertaSuave: '#fff7d6',
  peligro: '#8a1010',
  peligroSuave: '#ffffff',
  info: '#00474b',
  infoSuave: '#ffffff',
  neutro: '#000000',
  neutroSuave: '#ffffff',
  azul: '#1238a8',
  apagado: '#ffffff',
};

export const colores = modoSol ? SOL : NORMAL;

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
/** Acción principal de la pantalla en la app: 56, por el uso con guantes (doc 11 §4.1). */
export const ALTO_PRINCIPAL = 56;
/** Separación mínima entre botones en la app (doc 11 §4.1). */
export const SEPARACION_BOTONES = 12;
/** En modo sol no quedan textos de 14: lo secundario pasa a 16 y lo demás sube un poco. */
export const letra = modoSol ? ({ chica: 16, base: 18, grande: 22, titulo: 26 } as const) : ({ chica: 14, base: 16, grande: 20, titulo: 24 } as const);
/** Grosor de los bordes de tarjetas y cajas: 2 en modo sol. */
export const borde = modoSol ? 2 : 1;
