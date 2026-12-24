import { useCallback, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import type { EstadoMiCuadrilla } from '@gior/shared';
import { textos } from '@gior/ui/textos';
import { Aviso } from '@/components/aviso';
import { Boton } from '@/components/boton';
import { Pantalla } from '@/components/pantalla';
import { elegirVehiculo, miCuadrilla } from '@/lib/cuadrillas';
import { useSesion } from '@/lib/sesion';
import { ALTO_TACTIL, colores, espacio, letra } from '@/theme';
import { mensajeError } from '@/utils/errores';
import { opcionesVehiculo } from '@/utils/cuadrillas';

/** En qué vehículo salieron hoy (ADR 155). Con `cuadrilla`, el de esa cuadrilla; si no, el del técnico que anda solo. */
export default function ElegirVehiculo() {
  const { cuadrilla } = useLocalSearchParams<{ cuadrilla?: string }>();
  const { sesion, empresa } = useSesion();
  const [datos, setDatos] = useState<EstadoMiCuadrilla | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [enviando, setEnviando] = useState<string | null>(null);

  const cargar = useCallback(async () => {
    if (!empresa || !sesion) return;
    try {
      setDatos((await miCuadrilla(empresa.id, sesion.user.id)).datos);
    } catch (e) {
      setError(mensajeError(e));
    }
  }, [empresa, sesion]);
  useFocusEffect(
    useCallback(() => {
      void cargar();
    }, [cargar]),
  );

  async function elegir(id: string | null) {
    if (!empresa || !sesion) return;
    setEnviando(id ?? 'ninguno');
    try {
      await elegirVehiculo(empresa.id, id, cuadrilla ? { cuadrilla } : { usuario: sesion.user.id });
      router.back();
    } catch (e) {
      setError(mensajeError(e));
      setEnviando(null);
      await cargar();
    }
  }

  const { actual, opciones } = opcionesVehiculo(datos, cuadrilla);
  return (
    <Pantalla>
      <Text style={estilos.ayuda}>{textos.ayudas.elegirVehiculoApp}</Text>
      {error ? <Aviso tono="peligro">{error}</Aviso> : null}
      {datos && opciones.length === 0 ? <Text style={estilos.ayuda}>{textos.mensajes.sinVehiculos}</Text> : null}
      <View style={{ gap: espacio.m }}>
        {opciones.map(({ v, mio, deOtro }) => (
          <Pressable
            key={v.id}
            accessibilityRole="button"
            accessibilityState={{ selected: mio, disabled: deOtro !== null || enviando !== null, busy: enviando === v.id }}
            accessibilityLabel={deOtro ? `${v.nombre}. ${textos.etiquetas.loTiene.replace('{quien}', deOtro)}` : v.nombre}
            disabled={deOtro !== null || enviando !== null}
            onPress={() => (mio ? router.back() : void elegir(v.id))}
            style={[estilos.opcion, mio && estilos.elegida, deOtro !== null && estilos.ocupada, enviando === v.id && { opacity: 0.6 }]}
          >
            <MaterialIcons name={mio ? 'check-circle' : 'local-shipping'} size={28} color={mio ? colores.marca : colores.texto2} />
            <View style={{ flex: 1 }}>
              <Text style={estilos.nombre}>{v.nombre}</Text>
              {v.modelo || v.patente ? <Text style={estilos.detalle}>{[v.modelo, v.patente].filter(Boolean).join(' · ')}</Text> : null}
              {deOtro ? <Text style={estilos.detalle}>{textos.etiquetas.loTiene.replace('{quien}', deOtro)}</Text> : null}
            </View>
          </Pressable>
        ))}
      </View>
      {actual ? (
        <Boton variante="secundario" cargando={enviando === 'ninguno'} deshabilitado={enviando !== null} onPress={() => void elegir(null)}>
          {textos.botones.sinVehiculo}
        </Boton>
      ) : null}
    </Pantalla>
  );
}

const estilos = StyleSheet.create({
  ayuda: { fontSize: letra.base, color: colores.texto2, lineHeight: 24 },
  opcion: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: espacio.m + 4,
    minHeight: ALTO_TACTIL + 12,
    paddingHorizontal: espacio.m + 4,
    paddingVertical: espacio.m,
    borderWidth: 1,
    borderColor: colores.borde,
    borderRadius: 12,
    backgroundColor: colores.fondo,
  },
  elegida: { borderColor: colores.marca, borderWidth: 2, backgroundColor: colores.marcaSuave },
  ocupada: { backgroundColor: colores.superficie, borderStyle: 'dashed' },
  nombre: { fontSize: letra.base + 1, fontWeight: '700', color: colores.texto },
  detalle: { fontSize: letra.chica, color: colores.texto2 },
});
