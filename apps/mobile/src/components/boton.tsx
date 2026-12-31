import { ActivityIndicator, Pressable, StyleSheet } from 'react-native';
import { Text } from '@/components/texto';
import { ALTO_PRINCIPAL, ALTO_TACTIL, colores, espacio, letra } from '@/theme';

type Variante = 'principal' | 'secundario' | 'peligro';

/**
 * Botón de una sola línea, alto táctil de 48 (doc 11). Mientras carga queda deshabilitado.
 * `grande`: la acción principal de la pantalla, de 56 (uso con guantes, ADR 180).
 */
export function Boton({
  children, onPress, variante = 'principal', cargando = false, deshabilitado = false, grande = false,
}: {
  children: string;
  onPress: () => void;
  variante?: Variante;
  cargando?: boolean;
  deshabilitado?: boolean;
  grande?: boolean;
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
      style={({ pressed }) => [
        estilos.base,
        grande && estilos.grande,
        { backgroundColor: v.fondo, borderColor: v.borde },
        (pressed || inactivo) && estilos.apretado,
      ]}
    >
      {cargando ? <ActivityIndicator color={v.texto} /> : null}
      <Text numberOfLines={1} style={[estilos.texto, grande && estilos.textoGrande, { color: v.texto }]}>{children}</Text>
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
    paddingHorizontal: espacio.l + 4,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: espacio.m,
  },
  grande: { minHeight: ALTO_PRINCIPAL, borderWidth: 2 },
  apretado: { opacity: 0.7 },
  texto: { fontSize: letra.base, fontWeight: '600' },
  textoGrande: { fontSize: letra.base + 2, fontWeight: '700' },
});
