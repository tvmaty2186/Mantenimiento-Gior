import { ActivityIndicator, Pressable, StyleSheet, Text } from 'react-native';
import { ALTO_TACTIL, colores, espacio, letra } from '@/theme';

type Variante = 'principal' | 'secundario' | 'peligro';

/** Botón de una sola línea, alto táctil de 48 (doc 11). Mientras carga queda deshabilitado. */
export function Boton({
  children, onPress, variante = 'principal', cargando = false, deshabilitado = false,
}: {
  children: string;
  onPress: () => void;
  variante?: Variante;
  cargando?: boolean;
  deshabilitado?: boolean;
}) {
  const inactivo = cargando || deshabilitado;
  const v = VARIANTES[variante];
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: inactivo, busy: cargando }}
      accessibilityLabel={children}
      disabled={inactivo}
      onPress={onPress}
      style={({ pressed }) => [estilos.base, { backgroundColor: v.fondo, borderColor: v.borde }, (pressed || inactivo) && estilos.apretado]}
    >
      {cargando ? <ActivityIndicator color={v.texto} /> : null}
      <Text numberOfLines={1} style={[estilos.texto, { color: v.texto }]}>{children}</Text>
    </Pressable>
  );
}

const VARIANTES: Record<Variante, { fondo: string; texto: string; borde: string }> = {
  principal: { fondo: colores.marca, texto: colores.sobreMarca, borde: colores.marca },
  secundario: { fondo: colores.fondo, texto: colores.marca, borde: colores.marca },
  peligro: { fondo: colores.peligro, texto: colores.sobreMarca, borde: colores.peligro },
};

const estilos = StyleSheet.create({
  base: {
    minHeight: ALTO_TACTIL,
    borderRadius: 8,
    borderWidth: 1,
    paddingHorizontal: espacio.l,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: espacio.m,
  },
  apretado: { opacity: 0.7 },
  texto: { fontSize: letra.base, fontWeight: '600' },
});
