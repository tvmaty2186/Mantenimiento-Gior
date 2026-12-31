import { useEffect, useState } from 'react';
import * as Font from 'expo-font';
import { FAMILIA } from '@/utils/letra';

/** Atkinson Hyperlegible Next, la misma letra del panel (doc 11, ADR 194): un archivo por grosor. */
const ARCHIVOS = {
  [FAMILIA['400']]: require('@expo-google-fonts/atkinson-hyperlegible-next/400Regular/AtkinsonHyperlegibleNext_400Regular.ttf'),
  [FAMILIA['500']]: require('@expo-google-fonts/atkinson-hyperlegible-next/500Medium/AtkinsonHyperlegibleNext_500Medium.ttf'),
  [FAMILIA['600']]: require('@expo-google-fonts/atkinson-hyperlegible-next/600SemiBold/AtkinsonHyperlegibleNext_600SemiBold.ttf'),
  [FAMILIA['700']]: require('@expo-google-fonts/atkinson-hyperlegible-next/700Bold/AtkinsonHyperlegibleNext_700Bold.ttf'),
  [FAMILIA['800']]: require('@expo-google-fonts/atkinson-hyperlegible-next/800ExtraBold/AtkinsonHyperlegibleNext_800ExtraBold.ttf'),
};

let lista = false;
/** Si la letra no se pudo cargar, todo se ve con la del celular. */
export const letraLista = () => lista;

/** Espera la letra antes de mostrar la app. Nunca la traba: si falla o tarda más de 2 segundos, sigue con la del celular. */
export function useLetra(): boolean {
  const [seguir, setSeguir] = useState(lista);
  useEffect(() => {
    let vigente = true;
    const mostrar = () => {
      if (vigente) setSeguir(true);
    };
    const espera = setTimeout(mostrar, 2000);
    Font.loadAsync(ARCHIVOS).then(
      () => {
        lista = true;
        mostrar();
      },
      mostrar,
    );
    return () => {
      vigente = false;
      clearTimeout(espera);
    };
  }, []);
  return seguir;
}
