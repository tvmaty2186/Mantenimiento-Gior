import { useCallback, useRef, useState, type ReactNode } from 'react';
import { Modal, Pressable, StyleSheet, View } from 'react-native';
import { textos } from '@gior/ui/textos';
import { Text } from '@/components/texto';
import { Boton } from '@/components/boton';
import { SEPARACION_BOTONES, colores, espacio, letra } from '@/theme';

export interface PedidoConfirmacion {
  titulo: string;
  texto?: string;
  /** Texto del botón que hace la acción ("Borrar tarea", "Salir"). */
  si: string;
  /** Texto del botón para no seguir; si no se pone, "Cancelar". */
  no?: string;
  /** Acción que borra o que no se puede deshacer: el botón va en rojo. */
  peligro?: boolean;
}

/**
 * Diálogo de confirmación propio (doc 11 §4.1: destructivas en rojo y con confirmación). Anda igual en Android,
 * iPhone y web (Alert no se ve en web). Uso: `const [dialogo, confirmar] = useConfirmar();` y
 * `if (await confirmar({...})) ...`; `dialogo` va en la pantalla.
 */
export function useConfirmar(): [ReactNode, (p: PedidoConfirmacion) => Promise<boolean>] {
  const [pedido, setPedido] = useState<PedidoConfirmacion | null>(null);
  const resolver = useRef<((ok: boolean) => void) | null>(null);

  const confirmar = useCallback(
    (p: PedidoConfirmacion) =>
      new Promise<boolean>((ok) => {
        resolver.current = ok;
        setPedido(p);
      }),
    [],
  );

  const cerrar = (ok: boolean) => {
    setPedido(null);
    resolver.current?.(ok);
    resolver.current = null;
  };

  const dialogo = (
    <Modal visible={pedido !== null} transparent animationType="fade" onRequestClose={() => cerrar(false)} statusBarTranslucent navigationBarTranslucent>
      <Pressable accessibilityLabel={textos.botones.cancelar} style={estilos.fondo} onPress={() => cerrar(false)}>
        <Pressable accessibilityRole="alert" style={estilos.caja} onPress={() => undefined}>
          <Text accessibilityRole="header" style={estilos.titulo}>
            {pedido?.titulo ?? ''}
          </Text>
          {pedido?.texto ? <Text style={estilos.texto}>{pedido.texto}</Text> : null}
          <View style={estilos.botones}>
            <Boton grande variante={pedido?.peligro ? 'peligro' : 'principal'} onPress={() => cerrar(true)}>
              {pedido?.si ?? textos.botones.confirmar}
            </Boton>
            <Boton variante="secundario" onPress={() => cerrar(false)}>
              {pedido?.no ?? textos.botones.cancelar}
            </Boton>
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
  return [dialogo, confirmar];
}

const estilos = StyleSheet.create({
  fondo: { flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'center', padding: espacio.l },
  caja: { backgroundColor: colores.fondo, borderRadius: 16, padding: espacio.xl, gap: espacio.l, borderWidth: 1, borderColor: colores.borde },
  titulo: { fontSize: letra.grande, fontWeight: '800', color: colores.texto },
  texto: { fontSize: letra.base, color: colores.texto, lineHeight: 24 },
  botones: { gap: SEPARACION_BOTONES, marginTop: espacio.s },
});
