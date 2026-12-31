import { useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Text } from '@/components/texto';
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

/**
 * Historial cerrado, que se abre tocando el título (ADR 162), igual que en el panel. `resumen` es lo que no puede quedar
 * escondido (por qué se devolvió la OT): se ve solo mientras está cerrado.
 */
export function SeccionPlegable({
  titulo,
  cantidad,
  resumen,
  children,
}: {
  titulo: string;
  cantidad: number;
  resumen?: ReactNode;
  children: ReactNode;
}) {
  const [abierta, setAbierta] = useState(false);
  return (
    <View style={estilos.caja}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${titulo}, ${cantidad}`}
        accessibilityState={{ expanded: abierta }}
        onPress={() => setAbierta((v) => !v)}
        style={estilos.cabecera}
      >
        <Ionicons name="time-outline" size={24} color={colores.marca} />
        <Text style={[estilos.titulo, estilos.crece]}>{titulo}</Text>
        {cantidad > 0 ? <Text style={estilos.etiqueta}>{cantidad}</Text> : null}
        <Ionicons name={abierta ? 'chevron-up' : 'chevron-down'} size={24} color={colores.marca} />
      </Pressable>
      {abierta ? children : resumen}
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
  cabecera: { flexDirection: 'row', alignItems: 'center', gap: espacio.m, minHeight: 48 },
  crece: { flex: 1 },
  dato: { gap: espacio.s },
  etiqueta: { fontSize: letra.chica, fontWeight: '600', color: colores.texto2 },
  valor: { fontSize: letra.base, color: colores.texto, lineHeight: 24 },
});
