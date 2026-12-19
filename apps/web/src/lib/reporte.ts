import {
  AFECTA_VENTA,
  DESDE_CUANDO,
  FUNCIONA,
  HORARIO_ACCESO,
  PELIGROS,
  SINTOMAS,
  type AfectaVenta,
  type DesdeCuando,
  type Funciona,
  type HorarioAcceso,
  type Peligro,
  type Sintoma,
} from '@gior/shared';
import { textos } from '@gior/ui/textos';

/** Textos de cada opción del reporte guiado (ADR 131), sacados de `textos.reporte` (que es plano). */
const T = textos.reporte;
const mapa = <V extends string>(valores: readonly V[], prefijo: string) =>
  Object.fromEntries(valores.map((v) => [v, (T as Record<string, string>)[`${prefijo}_${v}`] ?? v])) as Record<V, string>;

export const TEXTO_SINTOMA: Record<Sintoma, string> = mapa(SINTOMAS, 'sintoma');
export const TEXTO_PELIGRO: Record<Peligro, string> = mapa(PELIGROS, 'peligro');
export const CONSEJO_PELIGRO: Record<Peligro, string> = mapa(PELIGROS, 'consejo');
export const TEXTO_FUNCIONA: Record<Funciona, string> = mapa(FUNCIONA, 'funciona');
export const TEXTO_AFECTA: Record<AfectaVenta, string> = mapa(AFECTA_VENTA, 'afecta');
export const TEXTO_DESDE: Record<DesdeCuando, string> = mapa(DESDE_CUANDO, 'desde');
export const TEXTO_HORARIO: Record<HorarioAcceso, string> = mapa(HORARIO_ACCESO, 'horario');
export const PASOS_REPORTE = [T.paso1, T.paso2, T.paso3, T.paso4, T.paso5] as const;
