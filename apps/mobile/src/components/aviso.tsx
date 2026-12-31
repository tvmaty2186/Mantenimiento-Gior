import { StyleSheet, View } from 'react-native';
import { Text } from '@/components/texto';
import { TONOS, espacio, letra, type Tono } from '@/theme';

/** Mensaje en caja de color (éxito, error, información). */
export function Aviso({ tono, children }: { tono: Tono; children: string }) {
  const t = TONOS[tono];
  return (
    <View accessibilityRole={tono === 'peligro' ? 'alert' : 'summary'} style={[estilos.caja, { backgroundColor: t.fondo, borderColor: t.texto }]}>
      <Text style={[estilos.texto, { color: t.texto }]}>{children}</Text>
    </View>
  );
}

const estilos = StyleSheet.create({
  caja: { borderWidth: 1, borderRadius: 8, padding: espacio.l },
  texto: { fontSize: letra.base },
});
