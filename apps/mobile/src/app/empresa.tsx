import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { Stack } from 'expo-router';
import { textos } from '@gior/ui/textos';
import { Text } from '@/components/texto';
import { Aviso } from '@/components/aviso';
import { Boton } from '@/components/boton';
import { useConfirmar } from '@/components/confirmar';
import { Pantalla } from '@/components/pantalla';
import { useSesion } from '@/lib/sesion';
import { ALTO_TACTIL, SEPARACION_BOTONES, colores, espacio, letra } from '@/theme';
import { mensajeError } from '@/utils/errores';

/**
 * Elegir la empresa (solo si trabaja para más de una). Sin señal y sin nada guardado dice "Sin conexión" y deja
 * probar de nuevo; Salir queda aparte y pide confirmación, porque borra lo guardado en el celular (ADR 180).
 */
export default function ElegirEmpresa() {
  const { empresas, elegirEmpresa, cargando, error, sinSenal, recargar, salir } = useSesion();
  const [dialogo, confirmar] = useConfirmar();
  const pedirSalir = async () => {
    if (await confirmar({ titulo: textos.tecnicos.salirTitulo, texto: textos.tecnicos.salirTexto, si: textos.botones.salir, peligro: true })) void salir();
  };
  return (
    <Pantalla>
      <Stack.Screen options={{ title: sinSenal ? textos.tecnicos.sinConexionTitulo : textos.titulos.elegirEmpresa }} />
      {dialogo}
      {cargando && !error ? <ActivityIndicator size="large" color={colores.marca} style={{ marginVertical: espacio.xl }} /> : null}
      {sinSenal ? (
        <View style={estilos.sinSenal}>
          <MaterialIcons name="cloud-off" size={48} color={colores.alerta} />
          <Text style={estilos.titulo}>{textos.tecnicos.sinConexionTitulo}</Text>
          <Text style={estilos.texto}>{textos.tecnicos.sinConexionArranque}</Text>
        </View>
      ) : error ? (
        <Aviso tono="peligro">{mensajeError(new Error(error))}</Aviso>
      ) : null}
      {!cargando && !error && empresas.length === 0 ? <Aviso tono="alerta">{textos.mensajes.sinEmpresasApp}</Aviso> : null}
      {empresas.map((e) => (
        <Pressable
          key={e.id}
          accessibilityRole="button"
          onPress={() => elegirEmpresa(e)}
          style={({ pressed }) => [estilos.fila, pressed && { backgroundColor: colores.marcaSuave }]}
        >
          <Text style={estilos.nombre}>{e.nombre}</Text>
        </Pressable>
      ))}
      {error ? (
        <Boton grande onPress={recargar} cargando={cargando}>
          {textos.botones.reintentar}
        </Boton>
      ) : null}
      <View style={estilos.salir}>
        <Boton variante="secundario" onPress={() => void pedirSalir()}>
          {textos.botones.salir}
        </Boton>
      </View>
    </Pantalla>
  );
}

const estilos = StyleSheet.create({
  fila: {
    minHeight: ALTO_TACTIL,
    justifyContent: 'center',
    paddingHorizontal: espacio.l,
    borderWidth: 1,
    borderColor: colores.borde,
    borderRadius: 8,
  },
  nombre: { fontSize: letra.base, fontWeight: '600', color: colores.texto },
  sinSenal: { alignItems: 'center', gap: espacio.m, paddingVertical: espacio.xl },
  titulo: { fontSize: letra.titulo, fontWeight: '800', color: colores.texto },
  texto: { fontSize: letra.base, color: colores.texto, textAlign: 'center', lineHeight: 24 },
  // Lejos del botón de reintentar: no se toca por error.
  salir: { marginTop: SEPARACION_BOTONES * 4 },
});
