import { useRef, useState } from 'react';
import { PanResponder, StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { LIENZO_FIRMA, trazosAPath, type Trazos } from '@gior/shared';
import { textos } from '@gior/ui/textos';
import { Boton } from '@/components/boton';
import { SEPARACION_BOTONES, colores } from '@/theme';
import { useDeshacer } from '@/components/deshacer';
import { sumarPunto } from '@/utils/entregas';

/**
 * Firma con el dedo guardada como trazos en el lienzo de 600 × 200 (ADR 023), la misma que pide la base para
 * las constancias de entrega (ADR 083). No sube imagen: los trazos viajan con la confirmación.
 */
export function FirmaTrazos({
  alCambiar,
  deshabilitado = false,
  inicial,
}: {
  alCambiar: (t: Trazos) => void;
  deshabilitado?: boolean;
  /** Lo ya firmado (por ejemplo, guardado en el celular). */
  inicial?: Trazos;
}) {
  const [trazos, setTrazos] = useState<Trazos>(inicial ?? []);
  const medida = useRef({ ancho: 1, alto: 1 });
  const actual = useRef<Trazos>(inicial ?? []);
  const [franja, ofrecer] = useDeshacer();
  const aviso = useRef(alCambiar);
  aviso.current = alCambiar;

  function poner(t: Trazos) {
    actual.current = t;
    setTrazos(t);
    aviso.current(t);
  }

  const panel = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: (e) => {
        const { locationX: x, locationY: y } = e.nativeEvent;
        poner(sumarPunto(actual.current, x, y, medida.current.ancho, medida.current.alto, true));
      },
      onPanResponderMove: (e) => {
        const { locationX: x, locationY: y } = e.nativeEvent;
        poner(sumarPunto(actual.current, x, y, medida.current.ancho, medida.current.alto, false));
      },
    }),
  ).current;

  return (
    <View style={estilos.caja}>
      <View
        accessibilityLabel={textos.etiquetas.firma}
        style={estilos.lienzo}
        onLayout={(e) => {
          medida.current = { ancho: e.nativeEvent.layout.width, alto: e.nativeEvent.layout.height };
        }}
        pointerEvents={deshabilitado ? 'none' : 'auto'}
        {...panel.panHandlers}
      >
        <Svg width="100%" height="100%" viewBox={`0 0 ${LIENZO_FIRMA.ancho} ${LIENZO_FIRMA.alto}`} preserveAspectRatio="none">
          <Path d={trazosAPath(trazos)} stroke={colores.texto} strokeWidth={4} fill="none" strokeLinecap="round" strokeLinejoin="round" />
        </Svg>
      </View>
      {franja}
      <Boton
        variante="secundario"
        deshabilitado={deshabilitado || trazos.length === 0}
        onPress={() => {
          // Sin diálogo, pero con 5 segundos para deshacer (ADR 180).
          const antes = actual.current;
          poner([]);
          ofrecer(textos.tecnicos.firmaBorrada, () => poner(antes));
        }}
      >
        {textos.botones.borrarFirma}
      </Boton>
    </View>
  );
}

const estilos = StyleSheet.create({
  caja: { gap: SEPARACION_BOTONES },
  lienzo: { height: 200, borderWidth: 2, borderColor: colores.bordeCampo, borderRadius: 8, backgroundColor: '#ffffff' },
});
