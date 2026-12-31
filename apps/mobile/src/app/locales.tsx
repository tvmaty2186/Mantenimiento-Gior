import { useCallback, useState } from 'react';
import { Linking, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { MaterialIcons } from '@expo/vector-icons';
import { useFocusEffect } from 'expo-router';
import { textos } from '@gior/ui/textos';
import { Text } from '@/components/texto';
import { Aviso } from '@/components/aviso';
import { Boton } from '@/components/boton';
import { misLocales, type LocalMio } from '@/lib/inicio';
import { useSesion } from '@/lib/sesion';
import { colores, espacio, letra } from '@/theme';
import { mensajeError } from '@/utils/errores';
import { urlComoLlegar } from '@/utils/materiales';

/** Mis locales (ADR 121): los que tengo a cargo, con dirección, horario, Cómo llegar y Llamar. */
export default function MisLocales() {
  // ADR 188: lo último de la lista queda arriba de la barra de navegación de Android.
  const insets = useSafeAreaInsets();
  const { empresa } = useSesion();
  const [locales, setLocales] = useState<LocalMio[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [cargando, setCargando] = useState(false);

  const cargar = useCallback(async () => {
    if (!empresa) return;
    setCargando(true);
    try {
      setLocales((await misLocales(empresa.id)).datos);
      setError(null);
    } catch (e) {
      setError(mensajeError(e));
    } finally {
      setCargando(false);
    }
  }, [empresa]);

  useFocusEffect(
    useCallback(() => {
      void cargar();
    }, [cargar]),
  );

  return (
    <ScrollView
      style={{ backgroundColor: colores.superficie }}
      contentContainerStyle={[estilos.contenido, { paddingBottom: espacio.xl + insets.bottom }]}
      refreshControl={<RefreshControl refreshing={cargando} onRefresh={cargar} colors={[colores.marca]} />}
    >
      {error ? <Aviso tono="peligro">{error}</Aviso> : null}
      {locales && locales.length === 0 && !error ? <Aviso tono="info">{textos.inicio.sinLocales}</Aviso> : null}
      {(locales ?? []).map((l) => {
        const url = urlComoLlegar({ lat: l.lat === null ? null : Number(l.lat), lng: l.lng === null ? null : Number(l.lng), direccion: l.direccion });
        const ot = l.ot_abiertas;
        return (
          <View key={l.id} style={estilos.tarjeta}>
            <View style={estilos.arriba}>
              <View style={estilos.icono}>
                <MaterialIcons name="storefront" size={26} color={colores.marca} />
              </View>
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={estilos.nombre}>{l.nombre}</Text>
                {l.marca ? <Text style={estilos.dato}>{l.marca}</Text> : null}
              </View>
            </View>
            {l.direccion ? (
              <Text style={estilos.dato}>{[l.direccion, l.localidad].filter(Boolean).join(', ')}</Text>
            ) : null}
            {l.horario ? <Text style={estilos.dato}>{`${textos.etiquetas.horario}: ${l.horario}`}</Text> : null}
            {ot > 0 ? (
              <Text style={estilos.ot}>{ot === 1 ? textos.inicio.otEnElLocalUna : textos.inicio.otEnElLocal.replace('{n}', String(ot))}</Text>
            ) : null}
            <View style={estilos.botones}>
              {url ? (
                <View style={{ flex: 1 }}>
                  <Boton variante="secundario" onPress={() => void Linking.openURL(url)}>
                    {textos.inicio.comoLlegar}
                  </Boton>
                </View>
              ) : null}
              {l.telefono ? (
                <View style={{ flex: 1 }}>
                  <Boton variante="secundario" onPress={() => void Linking.openURL(`tel:${l.telefono!.replace(/[^\d+]/g, '')}`)}>
                    {textos.inicio.llamar}
                  </Boton>
                </View>
              ) : null}
            </View>
          </View>
        );
      })}
    </ScrollView>
  );
}

const estilos = StyleSheet.create({
  contenido: { padding: espacio.l, gap: espacio.m, paddingBottom: espacio.xl * 2 },
  tarjeta: { backgroundColor: colores.fondo, borderRadius: 12, borderWidth: 1, borderColor: colores.borde, padding: espacio.l, gap: espacio.m },
  arriba: { flexDirection: 'row', alignItems: 'center', gap: espacio.m },
  icono: { width: 44, height: 44, borderRadius: 12, backgroundColor: colores.marcaSuave, alignItems: 'center', justifyContent: 'center' },
  nombre: { fontSize: letra.base + 1, fontWeight: '700', color: colores.texto },
  dato: { fontSize: letra.base, color: colores.texto2 },
  ot: { fontSize: letra.chica, fontWeight: '600', color: colores.peligro },
  botones: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
});
