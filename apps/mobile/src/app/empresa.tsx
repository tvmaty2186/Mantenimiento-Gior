import { Pressable, StyleSheet, Text } from 'react-native';
import { textos } from '@gior/ui/textos';
import { Aviso } from '@/components/aviso';
import { Boton } from '@/components/boton';
import { Pantalla } from '@/components/pantalla';
import { useSesion } from '@/lib/sesion';
import { ALTO_TACTIL, colores, espacio, letra } from '@/theme';
import { mensajeError } from '@/utils/errores';

export default function ElegirEmpresa() {
  const { empresas, elegirEmpresa, cargando, error, recargar, salir } = useSesion();
  return (
    <Pantalla>
      {error ? <Aviso tono="peligro">{mensajeError(new Error(error))}</Aviso> : null}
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
      {error ? <Boton variante="secundario" onPress={recargar}>{textos.botones.reintentar}</Boton> : null}
      <Boton variante="secundario" onPress={salir}>{textos.botones.salir}</Boton>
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
});
