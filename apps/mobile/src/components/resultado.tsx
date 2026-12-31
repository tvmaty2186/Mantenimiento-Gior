import { Pressable, StyleSheet, View } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { textos } from '@gior/ui/textos';
import { Text } from '@/components/texto';
import { TONOS, colores, espacio, letra, type Tono } from '@/theme';

const ICONO: Record<Tono, keyof typeof MaterialIcons.glyphMap> = {
  exito: 'check-circle',
  peligro: 'error',
  alerta: 'cloud-off',
  info: 'info',
  neutro: 'info',
};

/**
 * Resultado de lo que se acaba de hacer (ADR 180): va junto a la acción (en la barra de abajo o al lado del
 * botón), nunca arriba de todo fuera de la vista. Color + ícono + texto, y una ✕ para cerrarlo.
 */
export function Resultado({ tono, texto, alCerrar }: { tono: Tono; texto: string; alCerrar?: () => void }) {
  const t = TONOS[tono];
  return (
    <View
      accessibilityRole={tono === 'peligro' ? 'alert' : 'summary'}
      accessibilityLiveRegion="polite"
      style={[estilos.caja, { backgroundColor: t.fondo, borderColor: t.texto }]}
    >
      <MaterialIcons name={ICONO[tono]} size={24} color={t.texto} />
      <Text style={[estilos.texto, { color: tono === 'exito' || tono === 'peligro' ? t.texto : colores.texto }]}>{texto}</Text>
      {alCerrar ? (
        <Pressable accessibilityRole="button" accessibilityLabel={textos.botones.cerrar} onPress={alCerrar} hitSlop={8} style={estilos.cerrar}>
          <MaterialIcons name="close" size={22} color={t.texto} />
        </Pressable>
      ) : null}
    </View>
  );
}

const estilos = StyleSheet.create({
  caja: { flexDirection: 'row', alignItems: 'center', gap: espacio.m, borderWidth: 2, borderRadius: 8, paddingVertical: espacio.m, paddingLeft: espacio.m },
  texto: { flex: 1, fontSize: letra.base, fontWeight: '600', lineHeight: 22 },
  cerrar: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
});
