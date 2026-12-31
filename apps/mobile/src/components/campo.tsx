import { useState, type ComponentProps } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { textos } from '@gior/ui/textos';
import { Text, TextInput } from '@/components/texto';
import { avisarCampoEnfocado } from '@/lib/teclado';
import { ALTO_TACTIL, colores, espacio, letra } from '@/theme';

type PropsEntrada = Omit<ComponentProps<typeof TextInput>, 'style' | 'secureTextEntry'> & {
  etiqueta: string;
  ayuda?: string;
  error?: string;
  /** Contraseña: siempre con el botón para verla (CLAUDE.md regla 9, doc 11 §4.2). */
  contrasena?: boolean;
  opcional?: boolean;
};

/** Etiqueta arriba, ayuda y error debajo; la entrada ocupa todo el ancho. */
export function Campo({ etiqueta, ayuda, error, contrasena = false, opcional = false, ...resto }: PropsEntrada) {
  const [visible, setVisible] = useState(false);
  return (
    <View style={estilos.campo}>
      <Text style={estilos.etiqueta}>
        {etiqueta}
        {opcional ? <Text style={estilos.opcional}> (opcional)</Text> : null}
      </Text>
      <View style={[estilos.caja, error ? estilos.cajaError : null]}>
        <TextInput
          {...resto}
          onFocus={(e) => {
            avisarCampoEnfocado();
            resto.onFocus?.(e);
          }}
          accessibilityLabel={etiqueta}
          secureTextEntry={contrasena && !visible}
          placeholderTextColor={colores.texto2}
          style={[estilos.entrada, resto.multiline && estilos.varias]}
        />
        {contrasena ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={visible ? textos.botones.ocultarContrasena : textos.botones.mostrarContrasena}
            onPress={() => setVisible((v) => !v)}
            style={estilos.ojo}
            hitSlop={4}
          >
            <Ionicons name={visible ? 'eye-off-outline' : 'eye-outline'} size={24} color={colores.texto2} />
          </Pressable>
        ) : null}
      </View>
      {ayuda ? <Text style={estilos.ayuda}>{ayuda}</Text> : null}
      {error ? <Text accessibilityRole="alert" style={estilos.error}>{error}</Text> : null}
    </View>
  );
}

const estilos = StyleSheet.create({
  campo: { gap: espacio.s },
  etiqueta: { fontSize: letra.base, fontWeight: '600', color: colores.texto },
  opcional: { fontWeight: '400', color: colores.texto2 },
  caja: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: ALTO_TACTIL,
    borderWidth: 1,
    borderColor: colores.bordeCampo,
    borderRadius: 8,
    backgroundColor: colores.fondo,
  },
  cajaError: { borderColor: colores.peligro, borderWidth: 2 },
  entrada: { flex: 1, minHeight: ALTO_TACTIL, paddingHorizontal: espacio.l, fontSize: letra.base, color: colores.texto },
  // Texto largo: arranca con 3 renglones y el texto no queda pegado al borde de arriba (ADR 180).
  varias: { minHeight: 96, paddingVertical: 12, textAlignVertical: 'top' },
  ojo: { width: ALTO_TACTIL, height: ALTO_TACTIL, alignItems: 'center', justifyContent: 'center' },
  ayuda: { fontSize: letra.chica, color: colores.texto },
  error: { fontSize: letra.base, color: colores.peligro, fontWeight: '700' },
});
