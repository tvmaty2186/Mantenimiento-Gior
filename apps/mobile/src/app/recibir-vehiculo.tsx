import { useCallback, useState, type ComponentProps } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { Stack, router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { ITEMS_CONTROL, miles, type ItemControl, type MiVehiculo } from '@gior/shared';
import { textos } from '@gior/ui/textos';
import { Text } from '@/components/texto';
import { Aviso } from '@/components/aviso';
import { Boton } from '@/components/boton';
import { Campo } from '@/components/campo';
import { Pantalla } from '@/components/pantalla';
import { DibujoVehiculo, FRANJA } from '@/components/vehiculo';
import { useSesion } from '@/lib/sesion';
import { cancelarEntrega, miVehiculo, recibirVehiculo } from '@/lib/vehiculos';
import { ALTO_TACTIL, colores, espacio, letra } from '@/theme';
import { mensajeError } from '@/utils/errores';
import { revisarControl, type ControlEnCurso } from '@/utils/vehiculos';

const t = textos.vehiculos;
const ICONO: Record<ItemControl, ComponentProps<typeof MaterialIcons>['name']> = {
  limpieza: 'cleaning-services', combustible: 'local-gas-station', aceite: 'opacity', agua: 'waves', ruedas: 'tire-repair',
};

/** El control al recibir (ADR 156): cinco puntos bien o mal, los kilómetros y una aclaración. Al confirmar queda a su nombre. */
export default function RecibirVehiculo() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { sesion, empresa } = useSesion();
  const [d, setD] = useState<MiVehiculo | null>(null);
  const [control, setControl] = useState<ControlEnCurso>({});
  const [km, setKm] = useState('');
  const [nota, setNota] = useState('');
  const [errores, setErrores] = useState<{ control?: string; km?: string }>({});
  const [error, setError] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState<'recibir' | 'no' | null>(null);

  useFocusEffect(
    useCallback(() => {
      if (!empresa || !sesion) return;
      miVehiculo(empresa.id, sesion.user.id).then((r) => setD(r.datos)).catch((e: unknown) => setError(mensajeError(e)));
    }, [empresa, sesion]),
  );
  const v = d?.vehiculos.find((x) => x.id === id);
  const entrega = d?.recibir.find((r) => r.vehiculo.id === id);

  async function mandar(cual: 'recibir' | 'no', accion: () => Promise<void>) {
    setOcupado(cual);
    setError(null);
    try {
      await accion();
      router.back();
    } catch (e) {
      setError(mensajeError(e));
      setOcupado(null);
    }
  }
  function confirmar() {
    if (!empresa || !v) return;
    const r = revisarControl(control, km, v.kilometros);
    if ('errores' in r) {
      setErrores(r.errores);
      return;
    }
    setErrores({});
    void mandar('recibir', () => recibirVehiculo(empresa.id, v.id, r.kilometros, r.control, nota));
  }

  return (
    <Pantalla>
      <Stack.Screen options={{ title: v ? t.recibirX.replace('{vehiculo}', v.nombre) : t.recibir }} />
      {v ? (
        <>
          <View style={estilos.quien}>
            <DibujoVehiculo color={FRANJA.mio} ancho={110} />
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={estilos.titulo}>{entrega && !entrega.desdePanel ? t.teEntrega.replace('{quien}', entrega.pidio).replace('{vehiculo}', v.nombre) : v.nombre}</Text>
              <Text style={estilos.ayuda}>{!entrega && v.loTiene ? t.loTieneOtro.replace('{quien}', v.loTiene) : t.antesDeSalir}</Text>
            </View>
          </View>
          <View style={estilos.control}>
            {ITEMS_CONTROL.map((i) => (
              <View key={i} style={estilos.fila} accessibilityRole="radiogroup" accessibilityLabel={t[i]}>
                <MaterialIcons name={ICONO[i]} size={26} color={colores.marca} />
                <Text style={estilos.item}>{t[i]}</Text>
                <View style={estilos.par}>
                  {([true, false] as const).map((bien) => {
                    const elegido = control[i] === bien;
                    const color = bien ? colores.exito : colores.peligro;
                    return (
                      <Pressable
                        key={String(bien)}
                        accessibilityRole="radio"
                        accessibilityState={{ checked: elegido }}
                        accessibilityLabel={`${t[i]} ${bien ? t.bien : t.mal}`}
                        onPress={() => setControl((c) => ({ ...c, [i]: bien }))}
                        style={[estilos.opcion, elegido && { backgroundColor: color, borderColor: color }]}
                      >
                        <Text style={[estilos.textoOpcion, elegido && { color: colores.sobreMarca }]}>{bien ? t.botonBien : t.botonMal}</Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>
            ))}
            {errores.control ? <Text accessibilityRole="alert" style={estilos.error}>{errores.control}</Text> : null}
          </View>
          <Campo
            etiqueta={t.kilometros}
            keyboardType="number-pad"
            maxLength={9}
            value={km}
            onChangeText={setKm}
            {...(v.kilometros !== null ? { ayuda: t.laUltimaVez.replace('{n}', miles(v.kilometros)) } : {})}
            {...(errores.km ? { error: errores.km } : {})}
          />
          <Campo etiqueta={t.aclarar} opcional maxLength={300} value={nota} onChangeText={setNota} />
          {error ? <Aviso tono="peligro">{error}</Aviso> : null}
          <Boton cargando={ocupado === 'recibir'} deshabilitado={ocupado !== null} onPress={confirmar}>{t.confirmarRecibi}</Boton>
          {entrega ? (
            <Boton variante="secundario" cargando={ocupado === 'no'} deshabilitado={ocupado !== null} onPress={() => void mandar('no', () => cancelarEntrega(entrega.id))}>
              {t.noLoRecibo}
            </Boton>
          ) : null}
        </>
      ) : error ? <Aviso tono="peligro">{error}</Aviso> : null}
    </Pantalla>
  );
}

const estilos = StyleSheet.create({
  quien: { flexDirection: 'row', alignItems: 'center', gap: espacio.m + 4, backgroundColor: colores.superficie, borderRadius: 12, padding: espacio.l },
  titulo: { fontSize: letra.base + 1, fontWeight: '700', color: colores.texto },
  ayuda: { fontSize: letra.base, color: colores.texto2, lineHeight: 22 },
  control: { gap: espacio.m + 4, borderWidth: 1, borderColor: colores.borde, borderRadius: 12, padding: espacio.m + 4 },
  // Con letra grande, los botones pasan abajo del nombre.
  fila: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: espacio.m },
  item: { flexGrow: 1, fontSize: letra.base, fontWeight: '600', color: colores.texto },
  par: { flexDirection: 'row', gap: espacio.m },
  opcion: { minHeight: ALTO_TACTIL, minWidth: 64, paddingHorizontal: espacio.m + 4, borderRadius: 8, borderWidth: 1, borderColor: colores.bordeCampo, alignItems: 'center', justifyContent: 'center' },
  textoOpcion: { fontSize: letra.base, fontWeight: '700', color: colores.texto2 },
  error: { fontSize: letra.chica, color: colores.peligro, fontWeight: '600' },
});
