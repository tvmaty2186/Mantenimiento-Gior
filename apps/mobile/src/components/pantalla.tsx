import { useRef, type ComponentRef, type ReactNode, type RefObject } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTeclado } from '@/lib/teclado';
import { colores, espacio } from '@/theme';

/** Contenedor común: ocupa todo el ancho, con márgenes de 16 y desplazamiento vertical. */
export function Pantalla({
  children,
  desplazable = true,
  refScroll,
  arriba,
  gris = false,
  abajo,
}: {
  children: ReactNode;
  desplazable?: boolean;
  /** Para llevar la pantalla a una parte (por ejemplo, lo que falta completar). */
  refScroll?: RefObject<ComponentRef<typeof ScrollView> | null>;
  /** Queda fijo arriba al desplazar (por ejemplo, las solapas). */
  arriba?: ReactNode;
  /** Fondo gris: las tarjetas blancas se despegan. */
  gris?: boolean;
  /**
   * Barra fija abajo (ADR 180): la acción que sigue y el resultado de lo último que se hizo. Queda fuera del
   * desplazamiento y reserva su lugar: el contenido nunca queda tapado (doc 11 §5).
   */
  abajo?: ReactNode;
}) {
  const propio = useRef<ComponentRef<typeof ScrollView>>(null);
  const ref = refScroll ?? propio;
  // ADR 188: con el teclado abierto la pantalla le deja su lugar y baja hasta el campo que se escribe. El área
  // segura de abajo (barra de navegación de Android) la suma SafeAreaView a este padding.
  const teclado = useTeclado(ref);
  return (
    <SafeAreaView
      edges={['bottom', 'left', 'right']}
      style={[estilos.fondo, gris && { backgroundColor: colores.superficie }, teclado.espacio ? { paddingBottom: teclado.espacio } : null]}
    >
      {arriba}
      {desplazable ? (
        <ScrollView
          ref={ref}
          contentContainerStyle={estilos.contenido}
          keyboardShouldPersistTaps="handled"
          onScroll={teclado.alDesplazar}
          scrollEventThrottle={64}
        >
          {children}
        </ScrollView>
      ) : (
        <View style={[estilos.contenido, { flex: 1 }]}>{children}</View>
      )}
      {abajo ? <View style={estilos.abajo}>{abajo}</View> : null}
    </SafeAreaView>
  );
}

const estilos = StyleSheet.create({
  fondo: { flex: 1, backgroundColor: colores.fondo },
  contenido: { padding: espacio.l, gap: espacio.l },
  abajo: {
    backgroundColor: colores.fondo,
    borderTopWidth: 1,
    borderTopColor: colores.borde,
    paddingHorizontal: espacio.l,
    paddingTop: espacio.m,
    paddingBottom: espacio.m,
    gap: espacio.m,
    shadowColor: '#000',
    shadowOpacity: 0.12,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: -2 },
    elevation: 8,
  },
});
