import { useCallback, useEffect, useRef, useState, type ComponentRef, type RefObject } from 'react';
import { Dimensions, Keyboard, Platform, ScrollView, TextInput, type NativeScrollEvent, type NativeSyntheticEvent } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { desplazamientoParaCampo, espacioPorTeclado } from '@/utils/teclado';

type Scroll = ComponentRef<typeof ScrollView>;

// Al pasar de un campo a otro con el teclado abierto, Android no siempre vuelve a avisar del teclado: el campo avisa.
const alEnfocarCampo = new Set<() => void>();
export function avisarCampoEnfocado() {
  alEnfocarCampo.forEach((f) => f());
}

/**
 * El teclado no tapa lo que se escribe (ADR 188). Android dibuja la app detrás del teclado y de las barras
 * (edge-to-edge): la pantalla no se achica sola. Devuelve cuánto lugar dejar abajo mientras está el teclado y,
 * al abrirse (o al pasar a otro campo), baja el desplazamiento lo justo para que el campo quede a la vista.
 */
export function useTeclado(refScroll?: RefObject<Scroll | null>) {
  const insets = useSafeAreaInsets();
  const [alto, setAlto] = useState(0);
  const arriba = useRef(0);
  const bordeTeclado = useRef<number | null>(null);

  const llevarAlCampo = useCallback(() => {
    const campo = TextInput.State.currentlyFocusedInput?.();
    const borde = bordeTeclado.current;
    if (!campo || borde === null || !refScroll?.current) return;
    // Después de que la pantalla dejó el lugar del teclado.
    setTimeout(() => {
      const lista = refScroll.current?.getNativeScrollRef();
      if (!lista) return;
      // Lo que se ve termina donde termina la lista: entre ella y el teclado puede haber un botón fijo.
      lista.measureInWindow((_lx, listaArriba, _la, listaAlto) => {
        const visible = Math.min(borde, listaArriba + listaAlto);
        campo.measureInWindow((_x, y, _ancho, h) => {
          const bajar = desplazamientoParaCampo(y, h, visible);
          if (bajar > 0) refScroll.current?.scrollTo({ y: arriba.current + bajar, animated: true });
        });
      });
    }, 100);
  }, [refScroll]);

  useEffect(() => {
    const mostrar = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const ocultar = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';
    const a = Keyboard.addListener(mostrar, (e) => {
      const altoVentana = Dimensions.get('window').height;
      const desde = e.endCoordinates.screenY > 0 ? e.endCoordinates.screenY : altoVentana - e.endCoordinates.height;
      bordeTeclado.current = desde;
      setAlto(e.endCoordinates.height);
      llevarAlCampo();
    });
    const b = Keyboard.addListener(ocultar, () => {
      bordeTeclado.current = null;
      setAlto(0);
    });
    alEnfocarCampo.add(llevarAlCampo);
    return () => {
      a.remove();
      b.remove();
      alEnfocarCampo.delete(llevarAlCampo);
    };
  }, [llevarAlCampo]);

  const alDesplazar = useCallback((e: NativeSyntheticEvent<NativeScrollEvent>) => {
    arriba.current = e.nativeEvent.contentOffset.y;
  }, []);

  return {
    /** Lugar extra abajo mientras está el teclado (además del área segura, que ya se reserva aparte). */
    espacio: Platform.OS === 'web' ? 0 : espacioPorTeclado(alto, insets.bottom, Platform.OS === 'ios'),
    /** Para el `onScroll` del ScrollView: así se sabe cuánto bajar. */
    alDesplazar,
    insetAbajo: insets.bottom,
  };
}
