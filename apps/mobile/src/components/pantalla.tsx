import type { ComponentRef, ReactNode, RefObject } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { colores, espacio } from '@/theme';

/** Contenedor común: ocupa todo el ancho, con márgenes de 16 y desplazamiento vertical. */
export function Pantalla({
  children,
  desplazable = true,
  refScroll,
}: {
  children: ReactNode;
  desplazable?: boolean;
  /** Para llevar la pantalla a una parte (por ejemplo, lo que falta completar). */
  refScroll?: RefObject<ComponentRef<typeof ScrollView> | null>;
}) {
  return (
    <SafeAreaView edges={['bottom', 'left', 'right']} style={estilos.fondo}>
      {desplazable ? (
        <ScrollView ref={refScroll} contentContainerStyle={estilos.contenido} keyboardShouldPersistTaps="handled">
          {children}
        </ScrollView>
      ) : (
        <View style={[estilos.contenido, { flex: 1 }]}>{children}</View>
      )}
    </SafeAreaView>
  );
}

const estilos = StyleSheet.create({
  fondo: { flex: 1, backgroundColor: colores.fondo },
  contenido: { padding: espacio.l, gap: espacio.l },
});
