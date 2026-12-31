import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { textos } from '@gior/ui/textos';
import { Text } from '@/components/texto';
import { ALTO_TACTIL, colores, espacio, letra } from '@/theme';

const DURA_MS = 5000;

/**
 * "Quitar" y "Borrar firma" sin diálogo pero con vuelta atrás (ADR 180): aparece una franja "Foto quitada ·
 * Deshacer" durante 5 segundos, en el mismo lugar. Uso: `const [franja, ofrecer] = useDeshacer();`
 * y `ofrecer(texto, () => volverAPoner())`.
 */
export function useDeshacer(): [ReactNode, (texto: string, deshacer: () => void) => void] {
  const [actual, setActual] = useState<{ texto: string; deshacer: () => void } | null>(null);
  const reloj = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => () => {
    if (reloj.current) clearTimeout(reloj.current);
  }, []);

  const ofrecer = useCallback((texto: string, deshacer: () => void) => {
    if (reloj.current) clearTimeout(reloj.current);
    setActual({ texto, deshacer });
    reloj.current = setTimeout(() => setActual(null), DURA_MS);
  }, []);

  const franja = actual ? (
    <View accessibilityRole="alert" style={estilos.franja}>
      <MaterialIcons name="delete-outline" size={22} color={colores.sobreMarca} />
      <Text style={estilos.texto} numberOfLines={2}>
        {actual.texto}
      </Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={textos.botones.deshacer}
        onPress={() => {
          actual.deshacer();
          setActual(null);
        }}
        style={estilos.boton}
      >
        <Text style={estilos.textoBoton}>{textos.botones.deshacer}</Text>
      </Pressable>
    </View>
  ) : null;
  return [franja, ofrecer];
}

const estilos = StyleSheet.create({
  franja: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: espacio.m,
    backgroundColor: '#1f2328',
    borderRadius: 8,
    paddingLeft: espacio.l,
    paddingRight: espacio.s,
    minHeight: ALTO_TACTIL + 8,
  },
  texto: { flex: 1, color: colores.sobreMarca, fontSize: letra.base },
  boton: { minHeight: ALTO_TACTIL, minWidth: ALTO_TACTIL, paddingHorizontal: espacio.l, alignItems: 'center', justifyContent: 'center' },
  textoBoton: { color: '#f5d0ea', fontSize: letra.base, fontWeight: '800' },
});
