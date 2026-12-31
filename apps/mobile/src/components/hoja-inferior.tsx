import { useRef, type ComponentRef, type ReactNode } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { textos } from '@gior/ui/textos';
import { Text } from '@/components/texto';
import { useTeclado } from '@/lib/teclado';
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
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const teclado = useTeclado(scroll);
  // ADR 188: lo de la hoja queda arriba de la barra de navegación de Android (el blanco sigue por detrás) y, con el
  // teclado abierto, arriba del teclado.
  const abajoLibre = teclado.insetAbajo + teclado.espacio;
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={alCerrar} statusBarTranslucent navigationBarTranslucent>
      <View style={estilos.fondo}>
        <Pressable accessibilityLabel={textos.botones.cerrar} style={estilos.afuera} onPress={alCerrar} />
        <View style={[estilos.hoja, { paddingBottom: abajoLibre }]}>
          <View style={estilos.cabeza}>
            <Text accessibilityRole="header" style={estilos.titulo} numberOfLines={2}>
              {titulo}
            </Text>
            <Pressable accessibilityRole="button" accessibilityLabel={textos.botones.cerrar} onPress={alCerrar} hitSlop={8} style={estilos.cerrar}>
              <MaterialIcons name="close" size={28} color={colores.texto} />
            </Pressable>
          </View>
          <ScrollView
            ref={scroll}
            contentContainerStyle={estilos.contenido}
            keyboardShouldPersistTaps="handled"
            onScroll={teclado.alDesplazar}
            scrollEventThrottle={64}
          >
            {children}
          </ScrollView>
          {abajo ? <View style={estilos.abajo}>{abajo}</View> : null}
        </View>
      </View>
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
