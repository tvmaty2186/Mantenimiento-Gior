import type { ReactNode } from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { textos } from '@gior/ui/textos';
import { colores, espacio, letra } from '@/theme';

/**
 * Hoja que sube desde abajo (doc 11 §6, radio 16): para editar algo sin perder el lugar en la pantalla de atrás
 * (ADR 180), por ejemplo una tarea del informe o una lista larga con su buscador. `abajo` queda fijo (botones).
 */
export function HojaInferior({
  visible, titulo, alCerrar, children, abajo,
}: {
  visible: boolean;
  titulo: string;
  alCerrar: () => void;
  children: ReactNode;
  abajo?: ReactNode;
}) {
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={alCerrar} statusBarTranslucent>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={estilos.fondo}>
        <Pressable accessibilityLabel={textos.botones.cerrar} style={estilos.afuera} onPress={alCerrar} />
        <View style={estilos.hoja}>
          <View style={estilos.cabeza}>
            <Text accessibilityRole="header" style={estilos.titulo} numberOfLines={2}>
              {titulo}
            </Text>
            <Pressable accessibilityRole="button" accessibilityLabel={textos.botones.cerrar} onPress={alCerrar} hitSlop={8} style={estilos.cerrar}>
              <MaterialIcons name="close" size={28} color={colores.texto} />
            </Pressable>
          </View>
          <ScrollView contentContainerStyle={estilos.contenido} keyboardShouldPersistTaps="handled">
            {children}
          </ScrollView>
          {abajo ? <View style={estilos.abajo}>{abajo}</View> : null}
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const estilos = StyleSheet.create({
  fondo: { flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'flex-end' },
  afuera: { flex: 1, minHeight: 48 },
  hoja: { maxHeight: '92%', backgroundColor: colores.fondo, borderTopLeftRadius: 16, borderTopRightRadius: 16 },
  cabeza: { flexDirection: 'row', alignItems: 'center', gap: espacio.m, paddingLeft: espacio.l, paddingRight: espacio.s, paddingTop: espacio.m, borderBottomWidth: 1, borderBottomColor: colores.borde },
  titulo: { flex: 1, fontSize: letra.grande, fontWeight: '800', color: colores.texto, paddingVertical: espacio.m },
  cerrar: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
  contenido: { padding: espacio.l, gap: espacio.l },
  abajo: { padding: espacio.l, paddingTop: espacio.m, gap: 12, borderTopWidth: 1, borderTopColor: colores.borde },
});
