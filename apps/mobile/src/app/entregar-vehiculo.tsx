import { useCallback, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { router, useFocusEffect } from 'expo-router';
import type { MiVehiculo } from '@gior/shared';
import { textos } from '@gior/ui/textos';
import { Text } from '@/components/texto';
import { Aviso } from '@/components/aviso';
import { Campo } from '@/components/campo';
import { Pantalla } from '@/components/pantalla';
import { useSesion } from '@/lib/sesion';
import { entregarVehiculo, miVehiculo } from '@/lib/vehiculos';
import { ALTO_TACTIL, colores, espacio, letra } from '@/theme';
import { mensajeError } from '@/utils/errores';

const t = textos.vehiculos;

/** A quién se lo entrega (ADR 156): un compañero, que lo tiene que recibir, o queda libre. */
export default function EntregarVehiculo() {
  const { sesion, empresa } = useSesion();
  const [d, setD] = useState<MiVehiculo | null>(null);
  const [buscado, setBuscado] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [enviando, setEnviando] = useState<string | null>(null);

  useFocusEffect(
    useCallback(() => {
      if (!empresa || !sesion) return;
      miVehiculo(empresa.id, sesion.user.id).then((r) => setD(r.datos)).catch((e: unknown) => setError(mensajeError(e)));
    }, [empresa, sesion]),
  );

  async function entregar(a: string | null) {
    if (!empresa || !d?.actual) return;
    setEnviando(a ?? 'libre');
    try {
      await entregarVehiculo(empresa.id, d.actual.vehiculo.id, a);
      router.back();
    } catch (e) {
      setError(mensajeError(e));
      setEnviando(null);
    }
  }
  const opcion = (clave: string, icono: 'person' | 'local-shipping', nombre: string, detalle: string | null, alTocar: () => void) => (
    <Pressable
      key={clave}
      accessibilityRole="button"
      accessibilityState={{ disabled: enviando !== null, busy: enviando === clave }}
      accessibilityLabel={nombre}
      disabled={enviando !== null}
      onPress={alTocar}
      style={({ pressed }) => [estilos.opcion, pressed && { backgroundColor: colores.marcaSuave }, enviando === clave && { opacity: 0.6 }]}
    >
      <MaterialIcons name={icono} size={28} color={colores.marca} />
      <View style={{ flex: 1 }}>
        <Text style={estilos.nombre}>{nombre}</Text>
        {detalle ? <Text style={estilos.ayuda}>{detalle}</Text> : null}
      </View>
    </Pressable>
  );

  const companeros = (d?.companeros ?? []).filter((c) => c.nombre.toLowerCase().includes(buscado.trim().toLowerCase()));
  return (
    <Pantalla>
      {error ? <Aviso tono="peligro">{error}</Aviso> : null}
      {d?.actual ? (
        <>
          <View style={{ gap: espacio.s }}>
            <Text accessibilityRole="header" style={estilos.titulo}>{t.aQuien}</Text>
            <Text style={estilos.ayuda}>{t.aQuienAyuda}</Text>
          </View>
          {opcion('libre', 'local-shipping', t.quedaLibre, t.quedaLibreAyuda, () => void entregar(null))}
          {d.companeros.length > 8 ? <Campo etiqueta={textos.etiquetas.buscarCompanero} value={buscado} onChangeText={setBuscado} autoCorrect={false} /> : null}
          {companeros.map((c) => opcion(c.id, 'person', c.nombre, null, () => void entregar(c.id)))}
        </>
      ) : null}
    </Pantalla>
  );
}

const estilos = StyleSheet.create({
  titulo: { fontSize: letra.grande, fontWeight: '700', color: colores.texto },
  ayuda: { fontSize: letra.base, color: colores.texto2, lineHeight: 22 },
  nombre: { fontSize: letra.base + 1, fontWeight: '600', color: colores.texto },
  opcion: {
    flexDirection: 'row', alignItems: 'center', gap: espacio.m + 4, minHeight: ALTO_TACTIL + 8, paddingHorizontal: espacio.m + 4, paddingVertical: espacio.m,
    borderWidth: 1, borderColor: colores.borde, borderRadius: 12, backgroundColor: colores.fondo,
  },
});
