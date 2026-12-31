import { Pressable, StyleSheet, View } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { Text } from '@/components/texto';
import type { BotonInicio } from '@/utils/inicio';
import { colores, espacio, letra } from '@/theme';

/** Burbuja roja con la cantidad pendiente (99+ si es mucha). Sin cantidad no se muestra. */
export function Burbuja({ cantidad, estilo }: { cantidad: number; estilo?: object }) {
  if (!cantidad) return null;
  return (
    <View style={[estilos.burbuja, estilo]} importantForAccessibility="no-hide-descendants">
      <Text style={estilos.numero}>{cantidad > 99 ? '99+' : String(cantidad)}</Text>
    </View>
  );
}

/** Botón grande del inicio: ícono, nombre y detalle, con la burbuja roja arriba a la derecha (ADR 121). */
export function BotonDeInicio({ boton, onPress }: { boton: BotonInicio; onPress: () => void }) {
  const pendiente = boton.cantidad > 0;
  const alerta = boton.alerta;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${boton.titulo}. ${boton.detalle}`}
      onPress={onPress}
      style={({ pressed }) => [estilos.boton, pressed && estilos.apretado]}
    >
      <View style={[estilos.icono, pendiente && estilos.iconoPendiente]}>
        <MaterialIcons name={boton.icono} size={30} color={colores.marca} />
        <Burbuja cantidad={boton.cantidad} estilo={estilos.burbujaIcono} />
      </View>
      <Text style={estilos.titulo} numberOfLines={2}>
        {boton.titulo}
      </Text>
      {boton.detalle ? (
        <Text style={[estilos.detalle, alerta ? estilos.detalleAlerta : pendiente && estilos.detallePendiente]} numberOfLines={1}>
          {boton.detalle}
        </Text>
      ) : null}
    </Pressable>
  );
}

const estilos = StyleSheet.create({
  boton: {
    flex: 1,
    minHeight: 120,
    backgroundColor: colores.fondo,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colores.borde,
    padding: espacio.l,
    gap: espacio.s,
    justifyContent: 'flex-start',
  },
  apretado: { backgroundColor: colores.marcaSuave, borderColor: colores.marca },
  icono: {
    width: 52,
    height: 52,
    borderRadius: 14,
    backgroundColor: colores.marcaSuave,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: espacio.s,
  },
  iconoPendiente: { backgroundColor: '#efe3ec' },
  titulo: { fontSize: letra.base + 1, fontWeight: '700', color: colores.texto },
  detalle: { fontSize: letra.chica, color: colores.texto },
  // Rojo solo para lo urgente o vencido; lo pendiente normal, en el color de la marca (ADR 180).
  detallePendiente: { color: colores.marca, fontWeight: '700' },
  detalleAlerta: { color: colores.peligro, fontWeight: '700' },
  burbuja: {
    minWidth: 24,
    height: 24,
    borderRadius: 12,
    paddingHorizontal: 6,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#dc2626',
    borderWidth: 2,
    borderColor: colores.fondo,
  },
  burbujaIcono: { position: 'absolute', top: -8, right: -10 },
  numero: { color: '#ffffff', fontSize: 13, fontWeight: '800' },
});
