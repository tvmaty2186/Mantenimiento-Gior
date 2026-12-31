import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { nombreUnidad, opcionesUnidad } from '@gior/shared';
import { textos } from '@gior/ui/textos';
import { Campo } from './campo';
import { Opcion } from './formulario/grupo';
import { HojaInferior } from './hoja-inferior';
import { Text } from '@/components/texto';
import { filtrarOpciones } from '@/utils/opciones';
import { ALTO_TACTIL, colores, espacio, letra } from '@/theme';

/**
 * Unidad como lista desplegable (ADR 189): un campo con la elegida que abre todas las unidades en una hoja de abajo,
 * con Buscar arriba (toda lista desplegable tiene buscador). La hoja se desplaza, queda arriba de los botones de
 * Android y tapa la hoja de atrás con sus botones, así nada se encima. Se guarda el código corto ("kg").
 */
export function SelectorUnidad({ valor, alCambiar, etiqueta = textos.etiquetas.unidad }: { valor: string; alCambiar: (v: string) => void; etiqueta?: string }) {
  const [abierta, setAbierta] = useState(false);
  const [buscado, setBuscado] = useState('');
  const opciones = opcionesUnidad(valor).map((u) => ({ id: u.valor, texto: u.nombre }));
  const visibles = filtrarOpciones(opciones, buscado, valor);
  const cerrar = () => {
    setAbierta(false);
    setBuscado('');
  };
  return (
    <View style={estilos.campo}>
      <Text style={estilos.etiqueta}>{etiqueta}</Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${etiqueta}: ${nombreUnidad(valor) || textos.tecnicos.elegir}`}
        onPress={() => setAbierta(true)}
        style={({ pressed }) => [estilos.caja, pressed && { backgroundColor: colores.marcaSuave }]}
      >
        <Text numberOfLines={1} style={estilos.texto}>
          {nombreUnidad(valor) || textos.tecnicos.elegir}
        </Text>
        <Ionicons name="chevron-down" size={22} color={colores.texto} />
      </Pressable>
      <HojaInferior visible={abierta} titulo={etiqueta} alCerrar={cerrar}>
        <Campo etiqueta={textos.etiquetas.buscar} value={buscado} onChangeText={setBuscado} autoCorrect={false} />
        {visibles.map((o) => (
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
        {visibles.length === 0 ? <Text style={estilos.nota}>{textos.mensajes.sinOpciones}</Text> : null}
      </HojaInferior>
    </View>
  );
}

const estilos = StyleSheet.create({
  campo: { gap: espacio.s },
  etiqueta: { fontSize: letra.base, fontWeight: '600', color: colores.texto },
  caja: {
    minHeight: ALTO_TACTIL,
    flexDirection: 'row',
    alignItems: 'center',
    gap: espacio.s,
    paddingLeft: espacio.l,
    paddingRight: espacio.m,
    borderWidth: 1,
    borderColor: colores.bordeCampo,
    borderRadius: 8,
    backgroundColor: colores.fondo,
  },
  texto: { flex: 1, fontSize: letra.base, color: colores.texto },
  nota: { fontSize: letra.chica, color: colores.texto2 },
});
