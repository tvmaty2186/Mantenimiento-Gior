import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { Text } from '@/components/texto';
import { ALTO_TACTIL, colores, espacio, letra } from '@/theme';

/** Pregunta con título, "(opcional)", ayuda y error, como el `Campo` del panel. */
export function Grupo({
  etiqueta, ayuda, error, opcional, children,
}: { etiqueta: string; ayuda?: string | undefined; error?: string | undefined; opcional: boolean; children: ReactNode }) {
  return (
    <View style={estilos.grupo} accessibilityLabel={etiqueta}>
      <Text style={estilos.etiqueta}>
        {etiqueta}
        {opcional ? <Text style={estilos.opcional}> (opcional)</Text> : null}
      </Text>
      {children}
      {ayuda ? <Text style={estilos.ayuda}>{ayuda}</Text> : null}
      {error ? <Text accessibilityRole="alert" style={estilos.error}>{error}</Text> : null}
    </View>
  );
}

/**
 * Opción tocable de 48 de alto: círculo (una sola) o casilla (varias).
 * `enLinea`: varias opciones en la misma fila (checklist); el texto toma su ancho natural.
 */
export function Opcion({
  tipo, marcada, onPress, children, peligro = false, enLinea = false,
}: { tipo: 'radio' | 'checkbox'; marcada: boolean; onPress: () => void; children: string; peligro?: boolean; enLinea?: boolean }) {
  const icono = tipo === 'radio' ? (marcada ? 'radio-button-on' : 'radio-button-off') : marcada ? 'checkbox' : 'square-outline';
  const color = peligro && marcada ? colores.peligro : marcada ? colores.marca : colores.bordeCampo;
  return (
    <Pressable
      accessibilityRole={tipo}
      accessibilityState={{ checked: marcada }}
      accessibilityLabel={children}
      onPress={onPress}
      style={estilos.opcion}
    >
      <Ionicons name={icono} size={24} color={color} />
      <Text style={[enLinea ? estilos.textoEnLinea : estilos.textoOpcion, peligro && marcada ? { color: colores.peligro, fontWeight: '700' } : null]}>{children}</Text>
    </Pressable>
  );
}

const estilos = StyleSheet.create({
  grupo: { gap: espacio.s },
  etiqueta: { fontSize: letra.base, fontWeight: '600', color: colores.texto },
  opcional: { fontWeight: '400', color: colores.texto2 },
  ayuda: { fontSize: letra.chica, color: colores.texto2 },
  error: { fontSize: letra.chica, color: colores.peligro, fontWeight: '600' },
  opcion: { minHeight: ALTO_TACTIL, flexDirection: 'row', alignItems: 'center', gap: espacio.m },
  textoOpcion: { flex: 1, fontSize: letra.base, color: colores.texto },
  textoEnLinea: { fontSize: letra.base, color: colores.texto },
});
