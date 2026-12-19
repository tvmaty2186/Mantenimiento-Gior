import { Pressable, StyleSheet, Text, View } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { Insignia } from '@/components/insignia';
import { TONOS, colores, espacio, letra } from '@/theme';
import { cuando } from '@/utils/inicio';
import { ESTADO_ORDEN, PRIORIDAD_ORDEN, codigoOrden, type OrdenApp } from '@/utils/ordenes';

/**
 * Una OT en la lista: franja del color de la prioridad, título, local, cuándo (Hoy 13:00) y estado.
 * Toda la tarjeta se toca (ADR 121).
 */
export function TarjetaOrden({ orden, hoy, onPress }: { orden: OrdenApp; hoy: string; onPress: () => void }) {
  const estado = ESTADO_ORDEN[orden.estado];
  const prioridad = PRIORIDAD_ORDEN[orden.prioridad];
  const fecha = cuando(orden.programadaPara ?? orden.venceEn, hoy);
  const franja = TONOS[prioridad.tono].texto;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${codigoOrden(orden.numero)}, ${orden.titulo}, ${orden.local}, ${fecha}, ${estado.texto}, ${prioridad.texto}`}
      onPress={onPress}
      style={({ pressed }) => [estilos.tarjeta, pressed && { backgroundColor: colores.marcaSuave }]}
    >
      <View style={[estilos.franja, { backgroundColor: franja }]} />
      <View style={estilos.cuerpo}>
        <View style={estilos.arriba}>
          <Text style={estilos.codigo}>{codigoOrden(orden.numero)}</Text>
          {fecha ? (
            <View style={estilos.cuando}>
              <MaterialIcons name="schedule" size={16} color={colores.texto2} />
              <Text style={estilos.textoCuando}>{fecha}</Text>
            </View>
          ) : null}
        </View>
        <Text style={estilos.titulo}>{orden.titulo}</Text>
        {orden.local ? (
          <View style={estilos.local}>
            <MaterialIcons name="storefront" size={18} color={colores.texto2} />
            <Text style={estilos.textoLocal} numberOfLines={1}>
              {orden.local}
            </Text>
          </View>
        ) : null}
        <View style={estilos.fila}>
          <Insignia tono={estado.tono} texto={estado.texto} />
          <Insignia tono={prioridad.tono} texto={prioridad.texto} />
        </View>
      </View>
      <MaterialIcons name="chevron-right" size={28} color={colores.texto2} style={estilos.flecha} />
    </Pressable>
  );
}

const estilos = StyleSheet.create({
  tarjeta: {
    flexDirection: 'row',
    borderWidth: 1,
    borderColor: colores.borde,
    borderRadius: 12,
    backgroundColor: colores.fondo,
    overflow: 'hidden',
  },
  franja: { width: 6 },
  cuerpo: { flex: 1, padding: espacio.l, gap: espacio.s },
  arriba: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: espacio.m },
  codigo: { fontSize: letra.chica, color: colores.texto2, fontVariant: ['tabular-nums'] },
  cuando: { flexDirection: 'row', alignItems: 'center', gap: espacio.s },
  textoCuando: { fontSize: letra.chica, color: colores.texto, fontWeight: '600' },
  titulo: { fontSize: letra.grande - 2, fontWeight: '700', color: colores.texto },
  local: { flexDirection: 'row', alignItems: 'center', gap: espacio.s },
  textoLocal: { flex: 1, fontSize: letra.base, color: colores.texto },
  fila: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: espacio.m, marginTop: espacio.s },
  flecha: { alignSelf: 'center', marginRight: espacio.s },
});
