import type { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { colores, espacio, letra } from '@/theme';

/** Bloque con título, como las secciones de la OT en el panel (mismos títulos, ADR 138). */
export function Seccion({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <View style={estilos.caja} accessibilityLabel={titulo}>
      <Text accessibilityRole="header" style={estilos.titulo}>
        {titulo}
      </Text>
      {children}
    </View>
  );
}

export function Dato({ etiqueta, valor }: { etiqueta: string; valor: string }) {
  return (
    <View style={estilos.dato}>
      <Text style={estilos.etiqueta}>{etiqueta}</Text>
      <Text style={estilos.valor}>{valor}</Text>
    </View>
  );
}

export const estilosSeccion = StyleSheet.create({
  vacio: { fontSize: letra.base, color: colores.texto2 },
  ayuda: { fontSize: letra.chica, color: colores.texto2 },
  renglon: { borderLeftWidth: 4, borderLeftColor: colores.borde, paddingLeft: espacio.m, gap: espacio.s },
  meta: { fontSize: letra.chica, color: colores.texto2 },
  texto: { fontSize: letra.base, color: colores.texto, lineHeight: 24 },
  fila: { flexDirection: 'row', flexWrap: 'wrap', gap: espacio.m, alignItems: 'center' },
});

const estilos = StyleSheet.create({
  caja: { borderWidth: 1, borderColor: colores.borde, borderRadius: 8, padding: espacio.m, gap: espacio.m },
  titulo: { fontSize: letra.base, fontWeight: '700', color: colores.texto },
  dato: { gap: espacio.s },
  etiqueta: { fontSize: letra.chica, fontWeight: '600', color: colores.texto2 },
  valor: { fontSize: letra.base, color: colores.texto, lineHeight: 24 },
});
