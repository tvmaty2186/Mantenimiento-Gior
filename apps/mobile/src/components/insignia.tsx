import { StyleSheet, View } from 'react-native';
import { Text } from '@/components/texto';
import { TONOS, espacio, letra, type Tono } from '@/theme';

/** Estado = color + texto (nunca solo color, doc 11). */
export function Insignia({ tono, texto }: { tono: Tono; texto: string }) {
  const t = TONOS[tono];
  return (
    <View style={[estilos.caja, { backgroundColor: t.fondo, borderColor: t.texto }]}>
      <Text numberOfLines={1} style={[estilos.texto, { color: t.texto }]}>{texto}</Text>
    </View>
  );
}

const estilos = StyleSheet.create({
  caja: { borderWidth: 1, borderRadius: 999, paddingHorizontal: espacio.m, paddingVertical: 2, alignSelf: 'flex-start' },
  texto: { fontSize: letra.chica, fontWeight: '600' },
});
