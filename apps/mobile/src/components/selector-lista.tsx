import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { textos } from '@gior/ui/textos';
import { Campo } from './campo';
import { Opcion } from './formulario/grupo';
import { HojaInferior } from './hoja-inferior';
import { Text } from '@/components/texto';
import { filtrarOpciones } from '@/utils/opciones';
import { ALTO_TACTIL, colores, espacio, letra } from '@/theme';

export interface OpcionLista {
  id: string;
  texto: string;
}

/**
 * Lista desplegable de la app (ADR 189 y 202): un campo con lo elegido que abre las opciones en una hoja de abajo,
 * con Buscar arriba (toda lista desplegable tiene buscador). `visibles` permite otro criterio para lo que se muestra
 * (por ejemplo, primero los locales a cargo); si no, se busca en todas las opciones.
 */
export function SelectorLista({
  etiqueta, textoElegido, valor, opciones, alCambiar, visibles, ayuda, error, opcional = false,
}: {
  etiqueta: string;
  textoElegido: string | null;
  valor: string | null;
  opciones: OpcionLista[];
  alCambiar: (id: string) => void;
  visibles?: (buscado: string) => OpcionLista[];
  ayuda?: string;
  error?: string;
  opcional?: boolean;
}) {
  const [abierta, setAbierta] = useState(false);
  const [buscado, setBuscado] = useState('');
  const lista = visibles ? visibles(buscado) : filtrarOpciones(opciones, buscado, valor);
  const cerrar = () => {
    setAbierta(false);
    setBuscado('');
  };
  return (
    <View style={estilos.campo}>
      <Text style={estilos.etiqueta}>
        {etiqueta}
        {opcional ? <Text style={estilos.opcional}> (opcional)</Text> : null}
      </Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${etiqueta}: ${textoElegido || textos.tecnicos.elegir}`}
        onPress={() => setAbierta(true)}
        style={({ pressed }) => [estilos.caja, error ? estilos.cajaError : null, pressed && { backgroundColor: colores.marcaSuave }]}
      >
        <Text numberOfLines={2} style={[estilos.texto, !textoElegido && { color: colores.texto2 }]}>
          {textoElegido || textos.tecnicos.elegir}
        </Text>
        <Ionicons name="chevron-down" size={22} color={colores.texto} />
      </Pressable>
      {ayuda ? <Text style={estilos.nota}>{ayuda}</Text> : null}
      {error ? <Text accessibilityRole="alert" style={estilos.error}>{error}</Text> : null}
      <HojaInferior visible={abierta} titulo={etiqueta} alCerrar={cerrar}>
        <Campo etiqueta={textos.etiquetas.buscar} value={buscado} onChangeText={setBuscado} autoCorrect={false} />
        {lista.map((o) => (
          <Opcion
            key={o.id}
            tipo="radio"
            marcada={valor === o.id}
            onPress={() => {
              alCambiar(o.id);
              cerrar();
            }}
          >
            {o.texto}
          </Opcion>
        ))}
        {lista.length === 0 ? <Text style={estilos.nota}>{textos.mensajes.sinOpciones}</Text> : null}
      </HojaInferior>
    </View>
  );
}

const estilos = StyleSheet.create({
  campo: { gap: espacio.s },
  etiqueta: { fontSize: letra.base, fontWeight: '600', color: colores.texto },
  opcional: { fontWeight: '400', color: colores.texto2 },
  caja: {
    minHeight: ALTO_TACTIL,
    flexDirection: 'row',
    alignItems: 'center',
    gap: espacio.s,
    paddingLeft: espacio.l,
    paddingRight: espacio.m,
    paddingVertical: espacio.s,
    borderWidth: 1,
    borderColor: colores.bordeCampo,
    borderRadius: 8,
    backgroundColor: colores.fondo,
  },
  cajaError: { borderColor: colores.peligro, borderWidth: 2 },
  texto: { flex: 1, fontSize: letra.base, color: colores.texto },
  nota: { fontSize: letra.chica, color: colores.texto2 },
  error: { fontSize: letra.chica, color: colores.peligro, fontWeight: '600' },
});
