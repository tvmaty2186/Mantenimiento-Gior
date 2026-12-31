import { createContext, useContext, type ComponentProps } from 'react';
// eslint-disable-next-line no-restricted-imports -- acá se arma el texto con la letra propia.
import { StyleSheet, Text as TextoNativo, TextInput as EntradaNativa } from 'react-native';
import { letraLista } from '@/lib/letra';
import { familiaPara } from '@/utils/letra';

const Adentro = createContext(false);

function conLetra(estilo: ComponentProps<typeof TextoNativo>['style'], adentro: boolean) {
  if (!letraLista()) return estilo;
  const plano = StyleSheet.flatten(estilo) ?? {};
  const fontFamily = familiaPara(plano.fontWeight, adentro);
  return fontFamily ? { ...plano, fontFamily, fontWeight: 'normal' as const } : plano;
}

/** Texto con la letra del sistema (Atkinson, ADR 194). Se usa igual que el de React Native. */
export function Text({ style, ...resto }: ComponentProps<typeof TextoNativo>) {
  const adentro = useContext(Adentro);
  const texto = <TextoNativo {...resto} style={conLetra(style, adentro)} />;
  return adentro ? texto : <Adentro.Provider value>{texto}</Adentro.Provider>;
}

/** Campo para escribir con la misma letra. */
export function TextInput({ style, ...resto }: ComponentProps<typeof EntradaNativa>) {
  return <EntradaNativa {...resto} style={conLetra(style, false)} />;
}
