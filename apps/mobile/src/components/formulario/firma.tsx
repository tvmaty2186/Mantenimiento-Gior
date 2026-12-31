import { useRef, useState, type ComponentRef } from 'react';
import { PanResponder, StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { captureRef } from 'react-native-view-shot';
import type { Adjunto } from '@gior/shared';
import { textos } from '@gior/ui/textos';
import { Text } from '@/components/texto';
import { Boton } from '@/components/boton';
import { subirAdjunto } from '@/lib/archivos';
import { guardarAdjuntoLocal } from '@/lib/cola';
import { colores, espacio, letra } from '@/theme';
import { esSinConexion, mensajeError } from '@/utils/errores';
import type { ContextoAdjuntos } from './index';

/** Firma con el dedo: se dibuja, se guarda como imagen PNG y se sube como archivo de la OT. */
export function Firma({
  valor,
  alCambiar,
  contexto,
  alError,
}: {
  valor: unknown;
  alCambiar: (v: Adjunto | undefined) => void;
  contexto: ContextoAdjuntos;
  alError: (m: string | null) => void;
}) {
  const firmada = !!valor && typeof valor === 'object' && 'adjunto_id' in (valor as object);
  const [trazos, setTrazos] = useState<string[]>([]);
  const [dibujando, setDibujando] = useState(false);
  const [subiendo, setSubiendo] = useState(false);
  const actual = useRef('');
  const lienzo = useRef<ComponentRef<typeof View>>(null);

  const panel = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: (e) => {
        const { locationX: x, locationY: y } = e.nativeEvent;
        actual.current = `M${x.toFixed(1)},${y.toFixed(1)}`;
        setTrazos((t) => [...t, actual.current]);
      },
      onPanResponderMove: (e) => {
        const { locationX: x, locationY: y } = e.nativeEvent;
        actual.current += ` L${x.toFixed(1)},${y.toFixed(1)}`;
        setTrazos((t) => [...t.slice(0, -1), actual.current]);
      },
    }),
  ).current;

  async function usar() {
    if (trazos.length === 0) {
      alError(textos.mensajes.firmaVacia);
      return;
    }
    setSubiendo(true);
    alError(null);
    try {
      const uri = await captureRef(lienzo as never, { format: 'png', quality: 1, result: 'tmpfile' });
      const nombre = `firma-${Date.now()}.png`;
      try {
        alCambiar(await subirAdjunto(contexto.empresaId, contexto.otId, uri, nombre));
      } catch (e) {
        // Sin señal (ADR 062): la firma queda en el celular y se sube al mandar el formulario.
        if (!esSinConexion(e)) throw e;
        alCambiar(guardarAdjuntoLocal(uri, nombre));
      }
      setDibujando(false);
      setTrazos([]);
    } catch (e) {
      alError(mensajeError(e));
    } finally {
      setSubiendo(false);
    }
  }

  if (!dibujando) {
    return (
      <View style={estilos.caja}>
        {firmada ? <Text style={estilos.ok}>✓ {textos.estados.firmada}</Text> : null}
        <Boton
          variante="secundario"
          onPress={() => {
            alCambiar(undefined);
            setDibujando(true);
          }}
        >
          {firmada ? textos.botones.volverAFirmar : textos.botones.firmarAca}
        </Boton>
      </View>
    );
  }
  return (
    <View style={estilos.caja}>
      <Text style={estilos.ayuda}>{textos.ayudas.firmaApp}</Text>
      <View ref={lienzo} collapsable={false} style={estilos.lienzo} {...panel.panHandlers}>
        <Svg width="100%" height="100%">
          {trazos.map((d, i) => (
            <Path key={i} d={d} stroke={colores.texto} strokeWidth={3} fill="none" strokeLinecap="round" strokeLinejoin="round" />
          ))}
        </Svg>
      </View>
      <Boton onPress={usar} cargando={subiendo}>
        {textos.botones.usarFirma}
      </Boton>
      <Boton variante="secundario" deshabilitado={subiendo} onPress={() => setTrazos([])}>
        {textos.botones.borrarFirma}
      </Boton>
    </View>
  );
}

const estilos = StyleSheet.create({
  caja: { gap: espacio.m },
  lienzo: { height: 200, borderWidth: 2, borderColor: colores.bordeCampo, borderRadius: 8, backgroundColor: '#ffffff' },
  ayuda: { fontSize: letra.chica, color: colores.texto2 },
  ok: { fontSize: letra.base, color: colores.exito, fontWeight: '700' },
});
