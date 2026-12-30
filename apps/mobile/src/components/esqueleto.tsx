import { StyleSheet, View } from 'react-native';
import { textos } from '@gior/ui/textos';
import { colores, espacio } from '@/theme';

/**
 * Mientras cargan los datos (doc 11 §4.5): tarjetas grises del mismo tamaño que las de verdad, para que nada salte
 * y no parezca una pantalla vacía.
 */
export function Esqueleto({ tarjetas = 3, alto = 96 }: { tarjetas?: number; alto?: number }) {
  return (
    <View accessibilityLabel={textos.tecnicos.cargando} accessibilityRole="progressbar" style={estilos.caja}>
      {Array.from({ length: tarjetas }, (_, i) => (
        <View key={i} style={[estilos.tarjeta, { height: alto }]}>
          <View style={[estilos.linea, { width: '40%' }]} />
          <View style={[estilos.linea, estilos.gruesa, { width: '80%' }]} />
          <View style={[estilos.linea, { width: '60%' }]} />
        </View>
      ))}
    </View>
  );
}

const estilos = StyleSheet.create({
  caja: { gap: espacio.m },
  tarjeta: { borderRadius: 12, borderWidth: 1, borderColor: colores.borde, backgroundColor: colores.fondo, padding: espacio.l, gap: espacio.m },
  linea: { height: 12, borderRadius: 6, backgroundColor: colores.apagado },
  gruesa: { height: 18 },
});
