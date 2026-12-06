import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Insignia } from '@/components/insignia';
import { colores, espacio, letra } from '@/theme';
import { ESTADO_ORDEN, PRIORIDAD_ORDEN, codigoOrden, fechaCorta, type OrdenApp } from '@/utils/ordenes';

/** Una OT en la lista: código, título, local, estado, prioridad y fecha. Toda la tarjeta se toca. */
export function TarjetaOrden({ orden, onPress }: { orden: OrdenApp; onPress: () => void }) {
  const estado = ESTADO_ORDEN[orden.estado];
  const prioridad = PRIORIDAD_ORDEN[orden.prioridad];
  const fecha = fechaCorta(orden.programadaPara ?? orden.venceEn);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${codigoOrden(orden.numero)}, ${orden.titulo}, ${orden.local}, ${estado.texto}, ${prioridad.texto}`}
      onPress={onPress}
      style={({ pressed }) => [estilos.tarjeta, pressed && { backgroundColor: colores.marcaSuave }]}
    >
      <Text style={estilos.codigo}>{codigoOrden(orden.numero)}</Text>
      <Text style={estilos.titulo}>{orden.titulo}</Text>
      <Text style={estilos.local}>{orden.local}</Text>
      <View style={estilos.fila}>
        <Insignia tono={estado.tono} texto={estado.texto} />
        <Insignia tono={prioridad.tono} texto={prioridad.texto} />
        {fecha ? <Text style={estilos.fecha}>{fecha}</Text> : null}
      </View>
    </Pressable>
  );
}

const estilos = StyleSheet.create({
  tarjeta: { borderWidth: 1, borderColor: colores.borde, borderRadius: 8, padding: espacio.l, gap: espacio.s, backgroundColor: colores.fondo },
  codigo: { fontSize: letra.chica, color: colores.texto2, fontVariant: ['tabular-nums'] },
  titulo: { fontSize: letra.grande, fontWeight: '700', color: colores.texto },
  local: { fontSize: letra.base, color: colores.texto },
  fila: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: espacio.m, marginTop: espacio.s },
  fecha: { fontSize: letra.chica, color: colores.texto2 },
});
