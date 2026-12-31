import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { TERMINOS, VERSION_TERMINOS } from '@gior/shared';
import { textos } from '@gior/ui/textos';
import { Text } from '@/components/texto';
import { Aviso } from '@/components/aviso';
import { Boton } from '@/components/boton';
import { Pantalla } from '@/components/pantalla';
import { useSesion } from '@/lib/sesion';
import { colores, espacio, letra } from '@/theme';
import { fechaCorta } from '@/utils/ordenes';
import { mensajeError } from '@/utils/errores';

/** Términos de uso: hay que aceptarlos antes de usar la app; la aceptación queda registrada (ADR 054). */
export default function Terminos() {
  const { aceptarTerminos, salir } = useSesion();
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function aceptar() {
    setEnviando(true);
    setError(null);
    try {
      await aceptarTerminos();
    } catch (e) {
      setError(mensajeError(e));
    } finally {
      setEnviando(false);
    }
  }

  return (
    <Pantalla>
      <Aviso tono="info">{textos.ayudas.terminosApp}</Aviso>
      <Text style={estilos.version}>{`${textos.etiquetas.version}: ${fechaCorta(VERSION_TERMINOS)}`}</Text>
      {TERMINOS.map((s) => (
        <View key={s.titulo} style={estilos.seccion}>
          <Text accessibilityRole="header" style={estilos.titulo}>{s.titulo}</Text>
          {s.parrafos.map((p) => (
            <Text key={p} style={estilos.parrafo}>{p}</Text>
          ))}
        </View>
      ))}
      {error ? <Aviso tono="peligro">{error}</Aviso> : null}
      <Boton onPress={aceptar} cargando={enviando}>{textos.botones.aceptoTerminos}</Boton>
      <Boton variante="secundario" onPress={salir}>{textos.botones.salir}</Boton>
    </Pantalla>
  );
}

const estilos = StyleSheet.create({
  version: { fontSize: letra.chica, color: colores.texto2 },
  seccion: { gap: espacio.m },
  titulo: { fontSize: letra.grande, fontWeight: '700', color: colores.texto },
  parrafo: { fontSize: letra.base, lineHeight: 24, color: colores.texto },
});
