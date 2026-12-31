import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import * as Location from 'expo-location';
import { textos } from '@gior/ui/textos';
import { Text } from '@/components/texto';
import { Boton } from '@/components/boton';
import { colores, espacio, letra } from '@/theme';
import { mensajeError } from '@/utils/errores';

type Posicion = { lat: number; lng: number; precision_m?: number };

/** Toma la posición del celular en ese momento (con su precisión en metros). */
export function Ubicacion({
  valor, alCambiar, alError,
}: { valor: unknown; alCambiar: (v: Posicion | undefined) => void; alError: (m: string | null) => void }) {
  const [buscando, setBuscando] = useState(false);
  const p = valor && typeof valor === 'object' && 'lat' in (valor as object) ? (valor as Posicion) : null;

  async function tomar() {
    setBuscando(true);
    alError(null);
    try {
      const permiso = await Location.requestForegroundPermissionsAsync();
      if (!permiso.granted) {
        alError(textos.mensajes.sinPermisoGps);
        return;
      }
      const r = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
      alCambiar({
        lat: Number(r.coords.latitude.toFixed(6)),
        lng: Number(r.coords.longitude.toFixed(6)),
        ...(r.coords.accuracy != null ? { precision_m: Math.round(r.coords.accuracy) } : {}),
      });
    } catch (e) {
      alError(mensajeError(e));
    } finally {
      setBuscando(false);
    }
  }

  return (
    <View style={estilos.caja}>
      {p ? (
        <Text style={estilos.texto}>
          {`${p.lat}, ${p.lng}`}
          {p.precision_m != null ? ` (± ${p.precision_m} m)` : ''}
        </Text>
      ) : null}
      <Boton variante="secundario" cargando={buscando} onPress={tomar}>{textos.botones.tomarUbicacion}</Boton>
    </View>
  );
}

const estilos = StyleSheet.create({
  caja: { gap: espacio.m },
  texto: { fontSize: letra.base, color: colores.texto, fontVariant: ['tabular-nums'] },
});
