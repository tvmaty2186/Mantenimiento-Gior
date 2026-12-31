import { Pressable, StyleSheet, View } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { textos } from '@gior/ui/textos';
import { Text } from '@/components/texto';
import { ALTO_TACTIL, colores, espacio, letra } from '@/theme';
import { accionDeAviso, dibujoAviso, esUrgente, faltaFirmar, hace, partirCuerpo, tituloCorto, type AvisoParaMostrar, type ColorAviso } from '@/utils/avisos';

const COLOR: Record<ColorAviso, string> = {
  rojo: colores.peligro, azul: colores.azul, verde: colores.exito, ambar: colores.alerta, gris: colores.neutro,
};

/** Círculo de color con el dibujo de lo que pasó. */
export function CirculoAviso({ tipo, invertido = false }: { tipo: string; invertido?: boolean }) {
  const d = dibujoAviso(tipo);
  return (
    <View style={[estilos.circulo, { backgroundColor: invertido ? colores.fondo : COLOR[d.color] }]}>
      <MaterialIcons name={d.icono} size={26} color={invertido ? COLOR[d.color] : colores.fondo} />
    </View>
  );
}

/**
 * Un aviso de la lista (ADR 161): qué pasó, dónde y cuándo, y el botón para hacerlo. Sin leer o sin firmar resalta;
 * leído se apaga; lo urgente sin leer va entero en rojo.
 */
export function TarjetaAviso({ a, sinFirmar, conBoton, ahora, alAbrir, alActuar }: {
  a: AvisoParaMostrar;
  sinFirmar: ReadonlySet<string> | null;
  conBoton: boolean;
  ahora: number;
  alAbrir: () => void;
  alActuar: (ruta: string) => void;
}) {
  const nuevo = !a.leida_en || faltaFirmar(a, sinFirmar);
  const urgente = nuevo && esUrgente(a.tipo);
  const { detalle, codigo } = partirCuerpo(a.cuerpo, ahora);
  const accion = conBoton ? accionDeAviso(a, sinFirmar) : null;
  const tinta = urgente ? colores.fondo : nuevo ? colores.texto : colores.texto2;
  return (
    <View style={[estilos.tarjeta, nuevo ? estilos.sombra : estilos.leida, urgente && { backgroundColor: colores.peligro }]}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={[a.titulo, detalle, nuevo ? textos.estados.sinLeer : ''].filter(Boolean).join(', ')}
        onPress={alAbrir}
        style={({ pressed }) => [estilos.fila, pressed && { opacity: 0.7 }]}
      >
        <View style={!nuevo && { opacity: 0.55 }}>
          <CirculoAviso tipo={a.tipo} invertido={urgente} />
        </View>
        <View style={estilos.textos}>
          <View style={estilos.arriba}>
            <Text numberOfLines={2} style={[estilos.titulo, { color: tinta, fontWeight: nuevo ? '700' : '500' }]}>{tituloCorto(a.titulo)}</Text>
            {nuevo ? <View style={[estilos.punto, { backgroundColor: urgente ? colores.fondo : COLOR[dibujoAviso(a.tipo).color] }]} /> : null}
          </View>
          {detalle ? <Text numberOfLines={3} style={[estilos.detalle, { color: tinta }]}>{detalle}</Text> : null}
          <Text style={[estilos.hora, { color: urgente ? colores.fondo : colores.texto2 }]}>
            {[hace(a.creado_en, ahora), codigo].filter(Boolean).join(' · ')}
          </Text>
        </View>
      </Pressable>
      {accion ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${accion.texto}: ${a.titulo}`}
          onPress={() => alActuar(accion.ruta)}
          style={({ pressed }) => [estilos.boton, urgente ? estilos.botonUrgente : !nuevo && estilos.botonLeido, pressed && { opacity: 0.7 }]}
        >
          <Text numberOfLines={1} style={[estilos.botonTexto, { color: urgente ? colores.peligro : nuevo ? colores.sobreMarca : colores.marca }]}>{accion.texto}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const estilos = StyleSheet.create({
  tarjeta: { borderRadius: 16, padding: 14, gap: 12, backgroundColor: colores.fondo },
  sombra: { boxShadow: '0px 2px 8px rgba(0, 0, 0, 0.14)' },
  leida: { backgroundColor: colores.apagado },
  fila: { flexDirection: 'row', gap: 12 },
  circulo: { width: 46, height: 46, borderRadius: 23, alignItems: 'center', justifyContent: 'center' },
  textos: { flex: 1, gap: espacio.s },
  arriba: { flexDirection: 'row', gap: espacio.m },
  titulo: { flex: 1, fontSize: 18, lineHeight: 23 },
  punto: { width: 11, height: 11, borderRadius: 6, marginTop: 6 },
  detalle: { fontSize: letra.base, lineHeight: 21 },
  hora: { fontSize: letra.chica },
  boton: { minHeight: ALTO_TACTIL, borderRadius: 10, borderWidth: 1, borderColor: colores.marca, backgroundColor: colores.marca, alignItems: 'center', justifyContent: 'center', paddingHorizontal: espacio.l },
  botonUrgente: { backgroundColor: colores.fondo, borderColor: colores.fondo },
  botonLeido: { backgroundColor: 'transparent' },
  botonTexto: { fontSize: letra.base, fontWeight: '700' },
});
