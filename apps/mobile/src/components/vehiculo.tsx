import type { ComponentProps, ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import Svg, { Circle, Ellipse, Path, Rect, Text as TextoSvg } from 'react-native-svg';
import { ITEMS_CONTROL, type ControlVehiculo } from '@gior/shared';
import { textos } from '@gior/ui/textos';
import { Text } from '@/components/texto';
import { Insignia } from '@/components/insignia';
import { TONOS, colores, espacio, letra, type Tono } from '@/theme';

/** Franja del dibujo: verde libre, azul el mío, gris el que tiene otro. */
export const FRANJA = { libre: '#15803d', mio: '#1d4ed8', deOtro: '#64748b' } as const;

/** La camioneta, igual que en el panel (componentes/cuadrillas/dibujos.tsx). */
export function DibujoVehiculo({ color, ancho }: { color: string; ancho: number }) {
  return (
    <View importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
      <Svg width={ancho} height={(ancho * 84) / 170} viewBox="0 0 170 84">
        <Ellipse cx={85} cy={77} rx={76} ry={5} fill="#000000" fillOpacity={0.15} />
        <Path d="M8 18q0-8 8-8h92q8 0 13 6l18 23 19 6q6 2 6 9v14q0 5-5 5H13q-5 0-5-5z" fill="#fff" stroke="#cbd5e1" strokeWidth={2} />
        <Path d="M106 18h5q4 0 7 4l13 17h-25z" fill="#93c5fd" />
        <Path d="M8 48h156v7H8z" fill={color} />
        <Rect x={20} y={20} width={72} height={22} rx={4} fill={colores.marcaSuave} />
        <TextoSvg x={56} y={36} textAnchor="middle" fontSize={14} fontWeight="800" fill={colores.marca}>
          GIOR
        </TextoSvg>
        {[40, 132].flatMap((x) => [<Circle key={x} cx={x} cy={68} r={12} fill="#1f2937" />, <Circle key={`c${x}`} cx={x} cy={68} r={5} fill="#cbd5e1" />])}
      </Svg>
    </View>
  );
}

/** Tarjeta con borde de color, ícono en círculo, título y detalle; abajo, sus botones. */
export function TarjetaVehiculo({
  tono, icono, titulo, detalle, llena = false, children,
}: {
  tono: Tono;
  icono: ComponentProps<typeof MaterialIcons>['name'];
  titulo: string;
  detalle?: string;
  /** Toda de color: lo más importante (una multa). */
  llena?: boolean;
  children?: ReactNode;
}) {
  const t = TONOS[tono];
  return (
    <View style={[estilos.tarjeta, { borderLeftColor: t.texto }, llena && { backgroundColor: t.fondo, borderColor: t.texto }]}>
      <View style={estilos.arriba}>
        <View style={[estilos.circulo, { backgroundColor: llena ? colores.fondo : t.fondo }]}>
          <MaterialIcons name={icono} size={26} color={t.texto} />
        </View>
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={estilos.titulo}>{titulo}</Text>
          {detalle ? <Text style={estilos.detalle}>{detalle}</Text> : null}
        </View>
      </View>
      {children}
    </View>
  );
}

export function ChipsControl({ control }: { control: ControlVehiculo | null }) {
  if (!control) return null;
  const t = textos.vehiculos;
  return (
    <View style={estilos.chips}>
      {ITEMS_CONTROL.map((i) => (
        <Insignia key={i} tono={control[i] ? 'exito' : 'peligro'} texto={`${t[i]} ${control[i] ? t.bien : t.mal}`} />
      ))}
    </View>
  );
}

/** Dos botones: uno al lado del otro si entran. */
export function DosBotones({ children }: { children: ReactNode[] }) {
  return (
    <View style={estilos.chips}>
      {children.map((c, i) => (
        <View key={i} style={{ flexGrow: 1 }}>{c}</View>
      ))}
    </View>
  );
}

const estilos = StyleSheet.create({
  tarjeta: {
    backgroundColor: colores.fondo, borderWidth: 1, borderColor: colores.borde, borderLeftWidth: 6, borderRadius: 12, padding: espacio.l, gap: espacio.m + 4,
    elevation: 2, shadowColor: '#000', shadowOpacity: 0.08, shadowRadius: 6, shadowOffset: { width: 0, height: 2 },
  },
  arriba: { flexDirection: 'row', alignItems: 'center', gap: espacio.m + 4 },
  circulo: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center' },
  titulo: { fontSize: letra.base + 1, fontWeight: '700', color: colores.texto },
  detalle: { fontSize: letra.base, color: colores.texto, lineHeight: 22 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: espacio.m },
});
