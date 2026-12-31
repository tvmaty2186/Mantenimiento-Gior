import { Pressable, StyleSheet, View } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { Text } from '@/components/texto';
import { Insignia } from '@/components/insignia';
import { TONOS, colores, espacio, letra } from '@/theme';
import { cuando } from '@/utils/inicio';
import { ESTADO_ORDEN, PRIORIDAD_ORDEN, atrasoOrden, codigoOrden, textoAtraso, type OrdenApp } from '@/utils/ordenes';

/** Etiqueta roja con ícono: "Vencida" o "Atrasada 13 h" (ADR 180). Color + ícono + texto. */
export function EtiquetaAtraso({ texto }: { texto: string }) {
  return (
    <View style={estilos.atraso}>
      <MaterialIcons name="warning" size={18} color={colores.sobreMarca} />
      <Text numberOfLines={1} style={estilos.textoAtraso}>
        {texto}
      </Text>
    </View>
  );
}

/**
 * Una OT en la lista: franja del color de la prioridad, título, local, cuándo (Hoy 13:00) y estado.
 * Si está atrasada o vencida, la franja y el borde van en rojo con la etiqueta (ADR 180). Toda la tarjeta se toca (ADR 121).
 */
export function TarjetaOrden({ orden, hoy, onPress }: { orden: OrdenApp; hoy: string; onPress: () => void }) {
  const estado = ESTADO_ORDEN[orden.estado];
  const prioridad = PRIORIDAD_ORDEN[orden.prioridad];
  const fecha = cuando(orden.programadaPara ?? orden.venceEn, hoy);
  const atraso = atrasoOrden(orden);
  const franja = atraso ? colores.peligro : TONOS[prioridad.tono].texto;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={[codigoOrden(orden.numero), orden.titulo, orden.local, fecha, atraso ? textoAtraso(atraso) : '', estado.texto, prioridad.texto].filter(Boolean).join(', ')}
      onPress={onPress}
      style={({ pressed }) => [estilos.tarjeta, atraso && estilos.tarjetaAtrasada, pressed && { backgroundColor: colores.marcaSuave }]}
    >
      <View style={[estilos.franja, { backgroundColor: franja }]} />
      <View style={estilos.cuerpo}>
        <View style={estilos.arriba}>
          <Text style={estilos.codigo}>{codigoOrden(orden.numero)}</Text>
          {fecha ? (
            <View style={estilos.cuando}>
              <MaterialIcons name="schedule" size={18} color={atraso ? colores.peligro : colores.texto} />
              <Text style={[estilos.textoCuando, atraso && { color: colores.peligro }]}>{fecha}</Text>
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
          {atraso ? <EtiquetaAtraso texto={textoAtraso(atraso)} /> : null}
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
  tarjetaAtrasada: { borderColor: colores.peligro, borderWidth: 2 },
  franja: { width: 8 },
  atraso: { alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: colores.peligro, borderRadius: 999, paddingHorizontal: espacio.m, paddingVertical: 3 },
  textoAtraso: { color: colores.sobreMarca, fontSize: letra.chica, fontWeight: '800' },
  cuerpo: { flex: 1, padding: espacio.l, gap: espacio.s },
  arriba: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: espacio.m },
  codigo: { fontSize: letra.chica, color: colores.texto2, fontVariant: ['tabular-nums'] },
  cuando: { flexDirection: 'row', alignItems: 'center', gap: espacio.s },
  textoCuando: { fontSize: letra.base, color: colores.texto, fontWeight: '700' },
  titulo: { fontSize: letra.grande - 2, fontWeight: '700', color: colores.texto },
  local: { flexDirection: 'row', alignItems: 'center', gap: espacio.s },
  textoLocal: { flex: 1, fontSize: letra.base, color: colores.texto },
  fila: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: espacio.m, marginTop: espacio.s },
  flecha: { alignSelf: 'center', marginRight: espacio.s },
});
